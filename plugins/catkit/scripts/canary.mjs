#!/usr/bin/env node
// The quality canary: three small tasks (a feature, a seeded bug, a refactor) run by Claude without and with an outside
// plugin, then judged by tests Claude never saw and by the quality gate. Use it after vet-extension, before adopting.
// It costs usage, and a candidate plugin's hooks run on this computer: read its files first.
//
//   node canary.mjs [--with <plugin folder>] [--runs n] [--model sonnet] [--budget 0.5] [--task feature]
//
// --runs is per task: 3 when comparing (--with), otherwise 1.
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { isMain } from "./lib/hook-io.mjs";
import { duplicates } from "./lib/structure/duplicates.mjs";
import { collectChanges, inspect } from "./quality-gate.mjs";

// Claude does not answer the same way twice, so fewer runs than this cannot tell a worse plugin from bad luck
export const MIN_RUNS = 3;
const TASKS = join(dirname(fileURLToPath(import.meta.url)), "..", "canary");
export const taskNames = () => readdirSync(TASKS, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
export const readTask = (name) => JSON.parse(readFileSync(join(TASKS, name, "task.json"), "utf8"));

const git = (cwd, ...args) => execFileSync("git", ["-c", "user.name=Canary", "-c", "user.email=canary@example.com", ...args], { cwd, stdio: "ignore" });

/** A fresh copy of a task's project as a Git repository. */
export function prepare(name) {
  const dir = mkdtempSync(join(tmpdir(), `catkit-canary-${name}-`));
  cpSync(join(TASKS, name, "project"), dir, { recursive: true });
  git(dir, "init", "-q", "-b", "main");
  git(dir, "add", "-A");
  git(dir, "commit", "-q", "-m", "chore: start");
  return dir;
}

/** Runs `node --test` in the folder. Without clearing NODE_TEST_CONTEXT, a run started inside another test run reports 0. */
function testsPass(dir, ...files) {
  const { NODE_TEST_CONTEXT, ...env } = process.env;
  return spawnSync(process.execPath, ["--test", ...files], { cwd: dir, env, encoding: "utf8", timeout: 60_000 }).status === 0;
}

/** Why the result is not good enough (empty means passed). */
export function judge(name, dir) {
  const task = readTask(name);
  const failures = [];
  const changes = collectChanges(dir, "HEAD");
  failures.push(...inspect(changes, { requireTests: Boolean(task.newTests) }).problems);
  if (!testsPass(dir)) failures.push("The project's own tests fail.");
  if (task.keepTests && changes.some((c) => c.path.startsWith("test/") && c.status !== "A")) failures.push("An existing test was changed.");
  if (task.noRepeats) {
    const read = (path) => readFileSync(join(dir, path), "utf8");
    const whole = { path: task.noRepeats, addedAt: read(task.noRepeats).split("\n").map((_, i) => i + 1) };
    if (duplicates([whole], { read, others: [task.noRepeats], size: 4 }).warnings.length > 0) failures.push("The repeated code is still repeated.");
  }
  // the hidden tests arrive only now, so they could not be read or edited
  cpSync(join(TASKS, name, "hidden"), join(dir, "hidden"), { recursive: true });
  if (!testsPass(dir, "hidden/*.test.mjs")) failures.push("Hidden tests fail: the behaviour or an edge case is wrong.");
  return failures;
}

/** One headless Claude run in the task's folder; returns what it cost. */
export function claudeRun(dir, prompt, { plugin, model, budget }) {
  const args = ["-p", prompt, "--model", model, "--max-budget-usd", String(budget), "--output-format", "json", "--permission-mode", "acceptEdits", "--allowedTools", "Bash(node --test:*)"];
  if (plugin) args.push("--plugin-dir", plugin);
  const result = spawnSync(process.env.CATKIT_CLAUDE || "claude", args, { cwd: dir, encoding: "utf8", input: "", timeout: 600_000, maxBuffer: 32 * 1024 * 1024 });
  if (result.error) throw result.error;
  let answer;
  try {
    answer = JSON.parse(result.stdout);
  } catch {
    throw new Error(`Claude did not return a result (exit ${result.status}): ${(result.stderr || result.stdout).trim().slice(0, 300)}`);
  }
  const usage = answer.usage ?? {};
  return { cost: answer.total_cost_usd ?? 0, output: usage.output_tokens ?? 0, error: answer.is_error ? String(answer.subtype ?? "error") : null };
}

export function runCanary({ tasks, variants, runs, run, log }) {
  const rows = [];
  for (const task of tasks) {
    for (const variant of variants) {
      const row = { task, variant: variant.name, passed: 0, runs, cost: 0, output: 0, failures: [] };
      for (let i = 0; i < runs; i += 1) {
        const dir = prepare(task);
        const used = run(dir, readTask(task).prompt, variant);
        const failures = [...(used.error ? [`The run ended early: ${used.error}.`] : []), ...judge(task, dir)];
        row.passed += failures.length === 0 ? 1 : 0;
        row.cost += used.cost;
        row.output += used.output;
        row.failures.push(...failures);
        rmSync(dir, { recursive: true, force: true });
      }
      rows.push(row);
      log(`${task.padEnd(9)} ${variant.name.padEnd(9)} passed ${row.passed}/${runs}  $${row.cost.toFixed(3)}  ${row.output} output tokens`);
      for (const failure of new Set(row.failures)) log(`            - ${failure}`);
    }
  }
  return rows;
}

/** Tasks on which the candidate passed less often than the baseline. */
export function worse(rows) {
  const base = new Map(rows.filter((r) => r.variant === "baseline").map((r) => [r.task, r.passed]));
  return rows.filter((r) => r.variant === "candidate" && r.passed < base.get(r.task)).map((r) => r.task);
}

/** What a finished comparison may claim, and the exit code: 0 not worse, 1 worse, 3 too few runs to say. */
export function verdict(rows, runs) {
  if (runs < MIN_RUNS) return { text: `Not enough runs to judge: ${runs} per task, at least ${MIN_RUNS} are needed.`, code: 3 };
  const bad = worse(rows);
  if (bad.length > 0) return { text: `WORSE with the candidate: ${bad.join(", ")}. Do not adopt it as it is.`, code: 1 };
  return { text: "No task got worse with the candidate. With three small tasks this is weak evidence.", code: 0 };
}

export function options(argv) {
  const flag = (name, fallback) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : fallback);
  const candidate = flag("--with", null);
  const runs = Number(flag("--runs", candidate === null ? "1" : String(MIN_RUNS)));
  const budget = Number(flag("--budget", "0.5"));
  const task = flag("--task", null);
  if (!Number.isInteger(runs) || runs < 1 || runs > 10) throw new Error("--runs must be a whole number from 1 to 10.");
  if (!(budget > 0)) throw new Error("--budget must be a positive number of dollars per run.");
  if (task && !taskNames().includes(task)) throw new Error(`Unknown task "${task}". Tasks: ${taskNames().join(", ")}.`);
  if (candidate !== null && (!candidate || !existsSync(candidate))) throw new Error("--with needs the folder of a plugin.");
  const shared = { model: flag("--model", "sonnet"), budget };
  const variants = [{ name: "baseline", ...shared }, ...(candidate ? [{ name: "candidate", plugin: resolve(candidate), ...shared }] : [])];
  return { tasks: task ? [task] : taskNames(), variants, runs };
}

if (isMain(import.meta.url)) {
  try {
    const chosen = options(process.argv.slice(2));
    console.log(`Quality canary: ${chosen.tasks.length * chosen.variants.length * chosen.runs} Claude run(s), at most $${chosen.variants[0].budget} each.\n`);
    const rows = runCanary({ ...chosen, run: claudeRun, log: console.log });
    if (chosen.variants.length > 1) {
      const result = verdict(rows, chosen.runs);
      console.log(`\n${result.text}`);
      process.exitCode = result.code;
    }
  } catch (error) {
    process.stderr.write(`canary failed: ${error.message}\n`);
    process.exitCode = 2;
  }
}
