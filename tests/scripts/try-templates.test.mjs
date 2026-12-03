// The part of the template proof that reads a generated workflow; the proof itself runs as its own CI job.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { projectInfo, workflow } from "../../plugins/catkit/scripts/setup-project.mjs";
import { jobCommands, SAMPLES } from "../../scripts/try-templates.mjs";

const dir = mkdtempSync(join(tmpdir(), "catkit-try-test-"));
after(() => rmSync(dir, { recursive: true, force: true }));

test("the commands of a generated job are read from the workflow", () => {
  writeFileSync(join(dir, "package.json"), SAMPLES.web["package.json"]);
  const text = workflow("web", projectInfo(dir));
  assert.deepEqual(jobCommands(text, "verify"), ["npm install", "npm run lint", "npm run test"]);
  assert.deepEqual(jobCommands(text, "nothing"), []);
});
