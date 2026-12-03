import { assertCents, portion } from "./money.mjs";

/** Divides an amount by weights, for example the nights each guest stayed. */
export function splitByWeight(total, weights) {
  assertCents(total);
  const sum = weights.reduce((all, weight) => all + weight, 0);
  if (!(sum > 0) || weights.some((weight) => weight < 0)) throw new RangeError("weights must not be negative or all zero");
  return weights.map((weight) => portion(total, weight, sum));
}
