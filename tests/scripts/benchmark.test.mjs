// The benchmark's tasks, judge and session driver, tried with prepared answers in place of Claude.
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, test } from "node:test";
import { judge } from "../../benchmark/lib/judge.mjs";
import { projection, summarize, table } from "../../benchmark/lib/report.mjs";
import { claudeArgs, cleanEnv, MAX_TURNS, OWNER_REPLY, runSession } from "../../benchmark/lib/session.mjs";
import { prepare, readTask, TASKS, taskNames, tempDir } from "../../benchmark/lib/tasks.mjs";
import { mustStop, options, remaining, schedule } from "../../benchmark/run.mjs";

const dirs = [];
after(() => dirs.forEach((dir) => rmSync(dir, { recursive: true, force: true })));
const fresh = (name, how) => {
  const made = prepare(name, how);
  dirs.push(made.dir);
  return made;
};
const solve = (name, dir) => {
  cpSync(join(TASKS, name, "solution"), dir, { recursive: true });
  mkdirSync(join(dir, "test"), { recursive: true });
  writeFileSync(join(dir, "test", "added.test.mjs"), 'import test from "node:test";\ntest("added", () => {});\n');
};

test("every task fails untouched and passes with its reference solution", () => {
  assert.deepEqual(taskNames(), ["invites", "split", "uploads"]);
  for (const name of taskNames()) {
    const { dir, start } = fresh(name);
    assert.equal(judge(name, dir, start).passed, false, name);
    solve(name, dir);
    const result = judge(name, dir, start);
    assert.deepEqual([result.failures, result.gate], [[], []], name);
  }
});

test("the refactor's hidden cases describe the code as it was", () => {
  const { dir, start } = fresh("uploads");
  assert.deepEqual(judge("uploads", dir, start).missed, []);
});

test("a project set up with the kit starts clean and can still be judged", () => {
  const linked = join(tempDir("link-"), "kit");
  dirs.push(join(linked, ".."));
  // "junction" lets Windows make the link without extra rights; other systems ignore it
  symlinkSync(join(TASKS, "..", "..", "plugins", "catkit"), linked, "junction");
  const { dir, start } = fresh("split", { setupKit: linked });
  assert.ok(existsSync(join(dir, "CLAUDE.md")));
  assert.deepEqual(judge("split", dir, start).changed, []);
});

const events = (cost, plugins) =>
  [
    { type: "system", subtype: "init", plugins: plugins.map((name) => ({ name, path: "/somewhere" })), mcp_servers: [] },
    { type: "result", session_id: "s1", total_cost_usd: cost, modelUsage: { m: { outputTokens: cost * 100 } } },
  ].map((event) => JSON.stringify(event)).join("\n");

function drive(arm, { plugins, finishOn, budget = 6 }) {
  const { dir } = fresh("split");
  const calls = [];
  const call = (cwd, args) => {
    calls.push(args);
    if (calls.length === finishOn) {
      mkdirSync(join(cwd, ".catkit", "runs", "x"), { recursive: true });
      writeFileSync(join(cwd, ".catkit", "runs", "x", "COMMIT_MSG"), "fix: x\n");
    }
    return { stdout: events(calls.length, plugins), stderr: "", status: 0 };
  };
  const scored = [];
  const score = () => {
    scored.push(calls.length);
    return { passed: false, missed: ["implied: x"], cases: 2 };
  };
  const result = runSession({ arm, task: readTask("split"), dir, changed: () => calls.length >= finishOn, call, model: "m", budget, kit: "/kit", secret: "/repo", score });
  return { result, calls, scored };
}

test("the pipeline gets the fixed reply until it has finished, and cost is not added up twice", () => {
  const { result, calls, scored } = drive("feature", { plugins: ["catkit"], finishOn: 3 });
  assert.deepEqual([scored, result.first], [[], null]);
  assert.match(calls[0][1], /^\/catkit:feature fix /);
  assert.deepEqual([calls[1][1], calls[1].at(-1)], [OWNER_REPLY, "s1"]);
  assert.deepEqual([result.turns, result.cost, result.tokens.output, result.finished], [3, 3, 300, true]);
});

