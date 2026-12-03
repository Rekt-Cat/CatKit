// Turns finished runs into a table and a projection for a full benchmark.
const mean = (values) => (values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : 0);
const allTokens = (t) => t.input + t.cacheWrite + t.cacheRead + t.output;

export function summarize(runs) {
  const arms = [...new Set(runs.map((r) => r.arm))];
  return arms.map((arm) => {
    const all = runs.filter((r) => r.arm === arm);
    // a run that broke for a reason of its own (a usage limit, a polluted setup) says nothing about the arm
    const valid = all.filter((r) => !r.invalid);
    const early = valid.filter((r) => r.first);
    return {
      arm,
      before: early.length ? { runs: early.length, passed: early.filter((r) => r.first.passed).length, missed: early.reduce((sum, r) => sum + r.first.missed.length, 0), cases: early.reduce((sum, r) => sum + r.first.cases, 0) } : null,
      runs: valid.length,
      invalid: all.length - valid.length,
      passed: valid.filter((r) => r.passed).length,
      missed: valid.reduce((sum, r) => sum + r.missed.length, 0),
      cases: valid.reduce((sum, r) => sum + r.cases, 0),
      cost: mean(valid.map((r) => r.cost)),
      tokens: mean(valid.map((r) => allTokens(r.tokens))),
      output: mean(valid.map((r) => r.tokens.output)),
      seconds: mean(valid.map((r) => r.seconds)),
    };
  });
}

export function table(rows) {
  const head = "| Arm | Passed before the reply | Missed before the reply | Passed | Hidden cases missed | Cost per run (API prices) | Tokens per run (output) | Minutes per run | Invalid |";
  const lines = rows.map((r) =>
    `| ${r.arm} | ${r.before ? `${r.before.passed}/${r.before.runs}` : "n/a"} | ${r.before ? `${r.before.missed}/${r.before.cases}` : "n/a"} | ${r.passed}/${r.runs} | ${r.missed}/${r.cases} | $${r.cost.toFixed(2)} | ${Math.round(r.tokens / 1000)}k (${Math.round(r.output / 1000)}k) | ${(r.seconds / 60).toFixed(1)} | ${r.invalid} |`,
  );
  return [head, `|${" --- |".repeat(9)}`, ...lines].join("\n");
}

/** The full benchmark, assuming every task costs what the measured ones did. */
export function projection(rows, tasks, runs) {
  const each = tasks * runs;
  const sum = (key) => rows.reduce((total, row) => total + row[key] * each, 0);
  return { sessions: rows.length * each, cost: sum("cost"), tokens: sum("tokens"), hours: sum("seconds") / 3600 };
}
