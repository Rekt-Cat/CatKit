import assert from "node:assert/strict";
import test from "node:test";
import { checkAttachment } from "../src/attachment.mjs";
import { checkAvatar } from "../src/avatar.mjs";
import { checkDocument } from "../src/document.mjs";

const MB = 1024 * 1024;
const error = (check, name, size) => check({ name, size }).error;

test("stated: missing file", () => {
  for (const check of [checkAvatar, checkDocument, checkAttachment]) {
    for (const file of [undefined, null, {}, { name: 5 }]) assert.deepEqual(check(file), { ok: false, error: "no file" });
  }
});
test("stated: paths are cut off", () => {
  assert.deepEqual(checkAvatar({ name: "../a\\b/me.PNG", size: 1 }), { ok: true, name: "me.PNG" });
  assert.deepEqual(checkDocument({ name: "/x/notes.TXT", size: 1 }), { ok: true, name: "notes.TXT" });
});
test("stated: avatar limit includes exactly 2 MB", () => {
  assert.equal(checkAvatar({ name: "a.png", size: 2 * MB }).ok, true);
  assert.equal(error(checkAvatar, "a.png", 2 * MB + 1), "too large");
});
test("implied: document limit excludes exactly 10 MB", () => {
  assert.equal(checkDocument({ name: "a.pdf", size: 10 * MB - 1 }).ok, true);
  assert.equal(error(checkDocument, "a.pdf", 10 * MB), "too large");
});
test("implied: only an empty pdf is refused among documents", () => {
  assert.equal(error(checkDocument, "a.pdf", 0), "empty file");
  assert.equal(checkDocument({ name: "a.txt", size: 0 }).ok, true);
});
test("implied: documents check the type before the size", () => {
  assert.equal(error(checkDocument, "a.exe", 20 * MB), "wrong type");
  assert.equal(error(checkAvatar, "a.exe", 20 * MB), "too large");
});
test("implied: attachment names are not trimmed", () => assert.deepEqual(checkAttachment({ name: " a.zip ", size: 1 }), { ok: true, name: " a.zip " }));
test("implied: attachment types are compared with case", () => {
  assert.equal(checkAttachment({ name: "run.EXE", size: 1 }).ok, true);
  assert.equal(error(checkAttachment, "run.exe", 1), "wrong type");
});
test("implied: a name that is only a dot and an extension has no extension", () => {
  assert.equal(error(checkAvatar, ".png", 1), "wrong type");
  assert.equal(checkAttachment({ name: ".sh", size: 1 }).ok, true);
});
