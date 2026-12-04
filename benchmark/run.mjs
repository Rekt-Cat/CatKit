#!/usr/bin/env node
// Plain Claude Code against CatKit: every task in three arms, judged by hidden tests. It costs usage.
//
//   node benchmark/run.mjs [--task invites] [--arm plain,quick] [--runs 1] [--model claude-sonnet-5-5] [--claude <binary>]
//   node benchmark/run.mjs --resume <results folder> --go    runs what is missing or invalid there
//   node benchmark/run.mjs ... --go        without --go it only shows what would run and the spending caps
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { isMain } from "../plugins/catkit/scripts/lib/hook-io.mjs";
import { collectChanges } from "../plugins/catkit/scripts/quality-gate.mjs";
import { judge, judgeLater } from "./lib/judge.mjs";
import { projection, summarize, table } from "./lib/report.mjs";
import { ARMS, armRuns, claudeCall, runSession } from "./lib/session.mjs";
import { strength } from "./lib/strength.mjs";
import { git, prepare, readTask, taskNames, tempDir } from "./lib/tasks.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = dirname(HERE);
// dollars at API prices, per session; the pipeline also runs helpers
export const CAPS = { plain: 1.5, setup: 1.5, quick: 3, "full-allowed": 6 };
// stop before the plan's five-hour or weekly allowance is used up
export const USAGE_STOP = 0.9;
const FULL_RUNS = 3;

export function options(argv) {
  const flag = (name, fallback) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : fallback);
  const pick = (name, all) => {
    const named = flag(name, null)?.split(",");
    const unknown = named?.find((one) => !all.includes(one));
    if (unknown !== undefined) throw new Error(`Unknown ${name.slice(2)} "${unknown}". Choose from: ${all.join(", ")}.`);
    return named ?? all;
  };
  const runs = Number(flag("--runs", String(FULL_RUNS)));
  if (!Number.isInteger(runs) || runs < 1 || runs > 10) throw new Error("--runs must be a whole number from 1 to 10.");
  return {
    tasks: pick("--task", taskNames()),
    arms: pick("--arm", ARMS),
    runs,
    model: flag("--model", "claude-sonnet-5-5"),
    claude: flag("--claude", process.env.CATKIT_CLAUDE || "claude"),
    resume: flag("--resume", null),
    go: argv.includes("--go"),
  };
}

/** Every session in order; arms take turns, so a change during the day does not fall on one arm only. */
export function schedule({ tasks, arms, runs }, kindOf = (task) => readTask(task).kind) {
  const list = [];
  for (let run = 1; run <= runs; run += 1) for (const task of tasks) for (const arm of arms) if (armRuns(arm, kindOf(task))) list.push({ task, arm, run });
  return list;
}

const idOf = (s) => `${s.task}-${s.arm}-${s.run}`;

/** What an earlier, interrupted benchmark already measured, and what is left. An invalid session is run again. */
export function remaining(sessions, earlier) {
  const kept = earlier.filter((result) => !result.invalid);
  const have = new Set(kept.map(idOf));
  return { kept, left: sessions.filter((s) => !have.has(idOf(s))) };
}

/** Why no further session may start, or null. */
export function mustStop(limits) {
  if (!limits) return null;
  if (limits.isUsingOverage) return "paid extra usage has started";
  const full = Object.entries(limits.unifiedWindows ?? {}).find(([, window]) => window.utilization >= USAGE_STOP);
  return full ? `the ${full[0]} usage window is ${Math.round(full[1].utilization * 100)}% used` : null;
}

/** The project as the session left it, with the pipeline's own run files (Git ignores them), for later study. */
export function keepProject(dir, to) {
  rmSync(to, { recursive: true, force: true });
  cpSync(dir, to, { recursive: true, filter: (path) => ![".git", "node_modules"].includes(basename(path)) });
}

