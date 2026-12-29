#!/usr/bin/env node
// Checks a handoff note before it is trusted or committed: it has the header the start-up hook reads, the next step comes
// first, every section is there, it is short, and it holds nothing that must not be written down.
//
//   node check-handoff.mjs [docs/dev/HANDOFF.md]
import { readFileSync } from "node:fs";
import { findKeyShape } from "./guard-secrets.mjs";
import { isMain } from "./lib/hook-io.mjs";

export const MAX_LINES = 45;
export const SECTIONS = ["Next step", "State", "Decisions", "Gotchas", "Check commands", "Open questions", "Read first"];
const MACHINE_PATH = /(\/Users\/|\/home\/|[A-Z]:\\Users\\)(?!(you|user|name|runner)[\\/])[A-Za-z][A-Za-z0-9._-]+/;

/** Problems with a handoff note (an empty list means it is fine). `tracked` notes are held to the public-repository rules. */
export function checkHandoff(text, { tracked = true } = {}) {
  const note = text.replace(/\r\n/g, "\n").trimEnd();
  const lines = note.split("\n");
  const problems = [];
  const field = (name) => new RegExp(`^- ${name}:[ \\t]*(\\S.*)$`, "m").exec(note)?.[1];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(field("date") ?? "")) problems.push('The header needs "- date: YYYY-MM-DD".');
  if (!field("branch")) problems.push('The header needs "- branch: <name>".');
  if (!/^[0-9a-f]{7,40}\b/.test(field("commit") ?? "")) problems.push('The header needs "- commit: <hash>".');
  const headings = lines.filter((l) => l.startsWith("## ")).map((l) => l.slice(3).trim());
  for (const section of SECTIONS) if (!headings.includes(section)) problems.push(`The section "## ${section}" is missing.`);
  if (headings.length > 0 && headings[0] !== "Next step") problems.push('"## Next step" must be the first section, so it survives if the note is cut.');
  const next = /^## Next step\n([\s\S]*?)(?=^## |$(?![\s\S]))/m.exec(note)?.[1].trim();
  const action = next?.split("\n").find((line) => line.trim())?.trim(); // the first line; a "Start it with:" line may follow
  if (headings.includes("Next step") && (!action || /^<.*>$/.test(action))) problems.push('"## Next step" is empty: write one concrete action.');
  if (lines.length > MAX_LINES) problems.push(`The note is ${lines.length} lines; keep it within ${MAX_LINES}. Point to files instead of copying them.`);
  const key = findKeyShape(note);
  if (key) problems.push(`The note contains what looks like ${key}.`);
  if (tracked && MACHINE_PATH.test(note)) problems.push("A tracked note must not contain a machine path with a user name.");
  return problems;
}

if (isMain(import.meta.url)) {
  const path = process.argv[2] ?? "docs/dev/HANDOFF.md";
  try {
    const problems = checkHandoff(readFileSync(path, "utf8"), { tracked: !path.endsWith(".local.md") });
    for (const problem of problems) process.stdout.write(`  - ${problem}\n`);
    process.stdout.write(problems.length === 0 ? "handoff note: fine.\n" : `handoff note: ${problems.length} problem(s).\n`);
    process.exitCode = problems.length === 0 ? 0 : 1;
  } catch (error) {
    process.stderr.write(`check-handoff failed: ${error.message}\n`);
    process.exitCode = 2;
  }
}
