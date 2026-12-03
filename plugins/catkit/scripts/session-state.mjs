#!/usr/bin/env node
// The read-only look at the end of a session: what is uncommitted or unpushed, pipeline runs, files that look left over,
// anything shaped like a real key, the handoff note and open deltas. It changes nothing.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { findKeyShape } from "./guard-secrets.mjs";
import { isMain } from "./lib/hook-io.mjs";
import { collectChanges } from "./quality-gate.mjs";
import { handoffSection, openDeltas } from "./session-info.mjs";

const SHOW = 15;
const LEFTOVER = /(\.(log|tmp|bak|orig|rej|swp)$|(^|\/)(scratch|debug|tmp)[-_.])/i;
const DEBUG_LINE = /^\s*(console\.(log|debug)\(|debugger;?\s*$|print\(f?["']DEBUG)/;

function git(cwd, ...args) {
  try {
    return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).replace(/\n$/, "");
  } catch {
    return null;
  }
}

function runFolders(root) {
  const base = join(root, ".catkit", "runs");
  if (!existsSync(base)) return [];
  return readdirSync(base, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => {
      const gate = join(base, e.name, "gate.md");
      const text = existsSync(gate) ? readFileSync(gate, "utf8") : null;
      return { name: e.name, gate: text === null ? "not run" : /quality-gate: passed/.test(text) ? "passed" : "not passed" };
    });
}

export function sessionState(cwd, now = new Date()) {
  const root = git(cwd, "rev-parse", "--show-toplevel");
  if (!root) throw new Error("this folder is not a Git repository");
  const status = (git(root, "status", "--porcelain", "--untracked-files=all") ?? "").split("\n").filter(Boolean);
  const upstream = git(root, "rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{upstream}");
  const changes = git(root, "rev-parse", "--verify", "-q", "HEAD") ? collectChanges(root, "HEAD") : [];
  const paths = status.map((l) => l.slice(3));
  return {
    date: now.toISOString().slice(0, 10),
    branch: git(root, "branch", "--show-current") || "(no branch)",
    commit: git(root, "rev-parse", "--short", "HEAD") ?? "(no commit yet)",
    uncommitted: paths,
    upstream,
    unpushed: upstream ? Number(git(root, "rev-list", "--count", `${upstream}..HEAD`) ?? 0) : null,
    stashes: (git(root, "stash", "list") ?? "").split("\n").filter(Boolean).length,
    runs: runFolders(root),
    leftovers: paths.filter((p) => LEFTOVER.test(p)),
    debugLines: changes.filter((c) => c.added.some((l) => DEBUG_LINE.test(l))).map((c) => c.path),
    possibleKeys: changes.map((c) => ({ path: c.path, what: findKeyShape(c.added.join("\n")) })).filter((c) => c.what),
    handoff: handoffSection(root, now)?.split("\n")[0] ?? null,
    deltas: openDeltas(root),
  };
}

const some = (items) => (items.length > SHOW ? `${items.slice(0, SHOW).join(", ")} and ${items.length - SHOW} more` : items.join(", "));

export function format(state) {
  const unpushed = state.upstream ? `${state.unpushed} commit(s) not pushed to ${state.upstream}` : "no upstream branch (nothing here is pushed from this branch)";
  const lines = [
    `date: ${state.date}`,
    `branch: ${state.branch}`,
    `commit: ${state.commit}`,
    `uncommitted: ${state.uncommitted.length === 0 ? "nothing" : `${state.uncommitted.length} file(s): ${some(state.uncommitted)}`}`,
    `unpushed: ${unpushed}`,
    `stashes: ${state.stashes}`,
    `pipeline runs: ${state.runs.length === 0 ? "none" : state.runs.map((r) => `${r.name} (gate ${r.gate})`).join(", ")}`,
    `possible leftovers: ${state.leftovers.length === 0 ? "none seen" : some(state.leftovers)}`,
    `debug lines added in: ${state.debugLines.length === 0 ? "none seen" : some(state.debugLines)}`,
    `looks like a real key: ${state.possibleKeys.length === 0 ? "none seen" : state.possibleKeys.map((k) => `${k.path} (${k.what})`).join(", ")}`,
    `handoff note: ${state.handoff ?? "none"}`,
    `open deltas: ${state.deltas.open} (${state.deltas.immediate} immediate)`,
  ];
  return `${lines.join("\n")}\n`;
}

if (isMain(import.meta.url)) {
  try {
    process.stdout.write(format(sessionState(process.cwd())));
  } catch (error) {
    process.stderr.write(`session-state failed: ${error.message}\n`);
    process.exitCode = 1;
  }
}
