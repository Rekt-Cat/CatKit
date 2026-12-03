#!/usr/bin/env node
// Lists the bug-fix branches a new fix could join, using plain Git. Whether a fix has the same root cause is a judgement;
// this gives the facts: which branches are not merged yet, how old they are, their commits, scopes, bug kinds and files.
import { execFileSync } from "node:child_process";
import { factValue, readFacts } from "./lib/facts.mjs";
import { isMain } from "./lib/hook-io.mjs";

export const MAX_AGE_DAYS = 7;
export const MAX_COMMITS = 5;

const git = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

function succeeds(cwd, ...args) {
  try {
    git(cwd, ...args);
    return true;
  } catch {
    return false;
  }
}

/** Unmerged fix/* branches (local and on the remote), each with what is needed to decide whether to join it. */
export function listFixBranches(cwd, { now = new Date() } = {}) {
  const root = git(cwd, "rev-parse", "--show-toplevel");
  const main = factValue(readFacts(root)["default-branch"]) || "main";
  const base = succeeds(root, "rev-parse", "--verify", "-q", `origin/${main}`) ? `origin/${main}` : main;
  const refs = git(root, "for-each-ref", "--format=%(refname)|%(upstream:track)", "refs/heads/fix/", "refs/remotes/origin/fix/");
  const branches = new Map();
  for (const line of refs.split("\n").filter(Boolean)) {
    const [ref, track] = line.split("|");
    const local = ref.startsWith("refs/heads/");
    const name = ref.replace(/^refs\/(heads|remotes\/origin)\//, "");
    if (track.includes("gone")) continue; // merged and deleted on the remote
    if (branches.has(name) && !local) continue;
    if (succeeds(root, "merge-base", "--is-ancestor", ref, base)) continue; // already merged
    const log = git(root, "log", "--format=%cI%x00%B%x01", `${base}..${ref}`).split("\x01").map((c) => c.trim()).filter(Boolean);
    const dates = log.map((c) => new Date(c.split("\x00")[0]));
    const messages = log.map((c) => c.split("\x00")[1] ?? "");
    const ageDays = Math.floor((now - Math.min(...dates)) / 86_400_000);
    const unique = (values) => [...new Set(values.filter(Boolean))];
    branches.set(name, {
      name,
      where: local ? "local" : "remote only",
      commits: log.length,
      ageDays,
      withinLimits: ageDays <= MAX_AGE_DAYS && log.length <= MAX_COMMITS,
      scopes: unique(messages.map((m) => /^[a-z]+\(([a-z0-9-]+)\)/.exec(m)?.[1])),
      bugKinds: unique(messages.map((m) => /^Bug-kind:\s*(\S+)/m.exec(m)?.[1])),
      titles: messages.map((m) => m.split("\n")[0]),
      files: git(root, "diff", "--name-only", `${base}...${ref}`).split("\n").filter(Boolean),
    });
  }
  return { base, branches: [...branches.values()] };
}

if (isMain(import.meta.url)) {
  try {
    process.stdout.write(`${JSON.stringify(listFixBranches(process.cwd()), null, 2)}\n`);
  } catch (error) {
    process.stderr.write(`pick-fix-branch failed: ${error.message}\n`);
    process.exitCode = 1;
  }
}
