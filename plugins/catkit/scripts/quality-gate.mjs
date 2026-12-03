#!/usr/bin/env node
// The final gate of a change. It looks only at what the change adds (committed on this branch, uncommitted and new files)
// for shortcuts that lower quality, and can run the project's own checks listed in "Project facts".
//
//   node quality-gate.mjs [--base <ref>] [--run] [--require-tests]
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { factList, factValue, isTestPath, matchesEntry, readFacts } from "./lib/facts.mjs";
import { isMain } from "./lib/hook-io.mjs";

export const LARGE_FILE_BYTES = 1024 * 1024;
const CODE_FILE = /\.(ts|tsx|js|jsx|mjs|cjs|py|java|kt|cs|go|rs|swift)$/;
const RUN_FACTS = ["types", "lint", "test"];

// [name, which files, pattern]: things added to silence a checker or to switch a test off. A silencing comment must really be
// a comment, and a skip must start its line, so that text which only mentions them is not refused.
const ADDED_LINE_RULES = [
  ["a type escape (any)", /\.tsx?$/, /(:\s*any\b|\bas\s+any\b|<any>)/],
  ["a silenced checker", CODE_FILE, /((\/\/|\/\*)\s*(@ts-ignore|@ts-nocheck|eslint-disable|nolint\b)|#\s*(noqa\b|type:\s*ignore)|^\s*(@Suppress(Warnings)?\(|#pragma\s+warning\s+disable))/],
  ["a skipped or focused test", CODE_FILE, /^\s*((it|test|describe)\.(skip|only)\b|(xit|xdescribe|fit|fdescribe)\(|@Ignore\b|@Disabled\b|\[Ignore\b|@pytest\.mark\.skip|t\.Skip\()/],
  ["a secret-sounding value the browser can read", /./, /NEXT_PUBLIC_[A-Z0-9_]*(SECRET|TOKEN|PASSWORD|PRIVATE)/],
];

/**
 * Documents that must move with code, from the `docs-map` fact: "src/auth/ => docs/DECISIONS.md; package.json => docs/TOOLS.md".
 * A missing document change warns; in a `risk-paths` area it fails. It checks that a change exists, not that it is good.
 */
export function docsImpact(files, facts) {
  const result = { problems: [], warnings: [] };
  const changed = new Set(files.map((f) => f.path));
  const risky = factList(facts["risk-paths"]);
  for (const entry of (facts["docs-map"] ?? "").split(";")) {
    const [area, document] = entry.split("=>").map((s) => s?.trim().replace(/`/g, ""));
    if (!area || !document || changed.has(document)) continue;
    const hits = files.filter((f) => matchesEntry(f.path, area));
    if (hits.length === 0) continue;
    const isRisk = hits.some((f) => risky.some((r) => matchesEntry(f.path, r)));
    const message = `${area} changed (${hits[0].path}) but ${document} did not${isRisk ? " (a risk area)" : ""}.`;
    (isRisk ? result.problems : result.warnings).push(message);
  }
  return result;
}

/** Problems and warnings for a change: `files` = [{ path, status: "A" | "M" | "D", added: string[], size }]. */
export function inspect(files, { facts = {}, requireTests = false } = {}) {
  const problems = [];
  const warnings = [];
  for (const file of files) {
    const isTest = isTestPath(file.path, facts);
    if (file.status === "D") {
      if (isTest) problems.push(`${file.path}: a test file was deleted.`);
      continue;
    }
    for (const [name, which, pattern] of ADDED_LINE_RULES) {
      if (!which.test(file.path)) continue;
      const line = file.added.find((l) => pattern.test(l));
      if (line) problems.push(`${file.path}: the change adds ${name}: ${line.trim().slice(0, 100)}`);
    }
    if (file.status === "A" && file.size > LARGE_FILE_BYTES) problems.push(`${file.path}: a new file larger than 1 MB.`);
  }
  const changed = files.filter((f) => f.status !== "D");
  const source = changed.filter((f) => CODE_FILE.test(f.path) && !isTestPath(f.path, facts));
  if (source.length > 0 && !changed.some((f) => isTestPath(f.path, facts))) {
    (requireTests ? problems : warnings).push("Code changed but no test was added or changed.");
  }
  const impact = docsImpact(files, facts);
  return { problems: [...problems, ...impact.problems], warnings: [...warnings, ...impact.warnings] };
}

const git = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] });

function tryGit(cwd, ...args) {
  try {
    return git(cwd, ...args).trim();
  } catch {
    return null;
  }
}

/** The commit the change started from: the merge base with the default branch, or HEAD when there is none. */
export function findBase(root, facts) {
  const name = factValue(facts["default-branch"]) || "main";
  for (const ref of [`origin/${name}`, name]) {
    const base = tryGit(root, "merge-base", "HEAD", ref);
    if (base) return base;
  }
  return "HEAD";
}

const addedLines = (diff) => diff.split("\n").filter((l) => l.startsWith("+") && !l.startsWith("+++")).map((l) => l.slice(1));

function sizeOf(path) {
  try {
    return statSync(path).size;
  } catch {
    return 0;
  }
}

/** Every file the change touches, with the lines it adds. */
export function collectChanges(root, base) {
  const files = git(root, "diff", "--name-status", "--no-renames", "-z", base).split("\0").filter(Boolean);
  const changes = [];
  for (let i = 0; i < files.length; i += 2) {
    const [status, path] = [files[i][0], files[i + 1]];
    const added = status === "D" ? [] : addedLines(git(root, "diff", "--no-renames", "-U0", base, "--", path));
    changes.push({ path, status, added, size: sizeOf(join(root, path)) });
  }
  for (const path of git(root, "ls-files", "--others", "--exclude-standard", "-z").split("\0").filter(Boolean)) {
    const size = sizeOf(join(root, path));
    const added = size > LARGE_FILE_BYTES ? [] : readFileSync(join(root, path), "utf8").split("\n");
    changes.push({ path, status: "A", added, size });
  }
  return changes;
}

/** Runs the project's own check commands from "Project facts"; returns the ones that failed or are missing. */
export function runChecks(root, facts, { write = (t) => process.stdout.write(t), run = (command) => spawnSync(command, { cwd: root, shell: true, stdio: "inherit" }).status } = {}) {
  const problems = [];
  const warnings = [];
  for (const name of RUN_FACTS) {
    const command = factValue(facts[name]);
    if (!command) {
      warnings.push(`No "${name}" command in "Project facts", so it was not run.`);
      continue;
    }
    write(`\n== ${name}: ${command}\n`);
    const status = run(command);
    if (status !== 0) problems.push(`The ${name} command failed (exit code ${status}).`);
  }
  return { problems, warnings };
}

export function main(argv, cwd = process.cwd(), write = (t) => process.stdout.write(t)) {
  const root = tryGit(cwd, "rev-parse", "--show-toplevel");
  if (!root) {
    write("quality-gate: this folder is not a Git repository.\n");
    return 2;
  }
  const facts = readFacts(root);
  const baseFlag = argv.indexOf("--base");
  const base = baseFlag >= 0 ? argv[baseFlag + 1] : findBase(root, facts);
  const changes = collectChanges(root, base);
  const result = inspect(changes, { facts, requireTests: argv.includes("--require-tests") });
  if (argv.includes("--run")) {
    const checks = runChecks(root, facts, { write });
    result.problems.push(...checks.problems);
    result.warnings.push(...checks.warnings);
  }
  write(`\nquality-gate: ${changes.length} changed file(s) since ${base.slice(0, 8)}.\n`);
  for (const warning of result.warnings) write(`  warning: ${warning}\n`);
  for (const problem of result.problems) write(`  FAIL: ${problem}\n`);
  write(result.problems.length === 0 ? "quality-gate: passed.\n" : `quality-gate: FAILED with ${result.problems.length} problem(s).\n`);
  return result.problems.length === 0 ? 0 : 1;
}

if (isMain(import.meta.url)) process.exitCode = main(process.argv.slice(2));
