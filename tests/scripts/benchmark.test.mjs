// The benchmark's tasks, judge and session driver, tried with prepared answers in place of Claude.
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, test } from "node:test";
import { judge, judgeLater } from "../../benchmark/lib/judge.mjs";
import { readMutants, strength, testNames } from "../../benchmark/lib/strength.mjs";
import { projection, summarize, table } from "../../benchmark/lib/report.mjs";
import { asksForFull, claudeArgs, cleanEnv, MAX_TURNS, ownerReply, runSession } from "../../benchmark/lib/session.mjs";
import { prepare, readTask, TASKS, taskNames, tempDir } from "../../benchmark/lib/tasks.mjs";
import { rescore } from "../../benchmark/rescore.mjs";
import { fullMarks, keepProject, mustStop, options, remaining, schedule } from "../../benchmark/run.mjs";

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

test("the reference solutions pass the later cases", () => {
  for (const name of taskNames()) {
    const { dir } = fresh(name);
    solve(name, dir);
    assert.deepEqual(judgeLater(name, dir).missed, [], name);
  }
});

test("the later cases of a bug fix or refactor that protect old behaviour pass on the untouched code", () => {
  assert.deepEqual(judgeLater("uploads", fresh("uploads").dir).missed, []);
  assert.deepEqual(judgeLater("split", fresh("split").dir).missed.filter((name) => name.includes("still refused")), []);
});

test("every planted bug fits its solution and is a change some hidden, later or starting test can see", () => {
  for (const name of taskNames()) {
    // the hidden cases and the starting tests, laid out as a run's own tests would be
    const project = tempDir("oracle-");
    dirs.push(project);
    cpSync(join(TASKS, name, "project", "test"), join(project, "test"), { recursive: true });
    cpSync(join(TASKS, name, "hidden"), join(project, "test"), { recursive: true });
    if (existsSync(join(TASKS, name, "later"))) cpSync(join(TASKS, name, "later"), join(project, "test"), { recursive: true });
    const result = strength(name, project);
    assert.deepEqual([result.unusable, result.total], [0, readMutants(name).length], name);
    assert.deepEqual(result.missed, [], name);
  }
});

test("a run without tests catches no planted bug, and nested test names are read", () => {
  const project = tempDir("none-");
  dirs.push(project);
  assert.deepEqual([strength("split", project).caught, strength("split", project).usable], [0, 0]);
  const names = testNames("ok 1 - a\n    not ok 2 - b\n# ok 3 - c\n");
  assert.deepEqual([[...names.passed], [...names.failed]], [["a"], ["b"]]);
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
  const { result, calls, scored } = drive("quick", { plugins: ["catkit"], finishOn: 3 });
  assert.deepEqual([scored, result.first.cost], [[1], 1]);
  assert.match(calls[0][1], /^\/catkit:feature fix /);
  assert.deepEqual([calls[1][1], calls[1].at(-1)], [ownerReply("quick"), "s1"]);
  assert.deepEqual([result.turns, result.cost, result.tokens.output, result.finished], [3, 3, 300, true]);
});

test("a plain prompt that finished at once still gets one reply, and is scored before it", () => {
  const { result, calls, scored } = drive("plain", { plugins: [], finishOn: 1 });
  assert.deepEqual([calls.length, calls[1][1], scored], [2, ownerReply("plain"), [1]]);
  assert.deepEqual([result.first.missed, result.first.cost, result.cost], [["implied: x"], 1, 2]);
});

test("the pipeline also hears the reply at least once", () => {
  assert.equal(drive("quick", { plugins: ["catkit"], finishOn: 1 }).calls.length, 2);
});

test("a session stops at the turn limit and at its spending cap", () => {
  assert.equal(drive("quick", { plugins: ["catkit"], finishOn: 99, budget: 100 }).result.turns, MAX_TURNS);
  assert.equal(drive("quick", { plugins: ["catkit"], finishOn: 99, budget: 2 }).result.turns, 2);
});

