import { allocate, assertCents } from "./money.mjs";

export function splitEvenly(total, people) {
  assertCents(total);
  if (!Number.isInteger(people) || people < 1) throw new RangeError("at least one person");
  return allocate(total, Array.from({ length: people }, () => 1));
}
