#!/usr/bin/env node
// Compares a project with the kit's current templates and reports what differs or is missing. Read-only: it proposes
// nothing on disk. A difference is normal (projects are customised); the list is for deciding what to take over.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildIndex, isCurrent } from "../templates/project/scripts/docs-index.mjs";
import { readFacts } from "./lib/facts.mjs";
import { staleDocuments } from "./lib/freshness.mjs";
import { isMain } from "./lib/hook-io.mjs";
import { handoffSection, openDeltas } from "./session-info.mjs";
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

/** The light check: stale documents, an old docs index or handoff note, open deltas. A script only: no model is used. */
export function checkFreshness(root, now = new Date()) {
  const findings = staleDocuments(root, now).map((d) => `${d.path}: ${d.reasons.join("; ")}`);
  if (existsSync(join(root, "docs", "INDEX.md")) && !isCurrent(root)) findings.push("docs/INDEX.md is out of date (node scripts/docs-index.mjs)");
  const handoff = handoffSection(root, now)?.split("\n")[0];
  if (handoff?.includes("STALE")) findings.push(handoff.replace(/^.*?(STALE)/, "handoff note: $1"));
  const deltas = openDeltas(root);
  if (deltas.open > 0) findings.push(`${deltas.open} open delta(s), ${deltas.immediate} immediate`);
  return findings;
}

/** Remembers when the check ran, only in a folder Git ignores. */
export function recordFreshness(root, now = new Date()) {
  try {
    execFileSync("git", ["check-ignore", "-q", ".catkit/last-freshness"], { cwd: root, stdio: "ignore" });
  } catch {
    return false;
  }
  mkdirSync(join(root, ".catkit"), { recursive: true });
  writeFileSync(join(root, ".catkit", "last-freshness"), `${now.toISOString()}\n`);
  return true;
}

export { buildIndex };

if (isMain(import.meta.url)) {
  try {
    const root = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
    const i = process.argv.indexOf("--stack");
    if (process.argv.includes("--freshness")) {
      const findings = checkFreshness(root);
      process.stdout.write(findings.length === 0 ? "freshness: nothing looks out of date.\n" : `freshness:\n${findings.map((f) => `  - ${f}`).join("\n")}\n`);
      process.stdout.write("A date shows that a document is old, not that it is wrong. Nothing was changed.\n");
      if (!recordFreshness(root)) process.stdout.write("(Not remembered: add .catkit/ to .gitignore to get a reminder next week.)\n");
    } else process.stdout.write(format(checkProject(root, i >= 0 ? process.argv[i + 1] : undefined)));
  } catch (error) {
    process.stderr.write(`kit-check failed: ${error.message}\n`);
    process.exitCode = 1;
  }
}
