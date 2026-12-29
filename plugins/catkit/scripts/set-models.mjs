#!/usr/bin/env node
// Shows or changes which model a helper uses in this project. It only writes the `model-<helper>` line in the "Project
// facts" of CLAUDE.md, which the feature pipeline passes to the helper. Without --apply it shows the change only.
//
//   node set-models.mjs                       show every helper's model
//   node set-models.mjs <helper> <model>      change one (model "default" removes the project's choice)  [--apply]
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { factValue, readFacts, setFact } from "./lib/facts.mjs";
import { isMain } from "./lib/hook-io.mjs";

export const MODELS = ["opus", "sonnet", "haiku", "fable", "default"];
const PIPELINE_REVIEWER =
  "In /catkit:do feature the reviewer runs on sonnet in quick runs, and in fix and refactor unless risky; a model set here wins.";
const AGENTS = join(dirname(fileURLToPath(import.meta.url)), "..", "agents");

/** Each helper and the model written in its file. */
export function defaults() {
  return Object.fromEntries(
    readdirSync(AGENTS)
      .filter((f) => f.endsWith(".md"))
      .map((f) => [f.slice(0, -3), /^model:\s*(\S+)/m.exec(readFileSync(join(AGENTS, f), "utf8"))?.[1]]),
  );
}

/** The CLAUDE.md text with the helper's model line set, replaced or removed. */
export const setModel = (text, helper, model) => setFact(text, `model-${helper}`, model === "default" ? null : model);

export function main(argv, cwd = process.cwd(), write = (t) => process.stdout.write(t)) {
  let root = cwd;
  try {
    root = execFileSync("git", ["rev-parse", "--show-toplevel"], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    root = cwd; // not a repository: use this folder
  }
  const kit = defaults();
  const [helper, model] = argv.filter((a) => !a.startsWith("--"));
  if (!helper) {
    const facts = readFacts(root);
    for (const [name, usual] of Object.entries(kit)) {
      const own = factValue(facts[`model-${name}`]);
      write(`  ${name.padEnd(12)} ${own || usual}${own ? `  (this project; the kit's default is ${usual})` : ""}\n`);
    }
    if (!factValue(facts["model-reviewer"])) write(`\n${PIPELINE_REVIEWER}\n`);
    return 0;
  }
  if (!(helper in kit) || !MODELS.includes(model)) {
    write(`Use: set-models.mjs <${Object.keys(kit).join("|")}> <${MODELS.join("|")}> [--apply]\n`);
    return 2;
  }
  const path = join(root, "CLAUDE.md");
  const before = readFileSync(path, "utf8");
  const after = setModel(before, helper, model);
  write(model === "default" ? `${helper}: back to the kit's default (${kit[helper]}).\n` : `${helper}: ${model} in this project.\n`);
  if (model === "fable") write("Note: fable may need paid usage credits.\n");
  if (before === after) write("Nothing to change.\n");
  else if (argv.includes("--apply")) {
    writeFileSync(path, after);
    write("CLAUDE.md updated.\n");
  } else write("Nothing was written. Run again with --apply.\n");
  return 0;
}

if (isMain(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`set-models failed: ${error.message}\n`);
    process.exitCode = 1;
  }
}
