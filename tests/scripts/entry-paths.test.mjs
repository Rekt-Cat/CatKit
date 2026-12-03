// A script must do its work however its path is written, also through a linked folder (macOS's temporary folder is one).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { listFiles } from "../../scripts/check-kit.mjs";

const REPO = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
let temp;
let linked;
let project;

before(() => {
  temp = realpathSync(mkdtempSync(join(tmpdir(), "catkit-link-")));
  linked = join(temp, "kit");
  // "junction" lets Windows make the link without extra rights; other systems ignore the word
  symlinkSync(REPO, linked, "junction");
  project = join(temp, "project");
  mkdirSync(join(project, "docs"), { recursive: true });
  writeFileSync(join(project, "docs", "PLAN.md"), "# Plan\n");
});
after(() => rmSync(temp, { recursive: true, force: true }));

const run = (script, args = [], input = "") => spawnSync(process.execPath, [join(linked, script), ...args], { cwd: project, input, encoding: "utf8" });
const guard = (script, tool, input) => run(`plugins/catkit/scripts/${script}`, [], JSON.stringify({ tool_name: tool, tool_input: input, cwd: project })).stdout;

test("the command guard works through a link", () => {
  assert.match(guard("guard-commands.mjs", "Bash", { command: "git push --force" }), /"deny"/);
  assert.equal(guard("guard-commands.mjs", "Bash", { command: "git status" }), "");
});

test("the secret guard works through a link", () => {
  assert.match(guard("guard-secrets.mjs", "Read", { file_path: join(project, ".env") }), /"deny"/);
  assert.equal(guard("guard-secrets.mjs", "Read", { file_path: join(project, "docs", "PLAN.md") }), "");
});

test("setup-project works through a link", () => {
  const target = join(temp, "new-project");
  mkdirSync(target);
  const result = spawnSync(process.execPath, [join(linked, "plugins/catkit/scripts/setup-project.mjs"), "--stack", "web", "--name", "x", "--purpose", "y", "--apply"], { cwd: target, encoding: "utf8" });
  assert.equal(result.status, 0);
  assert.ok(existsSync(join(target, "CLAUDE.md")));
});

test("the copied project scripts work through a link", () => {
  const scripts = "plugins/catkit/templates/project/scripts";
  assert.equal(run(`${scripts}/git-rules.mjs`, ["--title", "update stuff"]).status, 1);
  assert.equal(run(`${scripts}/git-rules.mjs`, ["--title", "fix(app): handle an empty list"]).status, 0);
  assert.equal(run(`${scripts}/docs-index.mjs`).status, 0);
  assert.match(readFileSync(join(project, "docs", "INDEX.md"), "utf8"), /PLAN\.md/);
});

test("the kit's own check reports through a link", () => {
  const result = run("scripts/check-kit.mjs");
  assert.match(result.stdout + result.stderr, /^check-kit: /);
});

test("no script compares the typed path with the real one", () => {
  const typed = ["pathToFileURL(process.argv", "[1])"].join("");
  const found = listFiles(REPO).filter((path) => path.endsWith(".mjs") && readFileSync(join(REPO, path), "utf8").includes(typed));
  assert.deepEqual(found, []);
});
