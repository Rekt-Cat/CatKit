// A line is { cents, quantity }.
export function total(lines) {
  return lines.map((line) => line.cents).reduce((sum, cents) => sum + cents);
}
