#!/usr/bin/env node
// The facts /catkit:commit and /catkit:pr work from: what is uncommitted, what this branch adds to the default branch and
// what has not been pushed. It only reads; what belongs together and what to write about it is a judgement.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { isSecretPath } from "./guard-secrets.mjs";
import { factValue, readFacts } from "./lib/facts.mjs";
import { isMain } from "./lib/hook-io.mjs";

const LOCAL_ONLY = /(^|\/)\.catkit\/|\.local\.md$/;

function git(cwd, ...args) {
  try {
    // trailing newlines only: a leading space is part of `status` output
    return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 16 * 1024 * 1024 }).replace(/\n+$/, "");
  } catch {
    return null; // not a repository, or the question has no answer (no upstream, no such ref)
  }
}

/** Every uncommitted file. With -z, a rename or copy is followed by the name it came from. */
function uncommitted(root) {
  const parts = (git(root, "status", "--porcelain", "-z", "--untracked-files=all") ?? "").split("\0").filter(Boolean);
  const files = [];
  for (let i = 0; i < parts.length; i += 1) {
    const [index, tree] = parts[i];
    const path = parts[i].slice(3);
    const untracked = index === "?";
    const from = "RC".includes(index) || "RC".includes(tree) ? parts[(i += 1)] : null;
    files.push({ path, from, staged: !untracked && index !== " ", unstaged: !untracked && tree !== " ", untracked, neverCommit: LOCAL_ONLY.test(path) || isSecretPath(path) });
  }
  return files;
}

function commits(root, ...range) {
  const log = git(root, "log", "--no-merges", "--format=%h%x00%s%x00%b%x01", ...range) ?? "";
  return log
    .split("\x01")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const [sha, title, body = ""] = entry.split("\0");
      return { sha, title, body: body.trim() };
    });
}

export function branchState(cwd) {
  const root = git(cwd, "rev-parse", "--show-toplevel");
  if (!root) throw new Error("this folder is not a Git repository");
  const defaultBranch = factValue(readFacts(root)["default-branch"]) || "main";
  const branch = git(root, "branch", "--show-current") ?? "";
  const base = [`origin/${defaultBranch}`, defaultBranch].find((ref) => git(root, "rev-parse", "--verify", "-q", `${ref}^{commit}`) !== null) ?? null;
  const upstream = git(root, "rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{upstream}");
  // A new branch may still follow the default branch; that is not a push of this branch
  const pushedTo = upstream && upstream !== `origin/${defaultBranch}` ? upstream : null;
  const mergeHead = git(root, "rev-parse", "--git-path", "MERGE_HEAD");
  return {
    branch,
    defaultBranch,
    onDefault: branch === defaultBranch,
    merging: mergeHead !== null && existsSync(resolve(root, mergeHead)),
    files: uncommitted(root),
    base,
    commits: base ? commits(root, `${base}..HEAD`) : [],
    changedFiles: base ? (git(root, "diff", "--name-only", `${base}...HEAD`) ?? "").split("\n").filter(Boolean) : [],
    upstream: pushedTo,
    unpushed: pushedTo ? commits(root, "HEAD", `^${pushedTo}`, ...(base ? [`^${base}`] : [])) : null,
  };
}

if (isMain(import.meta.url)) {
  try {
    process.stdout.write(`${JSON.stringify(branchState(process.cwd()), null, 2)}\n`);
  } catch (error) {
    process.stderr.write(`branch-state failed: ${error.message}\n`);
    process.exitCode = 1;
  }
}
