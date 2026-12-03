#!/usr/bin/env node
// Compares a project with the kit's current templates and reports what differs or is missing. Read-only: it proposes
// nothing on disk. A difference is normal (projects are customised); the list is for deciding what to take over.
import { execFileSync } from "node:child_process";
import { readFacts } from "./lib/facts.mjs";
import { isMain } from "./lib/hook-io.mjs";
import { detectStack, planActions, projectFiles, projectInfo, STACKS } from "./setup-project.mjs";

const WANTED_FACTS = ["default-branch", "commit-scopes", "test"];

export function checkProject(root, stack = detectStack(root)) {
  if (!STACKS.includes(stack)) throw new Error(`say which stack: --stack ${STACKS.join("|")}`);
  const info = projectInfo(root);
  const actions = planActions(root, projectFiles(stack, info, { name: "project", purpose: "-" }), info);
  const facts = readFacts(root);
  return {
    stack,
    missing: actions.filter((a) => a.action === "create").map((a) => a.path),
    differs: actions.filter((a) => a.action === "propose" && !a.hook).map((a) => a.path),
    missingLines: actions.filter((a) => a.action === "append").map((a) => ({ path: a.path, lines: a.added })),
    missingFacts: WANTED_FACTS.filter((key) => !facts[key]),
  };
}

export function format(report) {
  const list = (title, items) => (items.length === 0 ? `${title}: none\n` : `${title}:\n${items.map((i) => `  - ${i}`).join("\n")}\n`);
  return [
    `Stack: ${report.stack}\n`,
    list("Files the kit has and this project lacks", report.missing),
    list("Files that differ from the kit's (often on purpose)", report.differs),
    list("Missing ignore or attribute lines", report.missingLines.map((m) => `${m.path}: ${m.lines.join(", ")}`)),
    list('Missing "Project facts"', report.missingFacts),
  ].join("");
}

if (isMain(import.meta.url)) {
  try {
    const root = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
    const i = process.argv.indexOf("--stack");
    process.stdout.write(format(checkProject(root, i >= 0 ? process.argv[i + 1] : undefined)));
  } catch (error) {
    process.stderr.write(`kit-check failed: ${error.message}\n`);
    process.exitCode = 1;
  }
}
