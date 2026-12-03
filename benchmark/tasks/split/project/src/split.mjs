import { assertCents, portion } from "./money.mjs";

export function splitEvenly(total, people) {
  assertCents(total);
  if (!Number.isInteger(people) || people < 1) throw new RangeError("at least one person");
  return Array.from({ length: people }, () => portion(total, 1, people));
}