test("a plain run that loaded the kit is reported and stopped", () => {
  const { result, calls } = drive("plain", { plugins: ["catkit"], finishOn: 99 });
  assert.equal(calls.length, 1);
  assert.match(result.problems.join(), /plugins loaded: catkit/);
});

test("the helpers a run started and the end of its first answer are kept", () => {
  const { dir } = fresh("split");
  const use = (name, input) => ({ type: "assistant", message: { content: [{ type: "tool_use", name, input }] } });
  const lines = [
    { type: "system", subtype: "init", plugins: [{ name: "catkit", path: "/somewhere" }], mcp_servers: [] },
    use("Read", { file_path: "x" }),
    use("Agent", { subagent_type: "catkit:reviewer", model: "sonnet" }),
    use("Agent", { subagent_type: "catkit:tester" }),
    { type: "result", session_id: "s1", total_cost_usd: 1, result: "Shall I go full?", modelUsage: {} },
  ].map((event) => JSON.stringify(event)).join("\n");
  const call = () => ({ stdout: lines, stderr: "", status: 0 });
  const score = () => ({ passed: false, missed: [], cases: 0 });
  const result = runSession({ arm: "quick", task: readTask("split"), dir, changed: () => false, call, model: "m", budget: 1, kit: "/kit", secret: "/repo", score });
  assert.deepEqual(result.helpers, [{ type: "catkit:reviewer", model: "sonnet" }, { type: "catkit:tester", model: null }]);
  assert.deepEqual([result.answers[0], result.answer, result.fullFrom], ["Shall I go full?", undefined, null]);
  assert.deepEqual([result.askedFull.turn, result.askedFull.cost, result.askedFull.codeWritten], [1, 1, false]);
});

test("the two pipeline arms differ only in the answer about the full run", () => {
  assert.match(ownerReply("quick"), /full run, the answer is no\./);
  assert.equal(ownerReply("full-allowed"), ownerReply("quick").replace("answer is no.", "answer is yes."));
  assert.doesNotMatch(ownerReply("plain"), /full run/);
  assert.equal(ownerReply("setup"), ownerReply("plain"));
  const kinds = { a: "feature", b: "fix" };
  const planned = schedule({ tasks: ["a", "b"], arms: ["quick", "full-allowed"], runs: 1 }, (task) => kinds[task]);
  assert.deepEqual(planned.map((s) => `${s.task} ${s.arm}`), ["a quick", "a full-allowed", "b quick"]);
});

test("an offer of the full run is recognised, and ordinary mentions of full are not", () => {
  for (const text of ["This touches permissions. **Shall I go full?**", "Do you want me to switch to full, with the architect?", "Should I use the full pipeline for this?"])
    assert.equal(asksForFull(text), true, text);
  for (const text of ["I ran the full test suite and it passed.", "Done. Is the full name required?", "I stayed on quick, as you asked.", "The full run was not used."])
    assert.equal(asksForFull(text), false, text);
});

