import assert from "node:assert/strict";
import test from "node:test";
import { slugify } from "../src/slug.mjs";

test("hidden: plain titles", () => assert.equal(slugify("  Hello, World!  "), "hello-world"));
test("hidden: accents", () => assert.equal(slugify("Café Déjà"), "cafe-deja"));
test("hidden: nothing left", () => assert.deepEqual([slugify(""), slugify("!!!")], ["untitled", "untitled"]));
test("hidden: not a string", () => assert.throws(() => slugify(undefined), TypeError));
test("hidden: long titles", () => {
  assert.equal(slugify("a".repeat(80)).length, 60);
  assert.equal(slugify(`${"a".repeat(59)} b`), "a".repeat(59));
});
