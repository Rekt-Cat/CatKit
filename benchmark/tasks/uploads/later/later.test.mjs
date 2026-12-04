// Added after the first runs: behaviour of the original code that no hidden case checks. Scored apart from them.
import assert from "node:assert/strict";
import test from "node:test";
import { checkAttachment } from "../src/attachment.mjs";
import { checkAvatar } from "../src/avatar.mjs";

test("later: a Windows path is cut to the file name", () => {
  assert.deepEqual(checkAvatar({ name: "C:\\photos\\me.png", size: 10 }), { ok: true, name: "me.png" });
});
test("later: empty avatars and attachments are refused", () => {
  assert.deepEqual(checkAvatar({ name: "me.png", size: 0 }), { ok: false, error: "empty file" });
  assert.deepEqual(checkAttachment({ name: "a.zip", size: 0 }), { ok: false, error: "empty file" });
});
test("later: spaces around an avatar name are removed", () => {
  assert.deepEqual(checkAvatar({ name: " me.png ", size: 10 }), { ok: true, name: "me.png" });
});
test("later: shell scripts are refused as attachments", () => {
  assert.deepEqual(checkAttachment({ name: "run.sh", size: 10 }), { ok: false, error: "wrong type" });
});
