#!/usr/bin/env node
// SessionStart: a few lines Claude should know before the first prompt: missing safety setup, and the handoff note of the
// last session with a STALE warning when the code has moved on. Prints nothing when there is nothing to say.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { factValue, readFacts } from "./lib/facts.mjs";
import { isMain, readInput } from "./lib/hook-io.mjs";

export const STALE_AFTER_DAYS = 3;
// Claude Code caps hook output at 10 000 characters
export const NOTE_MAX = 8000;

function run(cwd, program, ...args) {
  try {
    return execFileSync(program, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return null;
  }
}

/** Problems with the project's safety setup. */
export function setupWarnings(root, tool = (program, ...args) => run(root, program, ...args)) {
  const warnings = [];
  const tracked = tool("git", "ls-files", "--", ".env", "*/.env", ".env.local", "*/.env.local");
  if (tracked) warnings.push(`Secret files are tracked by Git: ${tracked.split("\n").join(", ")}. Tell the owner; follow the leaked-secret steps.`);
  const hasHooks = existsSync(join(root, ".githooks"));
  if (hasHooks && tool("git", "config", "core.hooksPath") !== ".githooks") warnings.push("Git hooks are not switched on in this clone (run the setup-hooks script).");
  if ((hasHooks || existsSync(join(root, ".gitleaks.toml"))) && tool("gitleaks", "version") === null) {
    warnings.push("gitleaks (the secret scanner) is not installed, so commits cannot be scanned.");
  }
  return warnings;
}

/** Why the handoff note may be out of date (an empty list means it looks current). */
export function staleReasons(note, { branch, newCommits, now = new Date() }) {
  const field = (name) => new RegExp(`^[-*>\\s]*${name}:\\s*\`?([^\\s\`]+)`, "im").exec(note)?.[1];
  const reasons = [];
  const noted = field("branch");
  if (noted && branch && noted !== branch) reasons.push(`written on branch ${noted}, you are on ${branch}`);
  if (newCommits > 0) reasons.push(`${newCommits} commit(s) since it was written`);
  const date = new Date(field("date") ?? "");
  if (Number.isNaN(date.getTime())) reasons.push("it has no readable date");
  else if (now - date > STALE_AFTER_DAYS * 86_400_000) reasons.push(`older than ${STALE_AFTER_DAYS} days`);
  return reasons;
}

export function handoffSection(root, now = new Date()) {
  const path = join(root, "docs", "dev", "HANDOFF.md");
  if (!existsSync(path)) return null;
  const note = readFileSync(path, "utf8");
  const commit = /^[-*>\s]*commit:\s*`?([0-9a-f]{7,40})/im.exec(note)?.[1];
  const count = commit ? run(root, "git", "rev-list", "--count", `${commit}..HEAD`) : null;
  const reasons = staleReasons(note, { branch: run(root, "git", "branch", "--show-current"), newCommits: Number(count ?? 0), now });
  const flag = reasons.length > 0 ? `STALE: ${reasons.join("; ")}.` : "Looks current.";
  const body = note.length > NOTE_MAX ? `${note.slice(0, NOTE_MAX)}\n[cut: read docs/dev/HANDOFF.md for the rest]` : note;
  return `Handoff note from the last session (docs/dev/HANDOFF.md). ${flag}\nTreat it as a claim: check git status and run the project's checks before acting on it.\n\n${body}`;
}

/** Rows of docs/dev/DELTAS.md (and DELTAS.local.md) that are not applied yet. */
export function openDeltas(root) {
  const count = { open: 0, immediate: 0 };
  for (const name of ["DELTAS.md", "DELTAS.local.md"]) {
    const path = join(root, "docs", "dev", name);
    if (!existsSync(path)) continue;
    for (const line of readFileSync(path, "utf8").split("\n")) {
      const cells = line.split("|").slice(1, -1).map((c) => c.trim().toLowerCase());
      if (cells.length < 7 || cells[6] !== "no") continue;
      count.open += 1;
      if (cells[4] === "immediate") count.immediate += 1;
    }
  }
  return count;
}

export const FRESHNESS_EVERY_DAYS = 7;

/** A reminder once the weekly check is overdue and the project moved on. Silent until the check has been run once. */
export function freshnessNudge(root, now = new Date()) {
  const path = join(root, ".catkit", "last-freshness");
  if (!existsSync(path)) return null;
  const last = new Date(readFileSync(path, "utf8").trim());
  const days = Math.floor((now - last) / 86_400_000);
  if (Number.isNaN(days) || days <= FRESHNESS_EVERY_DAYS) return null;
  const commits = run(root, "git", "rev-list", "--count", `--since=${last.toISOString()}`, "HEAD");
  return Number(commits) > 0 ? `Freshness check overdue: ${days} days. Run /catkit:kit-check freshness.` : null;
}

/** One line about the pipeline, only when a handoff note is being read and the project has not turned it off (suggest-pipeline: off). */
export function pipelineHint(root, hasHandoff) {
  if (!hasHandoff || factValue(readFacts(root)["suggest-pipeline"]).toLowerCase() === "off") return null;
  return "CatKit pipeline: the owner starts it by typing /catkit:do feature <task> (or fix, refactor, or /catkit:do ui for a design only). If a code task arrives as plain text, say once that the command exists, then do what was asked. Never start the pipeline unasked.";
}

export function report(cwd, now = new Date()) {
  const root = run(cwd, "git", "rev-parse", "--show-toplevel");
  if (!root) return "";
  const parts = [];
  const warnings = setupWarnings(root);
  if (warnings.length > 0) parts.push(`CatKit setup warnings:\n${warnings.map((w) => `- ${w}`).join("\n")}`);
  const handoff = handoffSection(root, now);
  if (handoff) parts.push(handoff);
  const hint = pipelineHint(root, Boolean(handoff));
  if (hint) parts.push(hint);
  const deltas = openDeltas(root);
  if (deltas.open > 0) parts.push(`Open deltas in docs/dev/DELTAS*.md: ${deltas.open} (${deltas.immediate} immediate). Read them before relying on the documents.`);
  const nudge = freshnessNudge(root, now);
  if (nudge) parts.push(nudge);
  return parts.join("\n\n");
}

if (isMain(import.meta.url)) {
  try {
    const input = await readInput();
    const text = report(input.cwd ?? process.cwd());
    if (text) process.stdout.write(`${text}\n`);
  } catch (error) {
    process.stderr.write(`CatKit session-info failed: ${error.message}\n`);
    process.exitCode = 1;
  }
}
