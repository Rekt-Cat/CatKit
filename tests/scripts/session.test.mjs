// Session closing: the read-only state check, the handoff note check, and open deltas at start-up.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { checkHandoff } from "../../plugins/catkit/scripts/check-handoff.mjs";
import { openDeltas, report, staleReasons } from "../../plugins/catkit/scripts/session-info.mjs";
import { format, sessionState } from "../../plugins/catkit/scripts/session-state.mjs";

const TEMPLATES = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "plugins", "catkit", "templates", "session");
const template = (name) => readFileSync(join(TEMPLATES, name), "utf8");

const repos = [];
after(() => repos.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

function makeRepo() {
  const dir = mkdtempSync(join(tmpdir(), "catkit-session-"));
  repos.push(dir);
  const git = (...args) => execFileSync("git", ["-c", "user.name=T", "-c", "user.email=t@example.com", ...args], { cwd: dir, encoding: "utf8" }).trim();
  const write = (path, text) => {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  };
  git("init", "-q", "-b", "main");
  write("src/a.js", "export const a = 1;\n");
  git("add", ".");
  git("commit", "-q", "-m", "docs: start");
  return { dir, git, write };
}

function filledNote({ branch = "main", commit = "abc1234", date = "2026-05-09" } = {}) {
  return template("HANDOFF.md").replace("<YYYY-MM-DD>", date).replace("<branch>", branch).replace("<short hash>", commit).replace("<one concrete action>", "Write the refusal test for uploads.");
}

test("the state check reports work, leftovers, debug lines and possible keys, and changes nothing", () => {
  const { dir, git, write } = makeRepo();
  const key = `${"gh" + "p_"}${"a1B2c3D4e5F6g7H8i9J0".repeat(2).slice(0, 36)}`;
  write("src/a.js", `export const a = 1;\n${"console." + "log"}(a);\n`);
  write("scratch-notes.txt", "x\n");
  write("config.txt", `token=${key}\n`);
  write(".catkit/runs/paint/gate.md", "quality-gate: passed.\n");
  const before = git("status", "--porcelain", "--untracked-files=all");
  const state = sessionState(dir);
  assert.equal(state.branch, "main");
  assert.equal(state.unpushed, null);
  assert.deepEqual(state.leftovers, ["scratch-notes.txt"]);
  assert.deepEqual(state.debugLines, ["src/a.js"]);
  assert.deepEqual(state.possibleKeys.map((k) => k.path), ["config.txt"]);
  assert.deepEqual(state.runs, [{ name: "paint", gate: "passed" }]);
  const text = format(state);
  assert.match(text, /looks like a real key: config\.txt/);
  assert.ok(!text.includes(key), "the report must never repeat a key");
  assert.equal(git("status", "--porcelain", "--untracked-files=all"), before);
});

test("a tidy repository reports nothing to worry about", () => {
  const { dir } = makeRepo();
  const text = format(sessionState(dir));
  assert.match(text, /uncommitted: nothing/);
  assert.match(text, /looks like a real key: none seen/);
  assert.match(text, /handoff note: none/);
});

test("a filled-in template is a good handoff note, and the start-up hook reads its header", () => {
  const note = filledNote();
  assert.deepEqual(checkHandoff(note), []);
  assert.deepEqual(staleReasons(note, { branch: "main", newCommits: 0, now: new Date("2026-05-10") }), []);
});

test("the handoff check refuses a note that cannot be trusted", () => {
  const problems = (note, options) => checkHandoff(note, options).join(" ");
  assert.match(problems(template("HANDOFF.md")), /date[\s\S]*commit[\s\S]*empty/);
  assert.match(problems(filledNote().replace("## Next step", "## Later")), /"## Next step" is missing/);
  assert.match(problems(filledNote().replace("## Next step", "## Summary\n\nstory\n\n## Next step")), /must be the first section/);
  assert.match(problems(`${filledNote()}${"line\n".repeat(30)}`), /keep it within/);
  const path = ["", "Users", "carol", "project"].join("/");
  assert.match(problems(`${filledNote()}- ${path}\n`), /machine path/);
  assert.equal(problems(`${filledNote()}- ${path}\n`, { tracked: false }), "");
  assert.match(problems(`${filledNote()}- ${"AKIA" + "ABCDEFGHIJKLMNOP"}\n`), /looks like an AWS/);
});

test("open deltas are counted and shown when a session starts", () => {
  const { dir, write } = makeRepo();
  assert.deepEqual(openDeltas(dir), { open: 0, immediate: 0 });
  write("docs/dev/DELTAS.md", `${template("DELTAS.md")}| 2026-05-01 | a | PLAN.md | up | routine | open | no |\n| 2026-05-01 | b | CLAUDE.md | down | immediate | open | no |\n| 2026-05-01 | c | PLAN.md | up | immediate | done | yes |\n`);
  assert.deepEqual(openDeltas(dir), { open: 2, immediate: 1 });
  assert.match(report(dir), /Open deltas[^\n]*2 \(1 immediate\)/);
});
