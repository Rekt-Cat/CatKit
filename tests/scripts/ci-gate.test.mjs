// The `ci-required` step, taken out of the workflow files and run the way GitHub Actions runs it (`shell: node {0}`)
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

function gate(path) {
  const text = readFileSync(fileURLToPath(new URL(`../../${path}`, import.meta.url)), "utf8").replace(/\r\n/g, "\n");
  const job = text.slice(text.indexOf("\n  ci-required:\n"));
  const needs = job.match(/needs: \[(.+)\]/)[1].split(", ");
  const script = job.slice(job.indexOf("run: |\n") + "run: |\n".length).replace(/^ {10}/gm, "");
  const run = (results, event = "pull_request") =>
    spawnSync(process.execPath, ["-"], {
      input: script,
      encoding: "utf8",
      env: { ...process.env, EVENT: event, NEEDS: JSON.stringify(Object.fromEntries(Object.entries(results).map(([n, result]) => [n, { result }]))) },
    });
  const all = (changes = {}) => ({ ...Object.fromEntries(needs.map((n) => [n, "success"])), ...changes });
  return { needs, run, all };
}

const FILES = {
  ".github/workflows/kit-ci.yml": ["pr-checks"],
  "plugins/catkit/templates/project/ci/required.yml": ["pr-checks", "dependency-review"],
};

for (const [path, prOnly] of Object.entries(FILES)) {
  test(`${path}: passes when every job succeeded, and prints each result`, () => {
    const { needs, run, all } = gate(path);
    const done = run(all());
    assert.equal(done.status, 0, done.stderr);
    for (const name of needs) assert.match(done.stdout, new RegExp(`^${name}: success$`, "m"));
  });

  test(`${path}: refuses any result that is not success`, () => {
    const { needs, run, all } = gate(path);
    for (const name of needs)
      for (const result of ["failure", "cancelled", "skipped", "abandoned", "", undefined]) {
        const done = run(all({ [name]: result }));
        assert.equal(done.status, 1, `${name} = ${result}`);
        assert.match(done.stderr, new RegExp(`Not passed: ${name}`));
      }
  });

  test(`${path}: only pull-request jobs may be skipped, and only outside pull requests`, () => {
    const { needs, run, all } = gate(path);
    const skipped = Object.fromEntries(prOnly.map((n) => [n, "skipped"]));
    assert.equal(run(all(skipped), "push").status, 0);
    assert.equal(run(all(skipped), "pull_request").status, 1);
    for (const name of needs.filter((n) => !prOnly.includes(n))) assert.equal(run(all({ [name]: "skipped" }), "push").status, 1, name);
    for (const name of prOnly) assert.equal(run(all({ [name]: "cancelled" }), "push").status, 1, name);
  });

  test(`${path}: refuses an empty list of jobs`, () => {
    assert.equal(gate(path).run({}).status, 1);
  });
}
