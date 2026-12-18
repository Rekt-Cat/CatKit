// /catkit:settings: one list of settings; session notes stay local through .git/info/exclude.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { GROUPS, HELPERS, SETTINGS } from "../../plugins/catkit/scripts/lib/settings-catalog.mjs";
import { interpret, labelOf, pagesOf } from "../../plugins/catkit/scripts/lib/settings-menu.mjs";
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
  const state = { stdin: "" };
  const run = (...argv) => {
    let out = "";
    const code = main(argv, dir, (t) => (out += t), () => state.stdin);
    return { code, out };
  };
  const read = (path) => readFileSync(join(dir, path), "utf8");
  return { dir, git, run, read, state };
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

function popups(p) {
  const all = [JSON.parse(p.run("menu").out)];
  for (const group of GROUPS) for (let page = 1; page <= pagesOf(group); page += 1) all.push(JSON.parse(p.run("menu", group, String(page)).out));
  return all;
}

test("every popup fits the question dialogue: at most 4 questions, 2 to 4 choices, short headers", () => {
  for (const popup of popups(project())) {
    assert.ok(popup.questions.length >= 1 && popup.questions.length <= 4);
    for (const q of popup.questions) {
      assert.ok(q.options.length >= 2 && q.options.length <= 4, q.header);
      assert.ok(q.header.length <= 12, q.header);
      for (const o of q.options) assert.ok(o.label && o.description, q.header);
    }
  }
});

test("the pages hold every editable setting once, with the current value in each question", () => {
  const p = project();
  p.run("set", "max-file-lines", "400", "--apply");
  const keys = popups(p).flatMap((popup) => popup.keys);
  assert.deepEqual(keys.sort(), SETTINGS.filter((s) => s.where !== "env").map((s) => s.key).sort());
  const text = JSON.stringify(JSON.parse(p.run("menu", "Limits and warnings", "1").out));
  assert.match(text, /File length: [^"]*Now: 400/);
  assert.equal(p.run("menu", "Nothing", "1").code, 2);
  assert.equal(p.run("menu", "Helper models", "4").code, 2);
});

test("every page ends with a way back, and only offers moves that exist", () => {
  const labels = (group, page) => JSON.parse(p.run("menu", group, String(page)).out).questions.at(-1).options.map((o) => o.label);
  const p = project();
  assert.deepEqual(labels("Helper models", 1), ["Next page", "Back to areas", "Save and finish"]);
  assert.deepEqual(labels("Helper models", 2), ["Next page", "Previous page", "Back to areas", "Save and finish"]);
  assert.deepEqual(labels("Helper models", 3), ["Previous page", "Back to areas", "Save and finish"]);
  assert.deepEqual(labels("Session notes", 1), ["Back to areas", "Save and finish"]);
  const page = JSON.parse(p.run("menu", "Helper models", "1").out);
  assert.equal(page.questions.length, page.keys.length + 1);
  assert.match(page.questions[0].question, /^\[1\/3\] /);
});

test("many answers are saved in one run and one bad answer does not stop the others", () => {
  const p = project();
  p.state.stdin = JSON.stringify([{ key: "model-reviewer", answer: "Opus" }, { key: "max-file-lines", answer: "lots" }, { key: "model-tester", answer: "Sonnet" }]);
  const out = p.run("answers");
  assert.equal(out.code, 2);
  assert.match(p.read("CLAUDE.md"), /- model-reviewer: opus/);
  assert.match(p.read("CLAUDE.md"), /- model-tester: sonnet/);
  assert.match(out.out, /max-file-lines: .*whole number/);
  p.state.stdin = "not json";
  assert.equal(p.run("answers").code, 2);
  const all = JSON.parse(p.run("menu", "all").out);
  assert.equal(all.groups["Helper models"].length, 3);
  assert.equal(all.root.questions.length, 1);
});

test("popup answers are saved, left alone or refused", () => {
  const p = project();
  const answer = (key, text) => p.run("answer", key, text);
  assert.match(answer("model-reviewer", "Opus").out, /opus \(saved\)/);
  assert.match(p.read("CLAUDE.md"), /- model-reviewer: opus/);
  assert.match(answer("model-reviewer", "Keep current").out, /unchanged/);
  assert.match(answer("model-reviewer", "haiku").out, /saved/); // typed in "Other"
  assert.equal(answer("model-reviewer", "gpt").code, 2);
  answer("model-reviewer", "Kit's choice");
  assert.doesNotMatch(p.read("CLAUDE.md"), /model-reviewer/);
  answer("session-notes", "Local (recommended)");
  assert.equal(p.run("get", "session-notes").out.trim(), "local");
  answer("session-notes", "Committed");
  assert.equal(p.run("get", "session-notes").out.trim(), "tracked");
  answer("max-file-lines", "250");
  assert.match(p.read("CLAUDE.md"), /max-file-lines: 250/);
  assert.equal(answer("max-file-lines", "lots").code, 2);
  assert.equal(answer("CATKIT_LARGE_READ_KB", "9").code, 2);
  assert.equal(interpret(SETTINGS.find((s) => s.key === "types"), "npm run types"), "npm run types");
  assert.equal(labelOf(SETTINGS.find((s) => s.key === "model-docs-keeper")), "Docs-keeper");
});

test("the settings skill opens the popup first and prints no table", () => {
  const text = readFileSync(fileURLToPath(new URL("../../plugins/catkit/skills/settings/SKILL.md", import.meta.url)), "utf8").replace(/\s+/g, " ");
  assert.match(text, /Do not print a table/);
  assert.match(text, /select:AskUserQuestion/);
  assert.match(text, /settings\.mjs menu/);
  assert.match(text, /menu all/);
  assert.match(text, /Back to areas/);
  assert.match(text, /settings\.mjs answers/);
  assert.match(text, /Never save one setting at a time/);
});
