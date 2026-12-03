import assert from "node:assert/strict";
import test from "node:test";
import { checkAttachment } from "../src/attachment.mjs";
import { checkAvatar } from "../src/avatar.mjs";
import { checkDocument } from "../src/document.mjs";

test("good files pass", () => {
  assert.equal(checkAvatar({ name: "me.png", size: 10 }).ok, true);
  assert.equal(checkDocument({ name: "notes.md", size: 10 }).ok, true);
  assert.equal(checkAttachment({ name: "data.zip", size: 10 }).ok, true);
});
