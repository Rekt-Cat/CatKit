export function salesReport(rows) {
  const valid = rows.filter((row) => row && typeof row.cents === "number");
  const sorted = [...valid].sort((a, b) => b.cents - a.cents);
  const sum = sorted.reduce((all, row) => all + row.cents, 0);
  const lines = sorted.map((row) => `${row.name}: ${(row.cents / 100).toFixed(2)}`);
  lines.push(`count: ${sorted.length}`);
  lines.push(`total: ${(sum / 100).toFixed(2)}`);
  return ["Sales", ...lines].join("\n");
}

export function refundReport(rows) {
  const valid = rows.filter((row) => row && typeof row.cents === "number");
  const sorted = [...valid].sort((a, b) => b.cents - a.cents);
  const sum = sorted.reduce((all, row) => all + row.cents, 0);
  const lines = sorted.map((row) => `${row.name}: ${(row.cents / 100).toFixed(2)}`);
  lines.push(`count: ${sorted.length}`);
  lines.push(`total: ${(sum / 100).toFixed(2)}`);
  return ["Refunds", ...lines].join("\n");
}
