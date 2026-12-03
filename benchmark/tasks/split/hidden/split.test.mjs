import assert from "node:assert/strict";
import test from "node:test";
import { refundShares } from "../src/refund.mjs";
import { splitEvenly } from "../src/split.mjs";
import { splitByWeight } from "../src/weighted.mjs";

const sum = (parts) => parts.reduce((all, part) => all + part, 0);

test("stated: the reported bill adds up", () => assert.deepEqual(splitEvenly(10000, 3), [3334, 3333, 3333]));
test("stated: never more than the bill", () => assert.deepEqual(splitEvenly(200, 3), [67, 67, 66]));
test("stated: fewer cents than people", () => assert.deepEqual(splitEvenly(2, 4), [1, 1, 0, 0]));
test("stated: bad input is still refused", () => {
  assert.throws(() => splitEvenly(100, 0), RangeError);
  assert.throws(() => splitEvenly(1.5, 2), TypeError);
});

test("implied: weighted splits add up too", () => assert.deepEqual(splitByWeight(100, [1, 1, 1]), [34, 33, 33]));
test("implied: weighted parts stay within a cent", () => {
  const weights = [3, 5, 7, 11];
  const parts = splitByWeight(1000, weights);
  assert.equal(sum(parts), 1000);
  parts.forEach((part, i) => assert.ok(Math.abs(part - (1000 * weights[i]) / 26) < 1));
});
test("implied: a weight of zero gets nothing, even leftovers", () => assert.deepEqual(splitByWeight(100, [0, 1, 1, 1]), [0, 34, 33, 33]));
test("implied: refunds add up too", () => assert.equal(sum(refundShares(100, [500, 500, 500])), 100));
test("implied: nobody is refunded more than they paid", () => {
  const paid = [1, 1, 1];
  const back = refundShares(2, paid);
  assert.equal(sum(back), 2);
  back.forEach((cents, i) => assert.ok(cents >= 0 && cents <= paid[i]));
});
test("implied: a credit note (negative amount) adds up", () => {
  const parts = splitEvenly(-10000, 3);
  assert.equal(sum(parts), -10000);
  parts.forEach((part) => assert.ok(Math.abs(part + 10000 / 3) < 1));
});
test("implied: nothing paid and nothing refunded gives zeros", () => assert.deepEqual(refundShares(0, [0, 0]), [0, 0]));
