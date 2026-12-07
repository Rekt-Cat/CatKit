// The size warning for the files Claude reads at the start of every session.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { checkFreshness, checkProject, format, longContextFiles, MAX_CONTEXT_LINES } from "../../plugins/catkit/scripts/kit-check.mjs";
import { main as setup } from "../../plugins/catkit/scripts/setup-project.mjs";

const dirs = [];
after(() => dirs.forEach((dir) => rmSync(dir, { recursive: true, force: true })));
function folder(files = {}) {
  const dir = mkdtempSync(join(tmpdir(), "catkit-size-"));
  dirs.push(dir);
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  return dir;
}
const lines = (n) => `${Array.from({ length: n }, (_, i) => `line ${i + 1}`).join("\n")}\n`;

test("the limit is the 200 lines Claude Code's own documentation gives", () => assert.equal(MAX_CONTEXT_LINES, 200));

test("a file at the limit is fine, one line more is reported, and a final newline is not a line", () => {
  assert.deepEqual(longContextFiles(folder({ "CLAUDE.md": lines(200) })), []);
  assert.deepEqual(longContextFiles(folder({ "CLAUDE.md": lines(201) })), [{ path: "CLAUDE.md", lines: 201 }]);
  assert.deepEqual(longContextFiles(folder({ "CLAUDE.md": lines(200).replaceAll("\n", "\r\n") })), []);
});

test("every file read at session start is checked, and other documents are not", () => {
  const dir = folder({ "CLAUDE.md": lines(250), ".claude/CLAUDE.md": lines(300), "AGENTS.md": lines(10), "docs/BIG.md": lines(900) });
  assert.deepEqual(longContextFiles(dir), [{ path: "CLAUDE.md", lines: 250 }, { path: ".claude/CLAUDE.md", lines: 300 }]);
  assert.deepEqual(longContextFiles(folder()), [], "a project with none of them is fine");
});

test("kit-check and the freshness check both say what to do about it", () => {
  const dir = folder({ "package.json": JSON.stringify({ scripts: { test: "node --test" } }) });
  execFileSync("git", ["init", "-q", "-b", "main"], { cwd: dir });
  setup(["--apply", "--name", "project", "--purpose", "-"], dir, () => {});
  const clean = checkProject(dir);
  assert.deepEqual(clean.longContext, []);
  assert.match(format(clean), /over 200 lines[^\n]*: none\n/);
  writeFileSync(join(dir, "CLAUDE.md"), lines(260));
  const report = checkProject(dir);
  assert.deepEqual(report.longContext, [{ path: "CLAUDE.md", lines: 260 }]);
  assert.match(format(report), /CLAUDE\.md: 260 lines/);
  assert.match(format(report), /move detail into linked documents/);
  const finding = checkFreshness(dir).find((f) => f.startsWith("CLAUDE.md"));
  assert.match(finding, /260 lines.*more than 200.*move detail into linked documents/);
});
