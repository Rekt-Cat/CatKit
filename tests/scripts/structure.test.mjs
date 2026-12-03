// The structure checks of the quality gate: file size, imports, repeated blocks, coverage of new lines, function limits.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { changedCoverage, parseLcov } from "../../plugins/catkit/scripts/lib/structure/coverage.mjs";
import { duplicates } from "../../plugins/catkit/scripts/lib/structure/duplicates.mjs";
import { eslintFolder, judge } from "../../plugins/catkit/scripts/lib/structure/function-limits.mjs";
import { importRules, specifiers } from "../../plugins/catkit/scripts/lib/structure/imports.mjs";
import { structureChecks } from "../../plugins/catkit/scripts/lib/structure/index.mjs";
import { fileSize } from "../../plugins/catkit/scripts/lib/structure/size.mjs";
import { collectChanges, readDiff } from "../../plugins/catkit/scripts/quality-gate.mjs";

const dirs = [];
after(() => dirs.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

function project(files = {}) {
  const dir = mkdtempSync(join(tmpdir(), "catkit-structure-"));
  dirs.push(dir);
  const git = (...args) => execFileSync("git", ["-c", "user.name=T", "-c", "user.email=t@example.com", ...args], { cwd: dir, encoding: "utf8" }).trim();
  const write = (path, text) => {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  };
  git("init", "-q", "-b", "main");
  for (const [path, text] of Object.entries(files)) write(path, text);
  git("add", "-A");
  git("commit", "-q", "--allow-empty", "-m", "chore: x");
  return { dir, git, write };
}

const file = (path, lines, status = "M", removed = 0) => ({ path, status, added: lines, addedAt: lines.map((_, i) => i + 1), removed });
const reading = (files) => ({ read: (p) => files[p] ?? "", exists: (p) => p in files });
const block = Array.from({ length: 10 }, (_, i) => `const value${i} = compute(input, ${i});`).join("\n");

test("added line numbers come from the diff", () => {
  const diff = ["diff --git a/x b/x", "--- a/x", "+++ b/x", "@@ -1 +1,2 @@", "-old", "+new", "+more", "@@ -9,0 +11 @@", "+++counter;"].join("\n");
  assert.deepEqual(readDiff(diff), { added: ["new", "more", "++counter;"], addedAt: [1, 2, 11], removed: 1 });
});

test("a long new file fails, a long old file warns only when it grows", () => {
  const options = { limit: 5, lineCount: () => 9 };
  assert.equal(fileSize([file("a.ts", ["x"], "A")], options).problems.length, 1);
  assert.equal(fileSize([file("a.ts", ["x"])], options).warnings.length, 1);
  assert.deepEqual(fileSize([file("a.ts", ["x"], "M", 4)], options), { problems: [], warnings: [] });
});

test("a new import cycle is refused, an unrelated change in an old cycle is not", () => {
  const files = { "src/a.ts": 'import { b } from "./b";\n', "src/b.ts": 'import { c } from "@/c.js";\n', "src/c.ts": 'import { a } from "./a";\n' };
  const facts = { "import-aliases": "@/ => src/" };
  const found = importRules([file("src/c.ts", ['import { a } from "./a";'])], { facts, ...reading(files) });
  assert.match(found.problems.join(), /src\/c\.ts -> src\/a\.ts -> src\/b\.ts -> src\/c\.ts/);
  assert.deepEqual(importRules([file("src/c.ts", ["const x = 1;"])], { facts, ...reading(files) }).problems, []);
});

test("type imports and packages are not edges; a layer rule is enforced", () => {
  assert.deepEqual(specifiers('import type { A } from "./a";\nimport b from "b";\nconst c = require("./c");\nexport * from "./d";'), ["b", "./c", "./d"]);
  const files = { "src/lib/a.ts": "", "src/ui/b.ts": "" };
  const facts = { layers: "src/lib/ !> src/ui/" };
  assert.match(importRules([file("src/lib/a.ts", ['import { b } from "../ui/b";'])], { facts, ...reading(files) }).problems.join(), /must not import/);
  assert.deepEqual(importRules([file("src/ui/b.ts", ['import { a } from "../lib/a";'])], { facts, ...reading(files) }).problems, []);
});

test("a pasted block warns; a block that exists once does not", () => {
  const files = { "a.ts": block, "b.ts": `// copy\n${block}` };
  const read = (p) => files[p];
  const added = [{ path: "b.ts", addedAt: Array.from({ length: 11 }, (_, i) => i + 1) }];
  assert.match(duplicates(added, { read, others: ["a.ts", "b.ts"] }).warnings.join(), /b\.ts:2 repeats 8\+ lines of a\.ts:1/);
  assert.deepEqual(duplicates(added, { read, others: ["b.ts"] }).warnings, []);
});

test("only the new lines count for coverage", () => {
  const covered = parseLcov("SF:src/a.ts\nDA:1,3\nDA:2,0\nDA:3,0\nDA:9,0\nend_of_record\n", { root: "/p", folder: "apps/web" });
  const change = [{ path: "apps/web/src/a.ts", addedAt: [1, 2, 3, 4] }];
  assert.match(changedCoverage(change, covered).problems.join(), /33% of the new lines.*a\.ts:2,3/);
  assert.deepEqual(changedCoverage(change, covered, { min: 30 }).problems, []);
  assert.match(changedCoverage([{ path: "other.ts", addedAt: [1] }], covered).warnings.join(), /not in the coverage report/);
});

test("a new function over a limit fails, older ones are only counted", () => {
  const findings = [{ path: "a.ts", line: 3, message: "too complex" }, { path: "a.ts", line: 40, message: "too long" }];
  const judged = judge(findings, [{ path: "a.ts", addedAt: [3] }]);
  assert.deepEqual(judged.problems, ["a.ts:3: too complex"]);
  assert.match(judged.warnings.join(), /1 older finding.*lines 40/);
  const configs = [join("/p", "apps/web", "eslint.config.mjs")];
  assert.equal(eslintFolder("/p", "apps/web/src/a.ts", (p) => configs.includes(p)), join("/p", "apps/web"));
  assert.equal(eslintFolder("/p", "lib/a.ts", () => false), null);
});

test("on a real repository: a pasted block warns, tests are exempt and an old report is not trusted", () => {
  const p = project({ "src/a.ts": block, "coverage/lcov.info": "SF:src/b.ts\nDA:1,0\nend_of_record\n" });
  p.git("switch", "-q", "-c", "feat/x");
  p.write("src/b.ts", block);
  p.write("tests/b.test.ts", block);
  const changes = collectChanges(p.dir, "main");
  const run = (facts) => structureChecks(p.dir, changes, { facts, projectPaths: ["src/a.ts", "src/b.ts", "tests/b.test.ts"], runTools: true });
  const first = run({ "coverage-report": "coverage/lcov.info" });
  assert.equal(first.warnings.filter((w) => w.includes("repeats")).length, 1);
  utimesSync(join(p.dir, "coverage/lcov.info"), new Date(2000, 0), new Date(2000, 0));
  assert.match(run({ "coverage-report": "coverage/lcov.info" }).warnings.join(), /older than the code/);
  assert.match(run({ "max-file-lines": "3" }).problems.join(), /src\/b\.ts: 10 lines/);
});
