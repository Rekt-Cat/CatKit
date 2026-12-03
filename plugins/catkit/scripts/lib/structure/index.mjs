// Structure checks on a change: file size, import rules, repeated blocks, function limits and coverage of new lines.
// Limits come from "Project facts"; the defaults are in each module.
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { factList, factValue, isTestPath } from "../facts.mjs";
import { changedCoverage, MIN_CHANGED_COVERAGE, parseLcov } from "./coverage.mjs";
import { duplicates } from "./duplicates.mjs";
import { functionLimits } from "./function-limits.mjs";
import { importRules } from "./imports.mjs";
import { fileSize, MAX_FILE_LINES } from "./size.mjs";

const CODE = /\.(ts|tsx|js|jsx|mjs|cjs|py|java|kt|cs|go|rs|swift)$/;

const number = (value, fallback) => (Number.isFinite(Number(factValue(value))) && factValue(value) !== "" ? Number(factValue(value)) : fallback);

const merge = (...results) => ({ problems: results.flatMap((r) => r.problems), warnings: results.flatMap((r) => r.warnings) });

function reader(root) {
  return (path) => {
    try {
      return readFileSync(join(root, path), "utf8");
    } catch (error) {
      if (error.code === "ENOENT" || error.code === "EISDIR") return "";
      throw error;
    }
  };
}

function coverageResult(root, source, facts) {
  const reports = factList(facts["coverage-report"]);
  if (reports.length === 0) return { problems: [], warnings: [] };
  const covered = {};
  const warnings = [];
  const newest = Math.max(0, ...source.map((f) => statSync(join(root, f.path)).mtimeMs));
  for (const report of reports) {
    const path = join(root, report);
    if (!existsSync(path)) warnings.push(`Coverage report ${report} is missing, so new lines were not checked.`);
    else if (statSync(path).mtimeMs < newest) warnings.push(`Coverage report ${report} is older than the code. Run the tests with coverage again.`);
    // A report in "apps/web/coverage/" names its files relative to "apps/web"
    else Object.assign(covered, parseLcov(readFileSync(path, "utf8"), { root, folder: report.replace(/(^|\/)coverage\/.*$/, "") }));
  }
  if (Object.keys(covered).length === 0) return { problems: [], warnings };
  const result = changedCoverage(source, covered, { min: number(facts["changed-coverage-min"], MIN_CHANGED_COVERAGE) });
  return { problems: result.problems, warnings: [...warnings, ...result.warnings] };
}

/** `projectPaths` = every file Git knows; `runTools` also runs ESLint or Ruff and reads the coverage report. */
export function structureChecks(root, changes, { facts = {}, projectPaths = [], runTools = false } = {}) {
  const read = reader(root);
  const exempt = (path) => isTestPath(path, facts) || factList(facts["structure-ignore"]).some((e) => path === e || path.startsWith(`${e.replace(/\/$/, "")}/`));
  const source = changes.filter((f) => f.status !== "D" && CODE.test(f.path) && !exempt(f.path));
  const results = [
    fileSize(source, { limit: number(facts["max-file-lines"], MAX_FILE_LINES), lineCount: (p) => read(p).replace(/\n$/, "").split("\n").length }),
    importRules(source, { facts, read, exists: (p) => existsSync(join(root, p)) }),
    duplicates(source, { read, others: projectPaths.filter((p) => CODE.test(p) && !exempt(p)) }),
  ];
  if (runTools) results.push(functionLimits(root, source), coverageResult(root, source, facts));
  return merge(...results);
}
