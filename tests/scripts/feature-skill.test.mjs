// The agreed rules of /catkit:do feature are instructions, not code. These tests only keep them from being dropped or
// contradicted by a later edit; they do not show how a model follows them.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const read = (path) => readFileSync(fileURLToPath(new URL(`../../plugins/catkit/${path}`, import.meta.url)), "utf8").replace(/\r\n/g, "\n");
const skill = read("skills/do/SKILL.md");
const section = (title) => {
  const start = skill.indexOf(`\n## ${title}\n`);
  assert.ok(start >= 0, `no "## ${title}" section`);
  const end = skill.indexOf("\n## ", start + 1);
  return skill.slice(start, end < 0 ? skill.length : end).replace(/\s+/g, " ");
};

test("quick is the default and full has to be named", () => {
  assert.match(skill, /argument-hint: "feature \[full\] \| fix \| refactor \| ui/);
  assert.match(skill, /`feature` \(a \*\*quick\*\* feature; `feature full` is the full pipeline\)/);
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

test("a big change is sliced and each slice waits for the owner's commit", () => {
  const slices = section("Slices (big changes)");
  assert.match(slices, /more than 15 changed files or 1,500 added lines/);
  assert.match(slices, /stop so the owner can commit/);
  assert.match(read("agents/architect.md"), /\*\*Slices:\*\*/);
});

test("the plan has a failure table and the reviewer checks it", () => {
  const table = read("references/edge-cases.md").split("## Failure table")[1] ?? "";
  for (const row of ["Repeat", "Disconnect", "Retry", "Refusal", "Service down"]) assert.ok(table.includes(`| ${row} |`), row);
  assert.ok(section("quick (the default)").includes("**Failure table**"));
  assert.ok(section("fix").includes("failure table"));
  for (const agent of ["architect", "reviewer"]) assert.match(read(`agents/${agent}.md`), /failure table/i);
});

test("the self-check comes before review and an empty gate is not a pass", () => {
  assert.match(section("Self-check (before the first review)"), /ran no types, lint or tests is not a pass/);
  assert.match(section("fix"), /after your "Self-check"/);
  assert.ok(section("full").indexOf("**Self-check**") < section("full").indexOf("**Review.**"));
});

test("the engineering rulebook is read by the builder and the helpers and can be broken with a reason", () => {
  const rules = read("references/engineering-rules.md");
  for (const part of ["Architect", "Engineer", "Security engineer", "Tester", "Reviewer"]) assert.ok(rules.includes(`## ${part}`), part);
  assert.match(rules, /A floor, not a ceiling/);
  assert.match(rules, /Judge each rule by its reason/);
  assert.match(rules, /Search before you write/);
  assert.match(read("skills/do/SKILL.md"), /engineering-rules\.md/);
  assert.match(section("Self-check (before the first review)"), /"Reuse" section/);
  for (const agent of ["architect", "reviewer", "tester", "debugger", "refactorer"]) assert.match(read(`agents/${agent}.md`), /engineering-rules\.md/, agent);
});

test("UI work follows the UI rules: a direction first, the rules before the build, and a reviewer who checks them", () => {
  const rules = read("references/ui-rules.md");
  for (const part of ["Direction", "Tokens", "Colour and contrast", "States", "Tells", "Review"]) assert.ok(rules.includes(`## ${part}`) || rules.includes(`## ${part}:`), part);
  assert.match(rules, /A floor, not a ceiling/);
  assert.match(rules, /Judge each rule by its reason/);
  const ui = section("UI preview (when the change has UI)");
  assert.match(ui, /ui-rules\.md/);
  assert.match(ui, /Choose a direction/);
  assert.match(ui, /the chosen direction and tokens/);
  assert.match(read("agents/reviewer.md"), /ui-rules\.md/);
  assert.match(read("agents/architect.md"), /ui-rules\.md/);
});

test("rechecks are narrow and the owner decides after two", () => {
  const rounds = section("Review rounds");
  assert.match(rounds, /After 2 rechecks.*ask the owner/);
  assert.match(rounds, /starts no round/);
  assert.match(read("agents/reviewer.md"), /\*\*A recheck\*\*/);
});

test("minor findings are offered as one batch, before the documents", () => {
  const minor = section("Minor findings");
  assert.match(minor, /fix them all now in one batch, or leave them\?/);
  assert.match(minor, /FOLLOW-UPS\.md/);
  const full = section("full");
  assert.ok(full.indexOf("**Minor findings**") > full.indexOf("**Fix loop**"));
  assert.ok(full.indexOf("**documents,** only now") > full.indexOf("**Minor findings**"));
});

test("every kind starts its plan with what the AI understood, in the owner's words", () => {
  assert.match(skill, /"What I understood" comes first/);
  assert.match(skill, /Add nothing they did not say/);
  for (const title of ["quick (the default)", "full", "fix", "refactor"]) assert.match(section(title), /What I understood/, title);
});