test("a plain prompt that finished at once still gets one reply, and is scored before it", () => {
  const { result, calls, scored } = drive("plain", { plugins: [], finishOn: 1 });
  assert.deepEqual([calls.length, calls[1][1], scored], [2, OWNER_REPLY, [1]]);
  assert.deepEqual([result.first.missed, result.first.cost, result.cost], [["implied: x"], 1, 2]);
});

test("the pipeline also hears the reply at least once", () => {
  assert.equal(drive("feature", { plugins: ["catkit"], finishOn: 1 }).calls.length, 2);
});

test("a session stops at the turn limit and at its spending cap", () => {
  assert.equal(drive("feature", { plugins: ["catkit"], finishOn: 99, budget: 100 }).result.turns, MAX_TURNS);
  assert.equal(drive("feature", { plugins: ["catkit"], finishOn: 99, budget: 2 }).result.turns, 2);
});

test("a plain run that loaded the kit is reported and stopped", () => {
  const { result, calls } = drive("plain", { plugins: ["catkit"], finishOn: 99 });
  assert.equal(calls.length, 1);
  assert.match(result.problems.join(), /plugins loaded: catkit/);
});

test("every arm is isolated the same way, and only kit arms get the kit", () => {
  const plain = claudeArgs({ prompt: "p", model: "m", budget: 1, kit: null, secret: "/repo" });
  assert.ok(!plain.includes("--plugin-dir") && plain.includes("--strict-mcp-config"));
  assert.equal(plain[plain.indexOf("--setting-sources") + 1], "project,local");
  assert.ok(claudeArgs({ prompt: "p", model: "m", budget: 1, kit: "/kit", secret: "/repo" }).includes("--plugin-dir"));
  assert.deepEqual(Object.keys(cleanEnv({ PATH: "x", CLAUDECODE: "1", ANTHROPIC_API_KEY: "CHANGE_ME" })).filter((k) => !k.startsWith("CLAUDE_CODE_DISABLE")), ["PATH"]);
});

test("options, order, stops and the projection", () => {
  assert.equal(options([]).go, false);
  assert.throws(() => options(["--arm", "nope"]), /Unknown arm/);
  assert.throws(() => options(["--runs", "0"]), /--runs/);
  assert.deepEqual(schedule({ tasks: ["a"], arms: ["plain", "setup"], runs: 2 }).map((s) => s.arm), ["plain", "setup", "plain", "setup"]);
  const planned = schedule({ tasks: ["a"], arms: ["plain", "setup"], runs: 1 });
  const { kept, left } = remaining(planned, [{ task: "a", arm: "plain", run: 1 }, { task: "a", arm: "setup", run: 1, invalid: true }]);
  assert.deepEqual([kept.length, left.map((s) => s.arm)], [1, ["setup"]]);
  assert.equal(mustStop({ unifiedWindows: { five_hour: { utilization: 0.5 } } }), null);
  assert.match(mustStop({ unifiedWindows: { five_hour: { utilization: 0.95 } } }), /95% used/);
  assert.match(mustStop({ isUsingOverage: true }), /extra usage/);
  const run = { arm: "plain", passed: true, missed: [], cases: 2, cost: 1, seconds: 3600, tokens: { input: 0, cacheWrite: 0, cacheRead: 0, output: 5 } };
  const rows = summarize([run, { ...run, invalid: true, cost: 99 }]);
  assert.deepEqual([rows[0].runs, rows[0].invalid, rows[0].cost], [1, 1, 1]);
  assert.match(table(rows), /\| plain \| n\/a \| n\/a \| 1\/1 \|/);
  assert.match(table(summarize([{ ...run, first: { passed: false, missed: ["x"], cases: 2 } }])), /\| plain \| 0\/1 \| 1\/2 \| 1\/1 \|/);
  assert.deepEqual(projection(rows, 3, 3), { sessions: 9, cost: 9, tokens: 45, hours: 9 });
});
