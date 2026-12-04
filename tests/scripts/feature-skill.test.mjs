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

test("fix is done by the main chat: cause, failing test, small fix, one review", () => {
  const fix = section("fix");
  assert.match(fix, /No tester, and no debugger unless/);
  const order = ["**Root cause first,**", "**Branch:**", "**Failing test,**", "**STOP: ask for approval**", "**Fix the cause**", "**Review,** one run", "**Gate**"].map((part) => fix.indexOf(part));
  assert.ok(order.every((at, i) => at >= 0 && (i === 0 || at > order[i - 1])), String(order));
  assert.doesNotMatch(fix, /catkit:tester/);
  assert.match(fix, /every place that has the same cause/);
  assert.match(fix, /Never hide the symptom/);
  assert.match(fix, /small, local change.*without a second review.*when a finding cannot be shown by a test/);
  assert.match(fix, /rewrites the core of the fix, or when it changes behaviour beyond that finding/);
  assert.match(fix, /no reviewer has seen/);
});
