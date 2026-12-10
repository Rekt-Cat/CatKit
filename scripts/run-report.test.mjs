import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { after, test } from "node:test";
import { workingMinutes } from "./lib/session-usage.mjs";
import { run } from "./run-report.mjs";

const dirs = [];
after(() => dirs.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

const PROJECT = resolve(tmpdir(), "demo_project");
const FOLDER = PROJECT.replace(/[^A-Za-z0-9]/g, "-");

/** A throwaway Claude home with the given record files for the demo project. */
function home(files) {
  const dir = mkdtempSync(join(tmpdir(), "catkit-report-"));
  dirs.push(dir);
  for (const [path, text] of Object.entries(files)) {
    const full = join(dir, "projects", path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, text);
  }
  return dir;
}

const line = (id, minute, { branch = "feat/x", written = 100, text = "private words" } = {}) =>
  JSON.stringify({
    gitBranch: branch,
    timestamp: `2026-01-02T10:${String(minute).padStart(2, "0")}:00Z`,
    message: { id, content: text, usage: { input_tokens: 10, cache_creation_input_tokens: 990, cache_read_input_tokens: 5000, output_tokens: written } },
  });

const records = home({
  [`${FOLDER}/s1.jsonl`]: [line("m1", 0, { written: 5 }), line("m1", 1, { written: 1000 }), line("m2", 3), line("other", 4, { branch: "main" }), "not json"].join("\n"),
  [`${FOLDER}/s1/subagents/agent-a.jsonl`]: [line("m2", 3), line("h1", 4, { written: 2000 })].join("\n"),
  [`${FOLDER}/s1/subagents/agent-a.meta.json`]: JSON.stringify({ agentType: "catkit:reviewer" }),
  [`${FOLDER}-other/s2.jsonl`]: line("x1", 5),
});

test("each reply counts once, per branch and per project, with helpers named", () => {
  const text = run([PROJECT, "feat/x"], records);
  // m1 (largest of its lines), m2 (once, to the main chat) and h1; not "main" and not the other project
  assert.match(text, /tokens +3k new, 15k re-read from cache, 3k written/);
  assert.match(text, /by who +main chat 51%, catkit:reviewer 49%/);
  assert.match(text, /helper runs +catkit:reviewer 1/);
  assert.match(text, /skipped +1 unreadable/);
  assert.match(text, /changed +unknown/); // the demo project is not a Git repository
});

test("no text of a conversation is printed", () => {
  assert.doesNotMatch(run([PROJECT, "feat/x"], records), /private words/);
});

test("long gaps are not working time", () => {
  assert.equal(workingMinutes([0, 2, 60, 63].map((m) => m * 60_000)), 5);
  assert.equal(workingMinutes([]), 0);
});

test("wrong input is refused with a reason", () => {
  assert.throws(() => run([PROJECT], records), /Usage/);
  assert.throws(() => run([PROJECT, "feat/none"], records), /No recorded work/);
  assert.throws(() => run([join(PROJECT, "elsewhere"), "feat/x"], records), /No session records/);
  assert.throws(() => run([PROJECT, "feat/x", "--since", "soon"], records), /needs a date/);
  assert.throws(() => run([PROJECT, "feat/x", "--since", "2026-02-01"], records), /No recorded work/);
});
