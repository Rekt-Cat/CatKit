import assert from "node:assert/strict";
import test from "node:test";
import { total } from "../src/cart.mjs";

test("hidden: quantity counts", () => assert.equal(total([{ cents: 200, quantity: 3 }, { cents: 5, quantity: 2 }]), 610));
test("hidden: empty cart", () => assert.equal(total([]), 0));