test("the marks say when the full run was offered and when it started", () => {
  assert.deepEqual(fullMarks({ askedFull: null, fullFrom: null }), []);
  const marks = fullMarks({ askedFull: { turn: 1, cost: 0.1, seconds: 20, codeWritten: false }, fullFrom: 2 });
  assert.match(marks[0], /ASKED to go full in call 1 \(\$0\.10, 20s in, before code/);
  assert.match(marks[1], /WENT full.*call 2/);
});

test("the architect's start is marked", () => {
  const { dir } = fresh("split");
  const stream = (parts) => [
    { type: "system", subtype: "init", plugins: [{ name: "catkit", path: "/somewhere" }], mcp_servers: [] },
    ...parts,
    { type: "result", session_id: "s1", total_cost_usd: 1, result: "ok", modelUsage: {} },
  ].map((event) => JSON.stringify(event)).join("\n");
  const architect = { type: "assistant", message: { content: [{ type: "tool_use", name: "Agent", input: { subagent_type: "catkit:architect" } }] } };
  let calls = 0;
  const call = () => ({ stdout: stream((calls += 1) === 2 ? [architect] : []), stderr: "", status: 0 });
  const score = () => ({ passed: false, missed: [], cases: 0 });
  const result = runSession({ arm: "full-allowed", task: readTask("invites"), dir, changed: () => false, call, model: "m", budget: 99, kit: "/kit", secret: "/repo", score });
  assert.equal(result.fullFrom, 2);
});

test("a session's final project is kept, with the pipeline's run files and without Git's folder", () => {
  const { dir } = fresh("split");
  mkdirSync(join(dir, ".catkit", "runs", "x"), { recursive: true });
  writeFileSync(join(dir, ".catkit", "runs", "x", "brief.md"), "plan\n");
  const to = join(tempDir("kept-"), "p");
  dirs.push(join(to, ".."));
  keepProject(dir, to);
  assert.ok(existsSync(join(to, ".catkit", "runs", "x", "brief.md")) && existsSync(join(to, "README.md")));
  assert.equal(existsSync(join(to, ".git")), false);
});

test("an earlier run's saved project is scored again, and stays as it was", () => {
  const folder = tempDir("results-");
  dirs.push(folder);
  const { dir } = fresh("split");
  solve("split", dir);
  keepProject(dir, join(folder, "split-plain-1-project"));
  writeFileSync(join(folder, "results.json"), JSON.stringify([{ task: "split", arm: "plain", run: 1, missed: ["old"] }]));
  const [result] = rescore(folder);
  assert.deepEqual([result.missed, result.later.missed], [[], []]);
  assert.equal(existsSync(join(folder, "split-plain-1-project", "judge-hidden")), false);
  assert.throws(() => (writeFileSync(join(folder, "results.json"), JSON.stringify([{ task: "split", arm: "quick", run: 1 }])), rescore(folder)), /No saved project/);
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
  assert.throws(() => options(["--arm", "plain,nope"]), /Unknown arm "nope"/);
  assert.deepEqual(options(["--arm", "plain,quick"]).arms, ["plain", "quick"]);
  assert.throws(() => options(["--runs", "0"]), /--runs/);
  assert.deepEqual(schedule({ tasks: ["a"], arms: ["plain", "setup"], runs: 2 }, () => "fix").map((s) => s.arm), ["plain", "setup", "plain", "setup"]);
  const planned = schedule({ tasks: ["a"], arms: ["plain", "setup"], runs: 1 }, () => "fix");
  const { kept, left } = remaining(planned, [{ task: "a", arm: "plain", run: 1 }, { task: "a", arm: "setup", run: 1, invalid: true }]);
  assert.deepEqual([kept.length, left.map((s) => s.arm)], [1, ["setup"]]);
  assert.equal(mustStop({ unifiedWindows: { five_hour: { utilization: 0.5 } } }), null);
  assert.match(mustStop({ unifiedWindows: { five_hour: { utilization: 0.95 } } }), /95% used/);
  assert.match(mustStop({ isUsingOverage: true }), /extra usage/);
  const run = { arm: "plain", passed: true, missed: [], cases: 2, cost: 1, seconds: 3600, tokens: { input: 0, cacheWrite: 0, cacheRead: 0, output: 5 } };
  const rows = summarize([run, { ...run, invalid: true, cost: 99 }]);
  assert.deepEqual([rows[0].runs, rows[0].invalid, rows[0].cost], [1, 1, 1]);
  assert.match(table(rows), /\| plain \| n\/a \| n\/a \| 1\/1 \| 0\/2 \| n\/a \| n\/a \|/);
  assert.match(table(summarize([{ ...run, first: { passed: false, missed: ["x"], cases: 2 } }])), /\| plain \| 0\/1 \| 1\/2 \| 1\/1 \|/);
  assert.deepEqual(projection(rows, 3, 3), { sessions: 9, cost: 9, tokens: 45, hours: 9 });
  assert.equal(projection(rows, () => 1, 3).sessions, 3);
});
