import { assertCents, portion } from "./money.mjs";

/** Gives money back in proportion to what each person paid. */
export function refundShares(refund, paid) {
  assertCents(refund);
  const sum = paid.reduce((all, cents) => all + cents, 0);
  if (refund > sum) throw new RangeError("cannot refund more than was paid");
  return paid.map((cents) => portion(refund, cents, sum));
}