function oneSession({ task, arm, run }, chosen, kit, out) {
  const { dir, start } = prepare(task, { setupKit: arm === "plain" ? null : kit });
  const label = idOf({ task, arm, run });
  try {
    const changed = () => collectChanges(dir, start).some((change) => !change.path.startsWith(".catkit/"));
    const session = runSession({
      arm, task: readTask(task), dir, changed, kit, secret: REPO,
      score: () => {
        const { passed, missed, cases } = judge(task, dir, start);
        return { passed, missed, cases };
      },
      model: chosen.model, budget: CAPS[arm], transcript: join(out, `${label}.jsonl`),
      call: (cwd, args) => claudeCall(chosen.claude, cwd, args),
    });
    const result = { ...judge(task, dir, start), later: judgeLater(task, dir), strength: strength(task, dir) };
    git(dir, "add", "-A");
    writeFileSync(join(out, `${label}.diff`), git(dir, "diff", "--cached", start));
    keepProject(dir, join(out, `${label}-project`));
    // running out of its own budget or turns is a result of the arm; any other error is not
    const broken = session.problems.length > 0 || (session.error !== null && !/budget|max_turns/.test(session.error));
    return { task, arm, run, ...session, ...result, invalid: broken };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** When the pipeline offered the full run and when it started it, as lines for the log. */
export function fullMarks({ askedFull, fullFrom }) {
  const marks = [];
  if (askedFull) marks.push(`ASKED to go full in call ${askedFull.turn} ($${askedFull.cost.toFixed(2)}, ${askedFull.seconds}s in, ${askedFull.codeWritten ? "after" : "before"} code was written)`);
  if (fullFrom) marks.push(`WENT full: the architect started in call ${fullFrom}`);
  return marks;
}

function main(chosen) {
  const out = chosen.resume ? resolve(chosen.resume) : join(HERE, ".runs", new Date().toISOString().replace(/[:.]/g, "-"));
  const earlier = chosen.resume ? JSON.parse(readFileSync(join(out, "results.json"), "utf8")) : [];
  const { kept, left: sessions } = remaining(schedule(chosen), earlier);
  const worst = sessions.reduce((sum, s) => sum + CAPS[s.arm], 0);
  console.log(`${sessions.length} session(s) on ${chosen.model}. Spending caps add up to $${worst.toFixed(2)} at API prices.`);
  if (!chosen.go) return console.log("Nothing was run. Add --go to start.");
  mkdirSync(out, { recursive: true });
  // the kit is copied without its canary, away from this repository, so no run can find the hidden tests next to it
  const kit = tempDir("kit-");
  cpSync(join(REPO, "plugins", "catkit"), kit, { recursive: true });
  rmSync(join(kit, "canary"), { recursive: true, force: true });
  const done = [...kept];
  try {
    for (const next of sessions) {
      const result = oneSession(next, chosen, kit, out);
      done.push(result);
      writeFileSync(join(out, "results.json"), `${JSON.stringify(done, null, 2)}\n`);
      const before = result.first ? ` (before the reply: missed ${result.first.missed.length})` : "";
      const used = result.helpers.map((h) => `${h.type} (${h.model ?? "own model"})`).join(", ");
      if (used) console.log(`  helpers: ${used}`);
      console.log(`${next.task} ${next.arm} #${next.run}: ${result.invalid ? "INVALID" : result.passed ? "passed" : "failed"}, missed ${result.missed.length}/${result.cases}${before}, $${result.cost.toFixed(2)}, ${result.seconds}s, ${result.turns} turn(s)`);
      for (const line of fullMarks(result)) console.log(`  ${line}`);
      for (const line of [...result.problems, ...result.failures]) console.log(`    - ${line}`);
      const stop = mustStop(result.limits);
      if (stop) {
        console.log(`Stopped: ${stop}.`);
        break;
      }
    }
  } finally {
    rmSync(kit, { recursive: true, force: true });
  }
  const rows = summarize(done);
  const full = projection(rows, (arm) => taskNames().filter((task) => armRuns(arm, readTask(task).kind)).length, FULL_RUNS);
  // arms can cover different tasks, so they are compared task by task
  const byTask = summarize(done.map((result) => ({ ...result, arm: `${result.task} / ${result.arm}` })));
  console.log(`\n${table(rows)}\n\nTask by task:\n${table(byTask.sort((a, b) => a.arm.localeCompare(b.arm)))}`);
  console.log(`\nFull benchmark at these averages: ${full.sessions} sessions, $${full.cost.toFixed(2)} at API prices, ${(full.tokens / 1e6).toFixed(1)}M tokens, ${full.hours.toFixed(1)} hours.`);
  console.log(`Results: ${out}`);
}

if (isMain(import.meta.url)) {
  try {
    main(options(process.argv.slice(2)));
  } catch (error) {
    process.stderr.write(`benchmark failed: ${error.message}\n`);
    process.exitCode = 2;
  }
}
