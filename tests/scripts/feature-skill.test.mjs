// The agreed rules of /catkit:feature are instructions, not code. These tests only keep them from being dropped or
// contradicted by a later edit; they do not show how a model follows them.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const read = (path) => readFileSync(fileURLToPath(new URL(`../../plugins/catkit/${path}`, import.meta.url)), "utf8").replace(/\r\n/g, "\n");
const skill = read("skills/feature/SKILL.md");
const section = (title) => {
  const start = skill.indexOf(`\n## ${title}\n`);
  assert.ok(start >= 0, `no "## ${title}" section`);
  const end = skill.indexOf("\n## ", start + 1);
  return skill.slice(start, end < 0 ? skill.length : end).replace(/\s+/g, " ");
};

test("quick is the default and full has to be named", () => {
  assert.match(skill, /argument-hint: "\[full\|fix\|refactor\]/);
  assert.match(skill, /anything else is a \*\*quick\*\* feature/);
  section("quick (the default)");
  section("full");
});

test("every kind of risk in the design is listed", () => {
  const risky = section("Risky or big");
  for (const area of ["data", "permissions", "sign-in", "secrets", "uploads", "retries", "money", "deployment", "new package", "design change", "risk-paths"])
    assert.ok(risky.includes(area), area);
});

test("quick writes a detailed plan with every part, with no line target", () => {
  const quick = section("quick (the default)");
  assert.match(quick, /detailed whatever model you run on/);
  for (const part of ["**Goal,**", "**Today:**", "**Changes,**", "**Edge cases**", "**Tests,**", "**Risks, assumptions and open questions.**"])
    assert.ok(quick.includes(part), part);
  assert.doesNotMatch(skill, /about \d+ lines/);
});

test("quick checks the risk before code and again later, and never goes full without a yes", () => {
  const quick = section("quick (the default)");
  assert.match(quick, /before writing code/);
  assert.match(quick, /Check again/);
  assert.match(quick, /Never switch without a yes/);
  assert.match(quick, /expands it.*STOP 1/);
  assert.match(quick, /\*\*No:\*\* nothing changes.*do not move any helper to a stronger model/);
});

test("the reviewer's model follows the run, and a project's choice wins", () => {
  const models = section("Models");
  assert.match(models, /`model-<helper>` fact .* always wins/);
  assert.match(models, /quick, also when the owner declined full \| not called \| `sonnet`/);
  assert.match(models, /full, also when quick became full \| `opus` \| `opus`/);
  assert.match(models, /fix and refactor \| not called \| `sonnet`; `opus` if/);
  assert.match(section("fix"), /After 2 failed attempts, call `catkit:debugger`.*again with model `opus`/);
  // Called by hand, the reviewer and the architect stay on the strong model
  for (const agent of ["reviewer", "architect"]) assert.match(read(`agents/${agent}.md`), /^model: opus$/m);
});

test("fix is done by the main chat: cause, failing test, small fix, review", () => {
  const fix = section("fix");
  assert.match(fix, /No tester, and no debugger unless/);
  const order = ["**Root cause first,**", "**Branch:**", "**Failing test,**", "**STOP: ask for approval**", "**Fix the cause**", "**Review:**", "**Recheck:**", "**Gate**"].map((part) => fix.indexOf(part));
  assert.ok(order.every((at, i) => at >= 0 && (i === 0 || at > order[i - 1])), String(order));
  assert.doesNotMatch(fix, /catkit:tester/);
  assert.match(fix, /every place that has the same cause/);
  assert.match(fix, /Never hide the symptom/);
});

test("fix repairs broken edge cases in the code it changes and reports what it leaves", () => {
  const fix = section("fix");
  assert.match(fix, /In the functions you change, anything else that breaks a written rule, crashes or returns a meaningless result/);
  assert.match(fix, /ask first where the right behaviour is unclear/);
  assert.match(fix, /Problems elsewhere, and new features, are listed for the owner, not fixed/);
  assert.match(fix, /List every problem left unfixed, each with an example input/);
});

test("fix reviews again after any serious finding and says what nobody reviewed", () => {
  const fix = section("fix");
  assert.match(fix, /after fixing a critical or high finding, however small the change, call the reviewer once more/);
  assert.match(fix, /rewrites the core of the fix or changes behaviour beyond its finding/);
  assert.doesNotMatch(fix, /without a second review/);
  assert.match(fix, /no reviewer has seen/);
});

test("calculations get a generated-input test in quick and in fix", () => {
  const rule = read("references/edge-cases.md").split("## Calculations")[1] ?? "";
  for (const part of ["many generated inputs", "very large", "decimals", "check exactly", "add no package"]) assert.ok(rule.includes(part), part);
  assert.match(section("fix"), /generated-input test described there under "Calculations"/);
  assert.match(section("quick (the default)"), /for a calculation the generated-input test/);
});

test("a debugger called for the cause changes nothing, and an unfound cause ends the run", () => {
  const fix = section("fix");
  const cause = fix.slice(fix.indexOf("**Root cause first,**"), fix.indexOf("**Branch:**"));
  assert.match(cause, /call `catkit:debugger` with what you tried, for the cause only: it changes no tracked file/);
  assert.match(cause, /call it once more with model `opus` and everything learned/);
  assert.match(cause, /stop: say what was ruled out and what you need, and fix nothing on a guess/);
  const agent = read("agents/debugger.md").replace(/\s+/g, " ");
  assert.match(agent, /asks for the cause only, stop after step 3: change no tracked file/);
});
