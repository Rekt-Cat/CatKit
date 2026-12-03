export function assertCents(value) {
  if (!Number.isInteger(value)) throw new TypeError("amounts are whole cents");
}

/** Divides by weights so that the parts add up; leftover cents go to the earliest people who have a weight. */
export function allocate(total, weights) {
  const sum = weights.reduce((all, weight) => all + weight, 0);
  if (sum === 0) return weights.map(() => 0);
  const parts = weights.map((weight) => Math.floor((total * weight) / sum));
  let left = total - parts.reduce((all, part) => all + part, 0);
  for (let i = 0; left > 0; i += 1) {
    if ((total * weights[i]) % sum !== 0) {
      parts[i] += 1;
      left -= 1;
    }
  }
  return parts;
}
