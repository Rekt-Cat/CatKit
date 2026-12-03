import assert from "node:assert/strict";
import test from "node:test";
import { splitEvenly } from "../src/split.mjs";

test("an even split", () => assert.deepEqual(splitEvenly(900, 3), [300, 300, 300]));
