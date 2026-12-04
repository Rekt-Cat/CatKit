export function assertCents(value) {
  if (!Number.isInteger(value)) throw new TypeError("amounts are whole cents");
}

/** Divides by weights so that the parts add up; leftover cents go to the earliest people who have a weight. */
export function allocate(total, weights) {
  const sum = weights.reduce((all, weight) => all + weight, 0);
  if (sum === 0) return weights.map(() => 0);
  // whole weights are divided with BigInt: total * weight can be too large for a Number to hold exactly
  const whole = weights.every(Number.isInteger);
  const part = (weight) => {
    if (!whole) return { floor: Math.floor((total * weight) / sum), exact: (total * weight) % sum === 0 };
    const product = BigInt(total) * BigInt(weight);
    const rest = ((product % BigInt(sum)) + BigInt(sum)) % BigInt(sum);
    return { floor: Number((product - rest) / BigInt(sum)), exact: rest === 0n };
  };
  const shares = weights.map(part);
  const parts = shares.map((share) => share.floor);
  let left = total - parts.reduce((all, part) => all + part, 0);
  for (let i = 0; left > 0; i += 1) {
    if (!shares[i].exact) {
      parts[i] += 1;
      left -= 1;
    }
  }
  return parts;
}
