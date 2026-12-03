// The generated parts of the documents, and command names written in documents.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { build, catalog, END, hooks, readmeBlock, skills, START, withBlock } from "../../scripts/build-docs.mjs";
import { checkCommandNames } from "../../scripts/check-kit.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const dirs = [];
after(() => dirs.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

function kit(files) {
  const dir = mkdtempSync(join(tmpdir(), "catkit-docs-"));
  dirs.push(dir);
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  return dir;
}

const DEMO = {
  "README.md": `# x\n\n${START}\n${END}\n\ntail\n`,
  "docs/a.md": "# a\n",
  "plugins/catkit/skills/hello/SKILL.md": '---\nname: hello\ndescription: Says a | b.\ndisable-model-invocation: true\nargument-hint: "<who>"\n---\n',
  "plugins/catkit/agents/helper.md": "---\nname: helper\ndescription: Helps.\nmodel: sonnet\neffort: low\nmaxTurns: 5\ntools: Read\n---\n",
  "plugins/catkit/scripts/guard.mjs": "#!/usr/bin/env node\n// Guards things: refuses bad calls. More words follow here.\n",
  "plugins/catkit/hooks/hooks.json": JSON.stringify({ hooks: { PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "node", args: ["${CLAUDE_PLUGIN_ROOT}/scripts/guard.mjs"], onFailure: "block" }] }] } }),
};

test("the command list and catalog are made from the files", () => {
  const dir = kit(DEMO);
  build(dir);
  const readme = readFileSync(join(dir, "README.md"), "utf8");
  assert.match(readme, /All commands \(1\)<\/strong> and helpers \(1\)/);
  assert.match(readme, /`\/catkit:hello <who>` \| Says a \\\| b\. \| you type it/);
  assert.ok(readme.startsWith("# x\n") && readme.endsWith("\ntail\n"), "the rest of the README is untouched");
  assert.equal(withBlock(readme, readmeBlock(dir)), readme, "building twice changes nothing");
  assert.deepEqual(hooks(dir)[0], { name: "guard", event: "PreToolUse", matcher: "Bash", blocks: true, purpose: "Guards things: refuses bad calls." });
  assert.match(catalog(dir), /\| helper \| sonnet \| low \| 5 \| Read \| Helps\. \|/);
});

test("a README without markers is refused", () => {
  assert.equal(withBlock("# no markers\n", "x"), null);
  assert.throws(() => build(kit({ ...DEMO, "README.md": "# no markers\n" })), /markers/);
});

test("a command that does not exist is reported", () => {
  const dir = kit({ ...DEMO, "docs/a.md": "Use /catkit:hello, not /catkit:goodbye.\n" });
  assert.deepEqual(checkCommandNames(dir), ['docs/a.md: "/catkit:goodbye" is not a command of the kit.']);
});

test("the real README and catalog are current, and every command has a description", () => {
  const read = (path) => readFileSync(join(ROOT, path), "utf8").replace(/\r\n/g, "\n");
  assert.equal(withBlock(read("README.md"), readmeBlock(ROOT)), read("README.md"), "run node scripts/build-docs.mjs");
  assert.equal(read("docs/CATALOG.md"), catalog(ROOT), "run node scripts/build-docs.mjs");
  assert.ok(skills(ROOT).length >= 17 && skills(ROOT).every((s) => s.description));
  assert.ok(hooks(ROOT).every((h) => h.purpose.length > 15), "every hook script starts with a comment saying what it is for");
});
