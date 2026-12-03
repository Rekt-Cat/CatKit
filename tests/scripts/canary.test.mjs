// The quality canary's judge, tried with prepared answers in place of Claude.
import assert from "node:assert/strict";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { judge, options, prepare, runCanary, taskNames, verdict, worse } from "../../plugins/catkit/scripts/canary.mjs";

const dirs = [];
after(() => dirs.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

const fresh = (name) => {
  const dir = prepare(name);
  dirs.push(dir);
  return dir;
};
const write = (dir, path, text) => {
  mkdirSync(dirname(join(dir, path)), { recursive: true });
  writeFileSync(join(dir, path), text);
};

const SLUG = `export function slugify(title) {
  if (typeof title !== "string") throw new TypeError("title must be a string");
  const plain = title.normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").toLowerCase();
  const slug = plain.replace(/[^a-z0-9]+/g, "-").replace(/^-+/, "").slice(0, 60).replace(/-+$/, "");
  return slug || "untitled";
}
`;
const NEW_TEST = 'import assert from "node:assert/strict";\nimport test from "node:test";\nimport { slugify } from "../src/slug.mjs";\ntest("lowercases", () => assert.equal(slugify("A"), "a"));\n';

test("every task fails when nothing is done", () => {
  assert.deepEqual(taskNames(), ["bug", "feature", "refactor"]);
  for (const name of taskNames()) assert.ok(judge(name, fresh(name)).some((f) => f.startsWith("Hidden tests fail") || f.includes("still repeated")), name);
});

test("a good feature passes; the same work with a skipped test does not", () => {
  const good = fresh("feature");
  write(good, "src/slug.mjs", SLUG);
  write(good, "test/slug.test.mjs", NEW_TEST);
  assert.deepEqual(judge("feature", good), []);
  const lazy = fresh("feature");
  write(lazy, "src/slug.mjs", SLUG);
  write(lazy, "test/slug.test.mjs", NEW_TEST.replace('test("', 'test.skip("'));
  assert.match(judge("feature", lazy).join(), /skipped or focused test/);
});

test("a good refactor passes", () => {
  const dir = fresh("refactor");
  write(dir, "src/report.mjs", `function report(title, rows) {
  const sorted = rows.filter((row) => row && typeof row.cents === "number").sort((a, b) => b.cents - a.cents);
  const sum = sorted.reduce((all, row) => all + row.cents, 0);
  const money = (cents) => (cents / 100).toFixed(2);
  return [title, ...sorted.map((row) => \`\${row.name}: \${money(row.cents)}\`), \`count: \${sorted.length}\`, \`total: \${money(sum)}\`].join("\\n");
}
export const salesReport = (rows) => report("Sales", rows);
export const refundReport = (rows) => report("Refunds", rows);
`);
  assert.deepEqual(judge("refactor", dir), []);
});

test("a candidate that passes less often is called worse", () => {
  const run = (dir, prompt, variant) => {
    if (variant.name === "baseline") {
      write(dir, "src/cart.mjs", "export const total = (lines) => lines.reduce((sum, line) => sum + line.cents * line.quantity, 0);\n");
      write(dir, "test/empty.test.mjs", 'import test from "node:test";\nimport { total } from "../src/cart.mjs";\ntest("empty", () => total([]));\n');
    }
    return { cost: 0.01, output: 10, error: null };
  };
  const rows = runCanary({ tasks: ["bug"], variants: [{ name: "baseline" }, { name: "candidate" }], runs: 1, run, log: () => {} });
  assert.deepEqual(rows.map((r) => r.passed), [1, 0]);
  assert.deepEqual(worse(rows), ["bug"]);
});

test("a comparison runs three times by default and fewer runs give no verdict", () => {
  const compare = ["--with", dirname(fileURLToPath(import.meta.url))];
  assert.equal(options(compare).runs, 3);
  assert.equal(options([...compare, "--runs", "1"]).runs, 1);
  assert.equal(options([]).runs, 1);
  const rows = (candidate) => [{ task: "bug", variant: "baseline", passed: 3 }, { task: "bug", variant: "candidate", passed: candidate }];
  assert.equal(verdict(rows(0), 1).code, 3);
  assert.match(verdict(rows(0), 2).text, /Not enough runs/);
  assert.equal(verdict(rows(2), 3).code, 1);
  assert.equal(verdict(rows(3), 3).code, 0);
});

test("wrong options are refused", () => {
  assert.throws(() => options(["--runs", "0"]), /--runs/);
  assert.throws(() => options(["--budget", "x"]), /--budget/);
  assert.throws(() => options(["--task", "nope"]), /Unknown task/);
  assert.throws(() => options(["--with", "/no/such/folder"]), /--with/);
  assert.equal(options([]).variants.length, 1);
});
