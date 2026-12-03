// The programs the feature pipeline relies on: the quality gate and the fix-branch picker, run against real Git repositories.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { listFixBranches } from "../../plugins/catkit/scripts/pick-fix-branch.mjs";
import { inspect, main, runChecks } from "../../plugins/catkit/scripts/quality-gate.mjs";

const repos = [];
after(() => repos.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

function makeRepo() {
  const dir = mkdtempSync(join(tmpdir(), "catkit-pipe-"));
  repos.push(dir);
  const git = (...args) => execFileSync("git", ["-c", "user.name=T", "-c", "user.email=t@example.com", ...args], { cwd: dir, encoding: "utf8" }).trim();
  const write = (path, text) => {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  };
  const commit = (path, text, message) => {
    write(path, text);
    git("add", ".");
    git("commit", "-q", "-m", message);
  };
  git("init", "-q", "-b", "main");
  commit("CLAUDE.md", "# x\n\n## Project facts\n\n- default-branch: main\n", "docs: start");
  return { dir, git, write, commit };
}

const change = (path, added = [], status = "M", size = 10) => ({ path, added, status, size });
const SILENCE = "// @ts-" + "ignore";

test("the gate refuses shortcuts the change adds", () => {
  const bad = [
    change("src/a.ts", ["const x: any = 1;"]),
    change("src/a.ts", [SILENCE]),
    change("src/a.js", ["// eslint-" + "disable-next-line"]),
    change("src/a.test.ts", ['it.' + 'only("x", () => {})']),
    change("tests/test_a.py", ["@pytest.mark." + "skip"]),
    change("app/FooTest.kt", ["@Ig" + "nore"]),
    change(".env.example", ["NEXT_PUBLIC_API_" + "SECRET=x"]),
    change("src/a.test.ts", [], "D"),
    change("assets/big.bin", [], "A", 2 * 1024 * 1024),
  ];
  for (const file of bad) assert.notDeepEqual(inspect([file, change("tests/x.test.ts")]).problems, [], `${file.path} ${file.added[0] ?? file.status}`);
});

test("the gate lets normal changes through", () => {
  const files = [
    change("src/a.ts", ["const company: string = name;", "// handles any value"]),
    change("src/rules.mjs", ['  ["rule", /(@ts-' + 'ignore|it\\.skip)/],', 'const text = "it.' + 'skip is not allowed";']),
    change("docs/a.md", ["Never write it.skip or " + "@ts-ignore."]),
    change("src/a.test.ts", ["it('skips nothing', () => {})"]),
    change("src/old.ts", [], "D"),
  ];
  assert.deepEqual(inspect(files), { problems: [], warnings: [] });
});

test("code without a test warns, and fails when tests are required", () => {
  const files = [change("src/a.ts", ["const a = 1;"])];
  assert.equal(inspect(files).warnings.length, 1);
  assert.equal(inspect(files, { requireTests: true }).problems.length, 1);
  assert.deepEqual(inspect([...files, change("checks/a.ts")], { facts: { "test-paths": "checks/" } }).warnings, []);
});

test("the gate runs the project's checks and reports failures and missing commands", () => {
  const ran = [];
  const result = runChecks("/x", { types: "`tc`", test: "t" }, { write: () => {}, run: (c) => (ran.push(c), c === "t" ? 1 : 0) });
  assert.deepEqual(ran, ["tc", "t"]);
  assert.match(result.problems.join(), /test command failed/);
  assert.match(result.warnings.join(), /No "lint" command/);
});

test("the gate sees committed, uncommitted and new files of a branch", () => {
  const { dir, git, write, commit } = makeRepo();
  git("switch", "-q", "-c", "feat/x");
  commit("src/a.ts", "export const a = 1;\n", "feat(x): a");
  let output = "";
  const run = () => ((output = ""), main([], dir, (t) => (output += t)));
  assert.equal(run(), 0);
  assert.match(output, /1 changed file/);
  write("src/new.ts", "export const b: any = 2;\n");
  assert.equal(run(), 1);
  assert.match(output, /src\/new\.ts: the change adds a type escape/);
});

test("the picker lists only unmerged fix branches, with what is needed to decide", () => {
  const { dir, git, commit } = makeRepo();
  git("switch", "-q", "-c", "fix/token");
  commit("src/token.ts", "1\n", "fix(collab): refresh the token\n\nbody\n\nBug-kind: wrong-result");
  git("switch", "-q", "main");
  git("switch", "-q", "-c", "fix/merged");
  commit("src/b.ts", "1\n", "fix(ui): b\n\nbody");
  git("switch", "-q", "main");
  git("merge", "-q", "--no-ff", "-m", "Merge fix/merged", "fix/merged");
  git("switch", "-q", "-c", "feat/other");
  const { base, branches } = listFixBranches(dir);
  assert.equal(base, "main");
  assert.deepEqual(branches.map((b) => b.name), ["fix/token"]);
  assert.deepEqual(branches[0].scopes, ["collab"]);
  assert.deepEqual(branches[0].bugKinds, ["wrong-result"]);
  assert.deepEqual(branches[0].files, ["src/token.ts"]);
  assert.equal(branches[0].withinLimits, true);
  assert.equal(listFixBranches(dir, { now: new Date(Date.now() + 9 * 86_400_000) }).branches[0].withinLimits, false);
});
