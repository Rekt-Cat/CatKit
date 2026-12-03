// Functions that are too complex, long, deeply nested or take too many values. It uses the project's own ESLint (core rules
// only) or Ruff on the changed files, without editing any config. A function the change creates fails; older ones in a changed file warn.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative } from "node:path";

export const LIMITS = { complexity: 12, "max-lines-per-function": 80, "max-depth": 4, "max-params": 5 };
const RUFF_RULES = "C901,PLR0912,PLR0913,PLR0915";
const ESLINT_CONFIGS = ["eslint.config.js", "eslint.config.mjs", "eslint.config.cjs", "eslint.config.ts", ".eslintrc.json", ".eslintrc.js", ".eslintrc.cjs"];

const eslintRule = (name, max) => (name === "max-lines-per-function" ? { max, skipBlankLines: true, skipComments: true } : max);

/**
 * Findings ({ path, line, message }) in changed files. The tools report only a function's first line, so: a function whose
 * first line the change adds or edits is a problem; older ones are only counted per file, so old code does not block.
 */
export function judge(findings, files) {
  const problems = [];
  const older = new Map();
  for (const f of findings) {
    const added = new Set(files.find((file) => file.path === f.path)?.addedAt);
    if (added.has(f.line)) problems.push(`${f.path}:${f.line}: ${f.message}`);
    else older.set(f.path, [...(older.get(f.path) ?? []), f.line]);
  }
  const warnings = [...older].map(([path, lines]) => `${path}: ${lines.length} older finding(s) over the limits (lines ${[...new Set(lines)].slice(0, 5).join(", ")}). Do not make them worse.`);
  return { problems, warnings };
}

/** The nearest folder, up to the project root, that has an ESLint config. */
export function eslintFolder(root, path, exists = existsSync) {
  for (let folder = dirname(path); ; folder = dirname(folder)) {
    if (ESLINT_CONFIGS.some((name) => exists(join(root, folder, name)))) return join(root, folder);
    if (folder === "." || folder === dirname(folder)) return null;
  }
}

/** Runs a tool that prints JSON; it exits with 1 when it has findings, which is not an error here. */
function jsonFrom(program, args, cwd) {
  try {
    return JSON.parse(execFileSync(program, args, { cwd, encoding: "utf8", maxBuffer: 32 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] }));
  } catch (error) {
    if (error.status === 1 && error.stdout) return JSON.parse(error.stdout);
    throw error;
  }
}

function eslintFindings(root, folder, paths, limits) {
  const manifest = createRequire(join(folder, "noop.js")).resolve("eslint/package.json");
  const rules = Object.entries(limits).flatMap(([name, max]) => ["--rule", JSON.stringify({ [name]: ["error", eslintRule(name, max)] })]);
  const report = jsonFrom(process.execPath, [join(dirname(manifest), "bin", "eslint.js"), "--format", "json", ...rules, ...paths.map((p) => relative(folder, join(root, p)))], folder);
  return report.flatMap((file) =>
    file.messages
      .filter((m) => m.ruleId in limits)
      .map((m) => ({ path: relative(root, file.filePath).replace(/\\/g, "/"), line: m.line, message: m.message })),
  );
}

function ruffFindings(root, paths) {
  const report = jsonFrom("ruff", ["check", "--no-fix", "--select", RUFF_RULES, "--output-format", "json", ...paths], root);
  return report.map((m) => ({ path: relative(root, m.filename).replace(/\\/g, "/"), line: m.location.row, message: m.message }));
}

export function functionLimits(root, files, { limits = LIMITS } = {}) {
  const findings = [];
  const warnings = [];
  const attempt = (name, run) => {
    try {
      findings.push(...run());
    } catch (error) {
      warnings.push(`Function limits were not checked with ${name}: ${error.message.split("\n")[0].slice(0, 160)}`);
    }
  };
  const groups = new Map();
  for (const file of files.filter((f) => /\.(ts|tsx|js|jsx|mjs|cjs)$/.test(f.path))) {
    const folder = eslintFolder(root, file.path);
    if (folder) groups.set(folder, [...(groups.get(folder) ?? []), file.path]);
    else warnings.push(`${file.path}: no ESLint config found, so function limits were not checked.`);
  }
  for (const [folder, paths] of groups) attempt("ESLint", () => eslintFindings(root, folder, paths, limits));
  const python = files.filter((f) => f.path.endsWith(".py")).map((f) => f.path);
  if (python.length > 0) attempt("Ruff", () => ruffFindings(root, python));
  const judged = judge(findings, files);
  return { problems: judged.problems, warnings: [...warnings, ...judged.warnings] };
}
