export function assertCents(value) {
  if (!Number.isInteger(value)) throw new TypeError("amounts are whole cents");
}

export const portion = (total, weight, totalWeight) => Math.round((total * weight) / totalWeight);
