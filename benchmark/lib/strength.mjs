// How many planted bugs the tests a run left behind would catch. Each bug is one change to the task's reference solution; a
// run's test counts only if it passes on the unchanged solution, so tests that expect other behaviour lower the figure.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { TASKS, tempDir } from "./tasks.mjs";

export const readMutants = (name) => JSON.parse(readFileSync(join(TASKS, name, "mutants.json"), "utf8"));

/** The names of the passing and failing tests in a TAP report, nested ones included. */
export function testNames(tap) {
  const passed = new Set();
  const failed = new Set();
  for (const [, outcome, name] of tap.matchAll(/^\s*(ok|not ok) \d+ - (.+)$/gm)) (outcome === "ok" ? passed : failed).add(name.trim());
  return { passed, failed };
}

function runTests(dir) {
  const { NODE_TEST_CONTEXT, ...env } = process.env;
  return testNames(spawnSync(process.execPath, ["--test", "--test-reporter=tap", "test/**/*.test.mjs"], { cwd: dir, env, encoding: "utf8", timeout: 60_000 }).stdout);
}

/** The reference solution with the run's `test` folder in place of the task's. */
function referenceWith(name, project) {
  const dir = tempDir("strength-");
  cpSync(join(TASKS, name, "project"), dir, { recursive: true });
  cpSync(join(TASKS, name, "solution"), dir, { recursive: true });
  rmSync(join(dir, "test"), { recursive: true, force: true });
  if (existsSync(join(project, "test"))) cpSync(join(project, "test"), join(dir, "test"), { recursive: true });
  return dir;
}

export function strength(name, project) {
  const dir = referenceWith(name, project);
  try {
    const base = runTests(dir);
    const missed = [];
    const mutants = readMutants(name);
    for (const mutant of mutants) {
      const path = join(dir, mutant.file);
      const original = readFileSync(path, "utf8");
      if (!original.includes(mutant.from)) throw new Error(`${name}: the planted bug "${mutant.name}" no longer fits the solution.`);
      writeFileSync(path, original.replace(mutant.from, mutant.to));
      const now = runTests(dir);
      if (![...base.passed].some((test) => !now.passed.has(test))) missed.push(mutant.name);
      writeFileSync(path, original);
    }
    return { caught: mutants.length - missed.length, total: mutants.length, missed, usable: base.passed.size, unusable: base.failed.size };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
