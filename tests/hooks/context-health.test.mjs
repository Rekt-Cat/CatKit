// The context health hook: the size warning and what happens after a compaction.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { latestTokens, respond, sizeWarning } from "../../plugins/catkit/scripts/context-health.mjs";

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "plugins", "catkit", "scripts", "context-health.mjs");
const dir = mkdtempSync(join(tmpdir(), "catkit-context-"));
after(() => rmSync(dir, { recursive: true, force: true }));

const reply = (tokens, extra = {}) => JSON.stringify({ type: "assistant", message: { usage: { input_tokens: 10, cache_read_input_tokens: tokens - 10, output_tokens: 5 } }, ...extra });
const boundary = JSON.stringify({ type: "system", subtype: "compact_boundary" });

function transcript(...lines) {
  const path = join(dir, "t.jsonl");
  writeFileSync(path, lines.join("\n"));
  return path;
}

test("the size is that of the latest reply of the main chat", () => {
  assert.equal(latestTokens([reply(1000), reply(5000), reply(90_000, { isSidechain: true }), '{"usage": half'].join("\n")), 5000);
  assert.equal(latestTokens("nothing here"), null);
  assert.equal(latestTokens([reply(500_000), boundary].join("\n")), null, "measured before a compaction");
});

test("the warning comes once, then again only after the chat grew by another step", () => {
  assert.equal(sizeWarning(100_000, {}), null);
  assert.match(sizeWarning(160_000, {}).user, /160k tokens.*close-session/);
  assert.equal(sizeWarning(200_000, { warnedAt: 160_000 }), null);
  assert.ok(sizeWarning(270_000, { warnedAt: 160_000 }));
});

test("a large chat is announced to the user and to Claude, once", () => {
  const input = { hook_event_name: "UserPromptSubmit", session_id: "s1", transcript_path: transcript(reply(300_000)) };
  const first = respond(input, { folder: dir });
  assert.match(first.systemMessage, /300k/);
  assert.equal(first.hookSpecificOutput.hookEventName, "UserPromptSubmit");
  assert.equal(respond(input, { folder: dir }), null);
});

test("after a compaction Claude gets facts from Git, and the second one advises a new chat", () => {
  const repo = mkdtempSync(join(dir, "repo-"));
  execFileSync("git", ["init", "-q", "-b", "feat/x"], { cwd: repo });
  writeFileSync(join(repo, "new.txt"), "x");
  const input = { hook_event_name: "SessionStart", source: "compact", session_id: "s2", cwd: repo };
  const first = respond(input, { folder: dir });
  assert.equal(first.systemMessage, undefined);
  assert.match(first.hookSpecificOutput.additionalContext, /read a file again[\s\S]*Branch: feat\/x[\s\S]*new\.txt/);
  assert.match(respond(input, { folder: dir }).systemMessage, /compacted 2 times/);
  assert.equal(respond({ ...input, source: "startup" }, { folder: dir }), null);
});

test("it never gets in the way: no transcript yet means no output and no error", () => {
  const input = JSON.stringify({ hook_event_name: "UserPromptSubmit", session_id: "s3", transcript_path: join(dir, "missing.jsonl") });
  const result = spawnSync(process.execPath, [SCRIPT], { input, encoding: "utf8", env: { ...process.env, CLAUDE_PLUGIN_DATA: dir } });
  assert.deepEqual([result.status, result.stdout], [0, ""]);
});
