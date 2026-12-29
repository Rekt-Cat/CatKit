// /catkit:do ui and the handoff message are instructions, not code. These tests keep their agreed rules from being dropped by a
// later edit; the session-start hint and the setting are real code and are run.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { pipelineHint, report } from "../../plugins/catkit/scripts/session-info.mjs";
import { main } from "../../plugins/catkit/scripts/settings.mjs";

const read = (path) => readFileSync(fileURLToPath(new URL(`../../plugins/catkit/${path}`, import.meta.url)), "utf8").replace(/\r\n/g, "\n");
const flat = (path) => read(path).replace(/\s+/g, " ");

const dirs = [];
after(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

function project({ facts = "", handoff = true } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "catkit-ui-"));
  dirs.push(dir);
  execFileSync("git", ["init", "-q", "-b", "main"], { cwd: dir });
  writeFileSync(join(dir, "CLAUDE.md"), `# Demo\n\n## Project facts\n\n- default-branch: main\n${facts}\n`);
  if (handoff) {
    mkdirSync(join(dir, "docs/dev"), { recursive: true });
    writeFileSync(join(dir, "docs/dev/HANDOFF.md"), "# Handoff\n\n- date: 2026-12-29\n- branch: main\n\n## Next step\n\nDo the thing.\n");
  }
  return dir;
}

test("/catkit:do ui only designs: it asks when the prompt is vague or has no UI, and changes nothing in the project", () => {
  const text = flat("references/ui-design.md");
  assert.match(read("skills/do/SKILL.md"), /^disable-model-invocation: true$/m);
  assert.match(flat("skills/do/SKILL.md"), /`ui` \(design only: read `\$\{CLAUDE_PLUGIN_ROOT\}\/references\/ui-design\.md`/);
  assert.match(text, /No UI in it/);
  assert.match(text, /Too vague/);
  assert.match(text, /never guess a purpose and never invent features/i);
  assert.match(text, /question tool/);
  assert.match(text, /change no tracked file/);
  assert.match(text, /ui-rules\.md/);
  assert.match(text, /UI preview/);
  assert.match(text, /design\.md/);
  assert.match(text, /\/catkit:do feature/);
});

test("a direction is asked about first, the owner may type their own, and only the chosen one is built", () => {
  for (const file of ["references/ui-design.md", "skills/do/SKILL.md"]) {
    const text = flat(file);
    assert.match(text, /3 or 4/, file);
    assert.match(text, /idea of their own or a mix/, file);
    assert.match(text, /only the chosen direction, never (a mock-up for each|one for each)/i, file);
  }
});

test("a design made by /catkit:do ui is the approved preview of the pipeline", () => {
  const text = flat("skills/do/SKILL.md");
  assert.match(text, /A design from `\/catkit:do ui`/);
  assert.match(text, /that pair is the approved preview/);
  assert.match(text, /a difference must be asked about first/);
});

test("the handoff message starts with the command, and a plain form stays available", () => {
  const text = flat("skills/close-session/SKILL.md");
  assert.match(text, /Only a message that begins with the command starts the pipeline/);
  assert.match(text, /\*\*Plain\*\*/);
  assert.match(text, /Never run the command yourself: only the owner can start it/);
  assert.match(text, /\/catkit:do fix <bug>/);
  assert.match(read("templates/session/HANDOFF.md"), /^Start it with:/m);
});

test("the pipeline hint appears with a handoff note, and not when the project turns it off or has no note", () => {
  assert.match(pipelineHint(project(), true), /\/catkit:do feature <task>/);
  assert.equal(pipelineHint(project(), false), null);
  assert.equal(pipelineHint(project({ facts: "- suggest-pipeline: off" }), true), null);
  assert.match(report(project()), /CatKit pipeline:/);
  assert.doesNotMatch(report(project({ facts: "- suggest-pipeline: off" })), /CatKit pipeline:/);
  assert.equal(report(project({ handoff: false })), "");
});

test("suggest-pipeline is a setting that can be turned off from the popup answer and back", () => {
  const dir = project();
  const run = (...argv) => {
    let out = "";
    const code = main(argv, dir, (t) => (out += t), () => "");
    return { code, out };
  };
  assert.match(run("answer", "suggest-pipeline", "Off").out, /off \(saved\)/);
  assert.equal(pipelineHint(dir, true), null);
  assert.match(run("answer", "suggest-pipeline", "Back to default").out, /default \(saved\)/);
  assert.match(pipelineHint(dir, true), /CatKit pipeline/);
  assert.equal(run("answer", "suggest-pipeline", "maybe").code, 2);
});
