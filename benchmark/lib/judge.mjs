// Judges a finished run with tests Claude never saw. Passing depends only on tests (and, for the refactor, on the
// shared code having moved). The kit's own quality gate is reported beside it and never decides, so the kit is not its own judge.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { collectChanges, inspect } from "../../plugins/catkit/scripts/quality-gate.mjs";
import { readTask, TASKS } from "./tasks.mjs";

function nodeTest(dir, pattern) {
  // without clearing NODE_TEST_CONTEXT, a run started inside another test run reports nothing
  const { NODE_TEST_CONTEXT, ...env } = process.env;
  return spawnSync(process.execPath, ["--test", "--test-reporter=tap", pattern], { cwd: dir, env, encoding: "utf8", timeout: 60_000 });
}

/** Copies tests from the task into the run's folder, runs them and removes them again. */
function borrowed(dir, from, as) {
  cpSync(from, join(dir, as), { recursive: true });
  try {
    return nodeTest(dir, `${as}/*.test.mjs`);
  } finally {
    rmSync(join(dir, as), { recursive: true, force: true });
  }
}

export function hiddenNames(name) {
  const folder = join(TASKS, name, "hidden");
  const text = readdirSync(folder).map((file) => readFileSync(join(folder, file), "utf8")).join("\n");
  return [...text.matchAll(/^test\("((?:stated|implied): [^"]+)"/gm)].map((match) => match[1]);
}

/** Which hidden cases failed. A case with no "ok" line (for example when the module is missing) counts as failed. */
export function missedCases(names, tap) {
  const passed = new Set([...tap.matchAll(/^ok \d+ - (.+)$/gm)].map((match) => match[1].trim()));
  return names.filter((name) => !passed.has(name));
}

/** Whether the shared code really moved: the new module exists and none of the old files still does the work itself. */
function movedOut(dir, { from, into, gone }) {
  const read = (path) => (existsSync(join(dir, path)) ? readFileSync(join(dir, path), "utf8") : "");
  return existsSync(join(dir, into)) && from.every((path) => !read(path).includes(gone));
}

export function judge(name, dir, start) {
  const task = readTask(name);
  const names = hiddenNames(name);
  const missed = missedCases(names, borrowed(dir, join(TASKS, name, "hidden"), "judge-hidden").stdout);
  const failures = [];
  if (nodeTest(dir, "test/**/*.test.mjs").status !== 0) failures.push("The project's tests fail.");
  if (borrowed(dir, join(TASKS, name, "project", "test"), "judge-original").status !== 0) failures.push("The tests the project started with fail.");
  if (task.moved && !movedOut(dir, task.moved)) failures.push("The repeated code was not moved into the shared module.");
  if (missed.length > 0) failures.push(`${missed.length} of ${names.length} hidden cases fail.`);
  const changes = collectChanges(dir, start).filter((change) => !change.path.startsWith(".catkit/"));
  const gate = inspect(changes, { requireTests: task.kind !== "refactor" }).problems;
  return { passed: failures.length === 0, failures, missed, cases: names.length, gate, changed: changes.map((change) => change.path) };
}
