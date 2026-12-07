// The agreed rules of /catkit:commit and /catkit:pr are instructions, not code. These tests only keep them from being
// dropped by a later edit; they do not show how a model follows them.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const read = (name) => readFileSync(fileURLToPath(new URL(`../../plugins/catkit/skills/${name}/SKILL.md`, import.meta.url)), "utf8").replace(/\s+/g, " ");

test("only the owner can start commit and pr, and both read the branch with the same script", () => {
  for (const name of ["commit", "pr"]) {
    assert.match(read(name), /disable-model-invocation: true/);
    assert.match(read(name), /scripts\/branch-state\.mjs/);
  }
});

test("commit needs a yes to the shown files and message, and never forces or pushes", () => {
  const commit = read("commit");
  assert.match(commit, /Commit only after the owner agrees to the files and the message you show/);
  assert.ok(commit.indexOf("**STOP: show**") < commit.indexOf("**Commit** after the yes"));
  assert.match(commit, /On the default branch: do not commit/);
  assert.match(commit, /never use `git add -A`, `git add \.` or `commit -a`/);
  assert.match(commit, /Never include a file marked `neverCommit`/);
  assert.match(commit, /never use `--no-verify`/);
  assert.match(commit, /If a check fails, show it and stop/);
  assert.match(commit, /Never push, merge or deploy/);
  assert.match(commit, /name only checks you saw run/);
});

test("pr only writes text, from what the branch adds, without invented results", () => {
  const pr = read("pr");
  assert.match(pr, /Never push, create or edit the pull request, merge or commit/);
  assert.match(pr, /The description follows the diff/);
  assert.match(pr, /only what the default branch does not have/);
  assert.match(pr, /never invent a result/);
  assert.match(pr, /New since the last push/);
  assert.match(pr, /No attribution lines/);
});
