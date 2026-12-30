// The hand-off between /catkit:sharpen, /catkit:threat-model and /catkit:do feature, and the pointer to the outside audit, are
// instructions. These tests only keep them from being dropped by a later edit.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const read = (path) => readFileSync(fileURLToPath(new URL(`../../${path}`, import.meta.url)), "utf8").replace(/\s+/g, " ");
const sharpen = read("plugins/catkit/skills/sharpen/SKILL.md");
const threat = read("plugins/catkit/skills/threat-model/SKILL.md");
const feature = read("plugins/catkit/skills/do/SKILL.md");
const whatsNew = read("plugins/catkit/skills/whats-new/SKILL.md");

test("sharpen saves the brief only after a yes, into the folder Git ignores", () => {
  assert.match(sharpen, /Save it, only after a yes/);
  assert.match(sharpen, /\.catkit\/briefs\/<short-name>\.md/);
  assert.match(sharpen, /This is the only file you write, and only after the yes/);
  assert.match(sharpen, /make sure Git ignores `\.catkit\/`/);
});

test("threat-model reads a saved brief and saves its result next to it", () => {
  assert.match(threat, /\.catkit\/briefs\/\$ARGUMENTS\.md/);
  assert.match(threat, /\.catkit\/briefs\/<name>\.threat-model\.md/);
  assert.match(threat, /After the owner says yes/);
  assert.match(threat, /a copy in a tracked document may not/);
});

test("feature reads both files and turns each missing row into a requirement with a test", () => {
  assert.match(feature, /\.catkit\/briefs\/<name>\.md/);
  assert.match(feature, /\.catkit\/briefs\/<name>\.threat-model\.md/);
  assert.match(feature, /each row under "what is missing" becomes a numbered requirement/);
  assert.match(feature, /never guess a name/);
});

test("quick and full start from the saved brief instead of asking again", () => {
  assert.match(feature, /starting from the saved brief and threat model if there are any/);
  assert.match(feature, /With a saved brief, use it and ask only what it leaves open/);
});

test("a risky change in quick is asked about a threat model once the owner declines full", () => {
  assert.match(feature, /In quick, when the owner\s+declines full for a risky change, and in fix for the causes listed under `fix`, ask whether to run one/);
});

test("the outside security audit is mentioned, never installed or run by itself", () => {
  assert.match(threat, /\/plugin install security-audit@catkit/);
  assert.match(threat, /never run or install it on your own/);
});

