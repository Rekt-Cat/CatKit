// Test coverage of the lines the change adds, from an lcov report the project's tests already wrote (Vitest, Jest, c8 and
// pytest-cov can all write one). Total coverage is not judged, so old untested code does not fail a new change.
import { isAbsolute, posix, relative } from "node:path";

export const MIN_CHANGED_COVERAGE = 80;

/** { file: Map(line -> hits) } from lcov text; paths are made relative to the project root. */
export function parseLcov(text, { root, folder = "" }) {
  const files = {};
  let current = null;
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith("SF:")) {
      const source = line.slice(3).trim();
      const path = isAbsolute(source) ? relative(root, source) : posix.join(folder, source.replace(/\\/g, "/"));
      current = files[path.replace(/\\/g, "/")] ??= new Map();
    } else if (current && line.startsWith("DA:")) {
      const [number, hits] = line.slice(3).split(",").map(Number);
      current.set(number, Math.max(hits, current.get(number) ?? 0));
    }
  }
  return files;
}

export function changedCoverage(files, covered, { min = MIN_CHANGED_COVERAGE } = {}) {
  const result = { problems: [], warnings: [] };
  let total = 0;
  let hit = 0;
  const missed = [];
  for (const file of files) {
    const lines = covered[file.path];
    if (!lines) {
      if (file.addedAt.length > 0) result.warnings.push(`${file.path}: not in the coverage report, so its new lines are unchecked.`);
      continue;
    }
    const measured = file.addedAt.filter((n) => lines.has(n));
    const untested = measured.filter((n) => lines.get(n) === 0);
    total += measured.length;
    hit += measured.length - untested.length;
    if (untested.length > 0) missed.push(`${file.path}:${untested.slice(0, 8).join(",")}`);
  }
  const percent = total === 0 ? 100 : Math.floor((hit / total) * 100);
  if (percent < min) result.problems.push(`Tests run ${percent}% of the new lines (minimum ${min}%). Not run: ${missed.join("; ")}`);
  return result;
}
