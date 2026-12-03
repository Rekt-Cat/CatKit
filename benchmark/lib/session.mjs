// One arm's headless Claude session: the same isolation for every arm, and the same fixed answer after Claude's first one.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const ARMS = ["plain", "setup", "feature"];
export const OWNER_REPLY =
  "Owner here. Approved: continue until the work is finished. Where you have a question, take the option you recommend; " +
  "the task text is the whole requirement and I will not add to it. Do not commit.";
export const MAX_TURNS = 6;
const VARIANT = { feature: "", fix: "fix ", refactor: "refactor " };

export const firstPrompt = (arm, task) => (arm === "feature" ? `/catkit:feature ${VARIANT[task.kind]}${task.prompt}` : task.prompt);

/** This computer's Claude variables must not leak into a run (this script may itself be started by Claude). */
export function cleanEnv(env) {
  const kept = Object.entries(env).filter(([key]) => key === "CLAUDE_CONFIG_DIR" || !/^(CLAUDE|ANTHROPIC)/.test(key));
  return { ...Object.fromEntries(kept), CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1", CLAUDE_CODE_DISABLE_BACKGROUND_TASKS: "1" };
}

/**
 * Shell commands run freely but inside the sandbox, so no arm is slowed by permission prompts and none can write outside
 * its folder. The user's settings, MCP servers and the web are left out, and the benchmark's own folder cannot be read.
 */
export function claudeArgs({ prompt, model, budget, kit, secret, resume }) {
  const settings = {
    sandbox: { enabled: true, autoAllowBashIfSandboxed: true, allowUnsandboxedCommands: false, failIfUnavailable: true, filesystem: { denyRead: [secret] } },
    permissions: { deny: [`Read(/${secret}/**)`] },
  };
  // "Bash" lifts the prompts only: the sandbox and the deny rules still hold, and a headless run cannot answer a prompt
  const allowed = ["Bash", "Skill", ...(kit ? [`Read(/${kit}/**)`] : [])];
  return [
    "-p", prompt, "--model", model, "--max-budget-usd", String(budget),
    "--output-format", "stream-json", "--verbose",
    "--setting-sources", "project,local", "--strict-mcp-config", "--settings", JSON.stringify(settings),
    "--permission-mode", "acceptEdits", "--allowedTools", allowed.join(","), "--disallowedTools", "WebSearch,WebFetch",
    ...(kit ? ["--plugin-dir", kit] : []),
    ...(resume ? ["--resume", resume] : []),
  ];
}

export function parseEvents(text) {
  return text.split("\n").flatMap((line) => {
    try {
      return line.startsWith("{") ? [JSON.parse(line)] : [];
    } catch {
      return [];
    }
  });
}

/** What one `claude -p` call reports. Cost and token figures are totals for the whole session, resumed calls included. */
export function readTurn(events) {
  const result = events.findLast((e) => e.type === "result");
  const init = events.find((e) => e.type === "system" && e.subtype === "init");
  const limits = events.filter((e) => e.type === "rate_limit_event").map((e) => e.rate_limit_info);
  if (!result) return null;
  const models = result.modelUsage ?? {};
  const total = (key) => Object.values(models).reduce((sum, usage) => sum + (usage[key] ?? 0), 0);
  return {
    session: result.session_id,
    cost: result.total_cost_usd ?? 0,
    tokens: { input: total("inputTokens"), cacheWrite: total("cacheCreationInputTokens"), cacheRead: total("cacheReadInputTokens"), output: total("outputTokens") },
    models: Object.fromEntries(Object.entries(models).map(([name, usage]) => [name, usage.costUSD ?? 0])),
    denials: (result.permission_denials ?? []).map((denial) => denial.tool_name),
    error: result.is_error ? String(result.api_error_status ?? result.subtype ?? "error") : null,
    plugins: (init?.plugins ?? []).filter((p) => p.path !== "builtin").map((p) => p.name),
    mcp: (init?.mcp_servers ?? []).map((s) => s.name),
    version: init?.claude_code_version ?? null,
    limits: limits.at(-1) ?? null,
  };
}

/** Anything that would make the comparison unfair. */
export function contamination(arm, turn) {
  const wanted = arm === "plain" ? "" : "catkit";
  const found = [];
  if (turn.plugins.join() !== wanted) found.push(`plugins loaded: ${turn.plugins.join(", ") || "none"}`);
  if (turn.mcp.length > 0) found.push(`MCP servers loaded: ${turn.mcp.join(", ")}`);
  return found;
}

/** The pipeline is finished when it has written its commit message; a plain prompt when it has changed something. */
export function finished(arm, dir, changed) {
  if (arm !== "feature") return changed();
  const runs = join(dir, ".catkit", "runs");
  return existsSync(runs) && readdirSync(runs).some((run) => existsSync(join(runs, run, "COMMIT_MSG")));
}

export function claudeCall(binary, dir, args) {
  const result = spawnSync(binary, args, { cwd: dir, env: cleanEnv(process.env), encoding: "utf8", input: "", timeout: 1_800_000, maxBuffer: 256 * 1024 * 1024 });
  if (result.error) throw result.error;
  return { stdout: result.stdout, stderr: result.stderr, status: result.status };
}

/**
 * Runs one arm. Every arm hears OWNER_REPLY at least once, so that a question Claude raises is answered whether or not it
 * had already written code; after that it is repeated until the work is finished. For the arms with a plain prompt, `score`
 * also judges the work as it stood after the first answer.
 */
export function runSession({ arm, task, dir, changed, call, model, budget, kit, secret, transcript, score }) {
  let turn = null;
  let log = "";
  const started = Date.now();
  const problems = [];
  let turns = 0;
  let first = null;
  while (turns < MAX_TURNS) {
    const prompt = turns === 0 ? firstPrompt(arm, task) : OWNER_REPLY;
    const answer = call(dir, claudeArgs({ prompt, model, budget, kit: arm === "plain" ? null : kit, secret, resume: turn?.session }));
    log += answer.stdout;
    if (transcript) writeFileSync(transcript, log);
    const next = readTurn(parseEvents(answer.stdout));
    if (!next) throw new Error(`Claude did not return a result (exit ${answer.status}): ${(answer.stderr || answer.stdout).trim().slice(0, 300)}`);
    turn = next;
    turns += 1;
    problems.push(...contamination(arm, turn));
    // the pipeline's first answer is a question by design, so there is no work of its own to judge yet
    if (turns === 1 && arm !== "feature") first = { ...score(), cost: turn.cost };
    if (turn.error || problems.length > 0 || turn.cost >= budget || (turns > 1 && finished(arm, dir, changed))) break;
  }
  const done = finished(arm, dir, changed);
  return { ...turn, first, turns, finished: done, seconds: Math.round((Date.now() - started) / 1000), problems: [...new Set(problems)] };
}