test("whats-new compares each pinned outside plugin with its repository", () => {
  assert.match(whatsNew, /docs\/THIRD-PARTY\.md/);
  assert.match(whatsNew, /compare its pinned commit with the repository's current default branch/);
  assert.match(whatsNew, /\/catkit:vet-extension/);
});

test("quick, full and fix plan in plan mode, with the approval as the stop and a way out when it is not possible", () => {
  assert.match(feature, /In `quick`, `full` and `fix`, the planning is done in Claude Code's plan mode/);
  assert.match(feature, /call `EnterPlanMode`/);
  assert.match(feature, /call `ExitPlanMode` with the whole plan as its text/);
  assert.match(feature, /write no file: hold the brief and plan as text/);
  assert.match(feature, /returns its plan as text, because plan mode blocks writing/);
  assert.match(feature, /If you cannot enter plan mode\*\* \(the tool is missing, or the run is not interactive/);
  assert.match(feature, /present the plan with `ExitPlanMode`/);
  assert.match(feature, /\*\*Brief,\*\* in plan mode, starting with "What I understood"\. With a saved brief/);
  assert.match(feature, /return the plan document as text/);
  assert.match(feature, /\*\*Brief,\*\* in plan mode, starting with "What I understood", then what was seen/);
});

test("full always threat-models the brief and the plan, revises the plan and asks for one approval", () => {
  assert.match(feature, /\*\*Plan and threat model\.\*\*/);
  assert.match(feature, /\*\*Threat model, always in full, over the brief and the plan:\*\*/);
  assert.match(feature, /list every entry point the plan adds that the brief did not name/i);
  assert.match(feature, /each "what is missing" becomes a numbered must-have|each row under "what is missing" becomes a numbered must-have/);
  assert.match(feature, /STOP 1, the owner approves,\s+changes or stops both/);
  assert.match(feature, /Weaknesses that stay unfixed go only in the ignored/);
  const order = ["(a) **Plan:**", "(b) **Threat model", "(c) **Revise the plan:**", "(d) Call `ExitPlanMode`"].map((p) => feature.indexOf(p));
  assert.ok(order.every((at, i) => at > (order[i - 1] ?? -1)), "the four parts of step 2 are out of order");
});

test("fix offers a threat model for security, data, permissions, money or deployment, and the reviewer checks for a bypass", () => {
  assert.match(feature, /If the bug kind is security, or the cause is in data, permissions, money or deployment/);
  assert.match(feature, /\*\*ask the owner\*\*\s+whether to run a threat model of the fix/);
  assert.match(feature, /opens no new way around the rule/);
});

test("refactor never runs a threat model", () => {
  const refactor = feature.slice(feature.indexOf("## refactor"));
  assert.doesNotMatch(refactor, /threat/i);
});

test("threat-model reads the plan of a run folder when there is one", () => {
  assert.match(threat, /\.catkit\/runs\/<name>\/` holds a plan/);
  assert.match(threat, /the plan is the design/);
});

test("the plan names the threat model file and the row each must-have comes from", () => {
  assert.match(feature, /says which\s+row it comes from \("from threat row 3"\)/);
  assert.match(feature, /The plan gets a `Threat model:` line with the path of `threat-model\.md`/);
});

test("the reviewer gets the threat model and checks every row, and flags a row with no must-have as high", () => {
  const agent = read("plugins/catkit/agents/reviewer.md");
  assert.match(feature, /`catkit:reviewer` with the plan, notes, test report, `threat-model\.md` and, if there is one, `ui\/mockup\.html`/);
  assert.match(feature, /## Threat-model check/);
  assert.match(feature, /a row with no must-have is a high finding/);
  assert.match(feature, /weakens none of the protections the "what stops it today" column\s+names/);
  assert.match(feature, /Give the reviewer that file too/);
  assert.match(feature, /if a threat model was made, to do the "Threat-model check"/);
  assert.match(agent, /A row with no must-have is a high finding/);
  assert.match(agent, /Report this under the heading "Threat model"/);
});

test("quick and fix ask for a threat model as a yes or no, and a no is written into the plan the owner approves", () => {
  assert.match(feature, /### Asking for a threat model/);
  assert.match(feature, /\*\*run a threat model of this plan, yes or no\?\*\*/);
  assert.match(feature, /It is an\s+ask, not a hint: do not skip it when it applies, and do not run it without the answer/);
  assert.match(feature, /write `Threat model: declined by the owner`/);
  assert.match(feature, /so approving the plan also approves the decision/);
  assert.match(feature, /Threat model: not asked \(non-interactive run\)/);
  assert.match(feature, /Do not ask again for the same reason\. Then ask for a threat model as described above/);
  const refactor = feature.slice(feature.indexOf("## refactor"));
  assert.doesNotMatch(refactor, /threat|UI preview/i);
});

test("a change with UI gets a preview after the plan is approved and before the branch, in quick, full and fix", () => {
  assert.match(feature, /## UI preview \(when the change has UI\)/);
  assert.match(feature, /in quick, full and fix, after the plan is approved \(plan mode is over\) and \*\*before the branch and the build\*\*/);
  assert.match(feature, /3\. \*\*UI preview\*\* if the change has UI .*then \*\*branch and build\*\*/);
  assert.match(feature, /3\. \*\*Branch,\*\* after the UI preview if the change has UI/);
  assert.match(feature, /3\. \*\*UI preview\*\* first, if the fix changes what is shown/);
});

test("the preview uses fake data, is saved as a file, becomes a private artifact when possible and loops until the owner says it is done", () => {
  assert.match(feature, /plain HTML and CSS with fake data/);
  assert.match(feature, /no secrets, no real\s+people/);
  assert.match(feature, /\.catkit\/runs\/<short-name>\/ui\/mockup\.html/);
  assert.match(feature, /publish the same page as an\s+artifact, which starts private to the owner/);
  assert.match(feature, /Otherwise give the file path and ask the owner to open it in a browser/);
  assert.match(feature, /In a non-interactive run, skip the\s+preview and say so/);
  assert.match(feature, /As\s+many rounds as the owner wants\. Do not start building while the owner is still changing it/);
  assert.match(feature, /When the owner says the UI is done/);
  assert.match(feature, /build the UI to match the approved preview; a difference\s+must be asked about first/);
});

test("the reviewer is given the mockup and checks the built UI against it", () => {
  const agent = read("plugins/catkit/agents/reviewer.md");
  assert.match(feature, /`ui\/mockup\.html`; it checks that the built UI matches it in each state/);
  assert.match(feature, /7\. \*\*Review:\*\* .*, if there is one, `ui\/mockup\.html`/);
  assert.match(agent, /If you were given a `ui\/mockup\.html`, the owner approved that UI/);
  assert.match(agent, /Report differences under the heading "UI"/);
});
