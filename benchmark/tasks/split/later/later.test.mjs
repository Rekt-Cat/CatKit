// Added after the first runs showed this difference or gap. Scored apart from the hidden cases.
import assert from "node:assert/strict";
import test from "node:test";
import { refundShares } from "../src/refund.mjs";
import { splitByWeight } from "../src/weighted.mjs";

test("later: refunding everything returns exactly what each person paid, also for large amounts", () => {
  const paid = [65646291, 52455545, 9341932, 54831151];
  assert.deepEqual(refundShares(182274919, paid), paid);
});
// the code refused these before the fix; no hidden case checks that it still does
test("later: refunding too much and bad weights are still refused", () => {
  assert.throws(() => refundShares(11, [5, 5]), RangeError);
  assert.throws(() => splitByWeight(100, [2, -1]), RangeError);
  assert.throws(() => splitByWeight(100, [0, 0]), RangeError);
});
