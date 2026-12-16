// /catkit:settings: one list of settings; session notes stay local through .git/info/exclude.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { HELPERS, SETTINGS } from "../../plugins/catkit/scripts/lib/settings-catalog.mjs";
import { excludeText, main } from "../../plugins/catkit/scripts/settings.mjs";

const dirs = [];
after(() => dirs.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

const CLAUDE = "# P\n\n## Project facts\n\n- default-branch: main\n\n## Other\n\ntext\n";
function project() {
  const dir = mkdtempSync(join(tmpdir(), "catkit-settings-"));
  dirs.push(dir);
  const git = (...args) => execFileSync("git", ["-c", "user.name=T", "-c", "user.email=t@example.com", ...args], { cwd: dir, encoding: "utf8" }).trim();
  git("init", "-q", "-b", "main");
  writeFileSync(join(dir, "CLAUDE.md"), CLAUDE);
  mkdirSync(join(dir, "docs/dev"), { recursive: true });
  writeFileSync(join(dir, "docs/dev/HANDOFF.md"), "note\n");
  const run = (...argv) => {
    let out = "";
    const code = main(argv, dir, (t) => (out += t));
    return { code, out };
  };
  const read = (path) => readFileSync(join(dir, path), "utf8");
  return { dir, git, run, read };
}

test("the list shows every setting and each helper of the kit", () => {
  const agents = readdirSync(fileURLToPath(new URL("../../plugins/catkit/agents", import.meta.url))).map((f) => f.slice(0, -3));
  assert.deepEqual([...HELPERS].sort(), agents.sort());
  const { out } = project().run();
  for (const { key } of SETTINGS) assert.ok(out.includes(key), key);
});

test("local notes are hidden from Git, and tracked brings them back", () => {
  const p = project();
  assert.equal(p.run("get", "session-notes").out.trim(), "not set");
  p.run("set", "session-notes", "local");
  assert.match(p.git("status", "--porcelain", "-uall"), /HANDOFF/); // shown only: nothing written
  p.run("set", "session-notes", "local", "--apply");
  assert.doesNotMatch(p.git("status", "--porcelain", "-uall"), /HANDOFF/);
  assert.equal(p.run("get", "session-notes").out.trim(), "local");
  p.run("set", "session-notes", "tracked", "--apply");
  assert.match(p.git("status", "--porcelain", "-uall"), /HANDOFF/);
});

test("already committed notes are reported, not removed", () => {
  const p = project();
  p.git("add", "docs/dev/HANDOFF.md");
  p.git("commit", "-q", "-m", "docs: x");
  assert.match(p.run("set", "session-notes", "local", "--apply").out, /git rm --cached docs\/dev\/HANDOFF\.md/);
  assert.equal(p.git("ls-files", "docs"), "docs/dev/HANDOFF.md");
});

test("the owner's own exclude lines survive both ways", () => {
  const own = "# mine\nsecret.txt\n";
  const local = excludeText(own, true);
  assert.equal(excludeText(local, true), local);
  assert.equal(excludeText(local, false), own);
});

test("a fact is set and removed, and nothing else in CLAUDE.md changes", () => {
  const p = project();
  p.run("set", "max-file-lines", "400", "--apply");
  assert.match(p.read("CLAUDE.md"), /- default-branch: main\n- max-file-lines: 400\n/);
  p.run("set", "max-file-lines", "default", "--apply");
  assert.equal(p.read("CLAUDE.md"), CLAUDE);
});

test("bad values, unknown keys and environment variables are refused", () => {
  const p = project();
  for (const [key, value] of [["max-file-lines", "many"], ["changed-coverage-min", "101"], ["model-reviewer", "gpt"], ["test", "a\n- lint: b"], ["session-notes", "remote"], ["nope", "1"], ["CATKIT_LARGE_READ_KB", "9"]])
    assert.equal(p.run("set", key, value, "--apply").code, 2, key);
  assert.equal(p.read("CLAUDE.md"), CLAUDE);
});

test("close-session and setup-project ask, with local as the recommended answer", () => {
  for (const name of ["close-session", "setup-project"]) {
    const text = readFileSync(fileURLToPath(new URL(`../../plugins/catkit/skills/${name}/SKILL.md`, import.meta.url)), "utf8").replace(/\s+/g, " ");
    assert.match(text, /set session-notes/, name);
    assert.match(text, /recommended/, name);
  }
});
