// The agreed rules of /catkit:sharpen are instructions, not code. These tests only keep them from being dropped by a later
// edit; they do not show how a model follows them.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const skill = readFileSync(fileURLToPath(new URL("../../plugins/catkit/skills/sharpen/SKILL.md", import.meta.url)), "utf8").replace(/\s+/g, " ");

test("sharpen still changes nothing and asks few questions", () => {
  assert.match(skill, /disable-model-invocation: true/);
  assert.match(skill, /Do not change any project file and do not start the work/);
  assert.match(skill, /Ask every question that matters, in as many rounds as it takes/);
  assert.match(skill, /If nothing important is missing, do not ask anything/);
});

test("the brief is detailed, with no line limit and every part", () => {
  assert.doesNotMatch(skill, /under 40 lines|\b40 lines\b/);
  assert.match(skill, /detailed whatever the request/);
  const parts = ["**Goal,**", "**Today:**", "**Scope,**", "**Action:**", "**Requirements,**", "**Success,**", "**Edge cases,**", "**Design:**", "**Constraints.**", "**Risks,**", "**Assumptions,**", "**Open questions.**"];
  let at = -1;
  for (const part of parts) {
    const found = skill.indexOf(part, at + 1);
    assert.ok(found > at, `${part} is missing or out of order`);
    at = found;
  }
  assert.match(skill, /small request gets a short brief, but never by leaving out a part/);
  assert.match(skill, /Is this right\?/);
});

test("the brief says what it found, what it chose and what would fail first", () => {
  assert.match(skill, /file paths and function names/);
  assert.match(skill, /each requirement .* can be checked/);
  assert.match(skill, /simplest design that works.*rejected/);
  assert.match(skill, /what would fail first in production/);
});
