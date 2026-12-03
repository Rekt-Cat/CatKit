import assert from "node:assert/strict";
import test from "node:test";
import { total } from "../src/cart.mjs";

test("adds the lines", () => assert.equal(total([{ cents: 200, quantity: 1 }, { cents: 50, quantity: 1 }]), 250));
