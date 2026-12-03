#!/usr/bin/env node
// PreToolUse guard for shell commands: refuses what can destroy work, publish, deploy or rewrite history. Things that are
// only risky are left to the permission rules, which ask you. Branch and commit-on-main rules apply only in projects that
// opted in with a "Project facts" section (default-branch) in CLAUDE.md.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { isMain, runGuard } from "./lib/hook-io.mjs";
import { commandText, parseCommands } from "./lib/shell.mjs";

// Kept equal to scripts/git-rules.mjs by a test
export const BRANCH_PATTERN = /^(?:feat|fix|docs|refactor|chore)\/(?:[0-9]+-)?[a-z0-9]+(?:-[a-z0-9]+)*$/;

function git(cwd, ...args) {
  try {
    return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return null; // not a repository, or the question has no answer (for example a branch with no commit yet)
  }
}

/** The project's Git facts, or null when the project did not opt in. */
export function projectFacts(cwd) {
  const root = git(cwd, "rev-parse", "--show-toplevel");
  if (!root) return null;
  let text;
  try {
    text = readFileSync(join(root, "CLAUDE.md"), "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
  const defaultBranch = /^## Project facts[\s\S]*?^[-*]?\s*default-branch:\s*([A-Za-z0-9._/-]+)/m.exec(text)?.[1];
  return defaultBranch ? { defaultBranch } : null;
}

/** Splits `git [global options] <subcommand> <rest>`. */
function gitCall(args, cwd) {
  let dir = cwd;
  let i = 0;
  for (; i < args.length && args[i].startsWith("-"); i += 1) {
    if (args[i] === "-C") dir = resolve(dir, args[(i += 1)] ?? ".");
    else if (args[i] === "-c") i += 1;
  }
  return { dir, sub: args[i] ?? "", rest: args.slice(i + 1) };
}

const hasShortFlag = (args, letter) => args.some((a) => /^-[A-Za-z]+$/.test(a) && a.includes(letter));

/** The name of a branch this git call would create, or null. */
function createdBranch(sub, rest) {
  const after = (flags) => {
    const i = rest.findIndex((a) => flags.includes(a));
    return i >= 0 ? (rest[i + 1] ?? null) : null;
  };
  if (sub === "switch") return after(["-c", "-C", "--create", "--force-create"]);
  if (sub === "checkout") return after(["-b", "-B"]);
  if (sub === "branch" && rest.length > 0 && rest.every((a) => !a.startsWith("-"))) return rest[0];
  return null;
}

function checkGit(args, context) {
  const { dir, sub, rest } = gitCall(args, context.cwd);
  if (sub === "push") return "Claude does not push. You push from GitHub Desktop or your terminal.";
  if (sub === "reset" && rest.includes("--hard")) return "git reset --hard throws away uncommitted work.";
  if (sub === "clean" && (hasShortFlag(rest, "f") || rest.includes("--force"))) return "git clean -f deletes untracked files for good.";
  if (sub === "branch" && (hasShortFlag(rest, "D") || (rest.includes("--delete") && rest.includes("--force")))) return "this force-deletes a branch.";
  if (sub === "rebase" && !rest.includes("--abort")) return "rebasing rewrites history. Merge main into the branch instead.";
  if (sub === "stash" && (rest[0] === "drop" || rest[0] === "clear")) return "this deletes stashed work for good.";
  if (sub === "filter-repo" || sub === "filter-branch") return "this rewrites the whole history.";

  const facts = projectFacts(dir);
  const created = createdBranch(sub, rest);
  if (created) {
    if (facts && created !== facts.defaultBranch && !BRANCH_PATTERN.test(created)) {
      return `branch "${created}" does not follow <type>/<short-name> (feat, fix, docs, refactor or chore; lowercase words and hyphens).`;
    }
    if (sub !== "branch") context.branch = created; // later commands on the same line run on it
  } else if (rest.length === 1 && !rest[0].startsWith("-")) {
    // `git checkout` also restores files, so it only changes the branch when the word names one
    if (sub === "switch" || (sub === "checkout" && git(dir, "rev-parse", "--verify", "-q", `refs/heads/${rest[0]}`) !== null)) context.branch = rest[0];
  }

  if (sub === "commit") {
    if (rest.includes("--no-verify") || hasShortFlag(rest.filter((a) => /^-[A-Za-z]*n[A-Za-z]*$/.test(a)), "n")) return "committing with --no-verify skips the secret scan and the message check.";
    if (/co-authored-by:|generated with \[?claude/i.test(context.command)) return 'commit messages in this kit carry no "Co-Authored-By" or "Generated with" lines.';
    if (facts) {
      const hasCommit = git(dir, "rev-parse", "--verify", "-q", "HEAD") !== null;
      const branch = context.branch ?? git(dir, "symbolic-ref", "--short", "-q", "HEAD");
      if (hasCommit && branch === facts.defaultBranch) return `do not commit on ${facts.defaultBranch}. Create a branch first (git switch -c feat/short-name).`;
    }
  }
  return null;
}

const DANGEROUS_TARGETS = /^(\/|\/\*|~|~\/\*?|\$HOME\/?\*?|\$\{HOME\}\/?\*?|\.\.?\/?|\*)$/;

function checkProgram({ name, args }) {
  const recursive = hasShortFlag(args, "r") || hasShortFlag(args, "R") || args.includes("--recursive");
  const forced = hasShortFlag(args, "f") || args.includes("--force");
  if (name === "rm" && recursive && forced && args.some((a) => DANGEROUS_TARGETS.test(a))) return "this would delete the project, your home folder or the whole disk.";
  if (["npm", "pnpm", "yarn"].includes(name) && args[0] === "publish") return "publishing a package is yours to do, not Claude's.";
  const inRunner = ["npm", "pnpm", "yarn"].includes(name);
  const prisma = name === "prisma" ? args : inRunner && args.includes("prisma") ? args.slice(args.indexOf("prisma") + 1) : null;
  if (prisma && prisma[0] === "migrate" && ["deploy", "reset"].includes(prisma[1])) return "database migrations on a real database are yours to run (and reset deletes data).";
  if (inRunner && args.includes("migrate:remote")) return "migrating a remote database is yours to run.";
  if (name === "vercel" && !["--version", "-v", "help", "--help"].includes(args[0])) return "deploying is yours to do (no deploys from Claude).";
  if (["render", "neonctl", "b2"].includes(name)) return `"${name}" changes a hosting service, which is yours to do.`;
  if (name === "gh") {
    const call = `${args[0]} ${args[1]}`;
    if (["workflow run", "release create", "pr merge", "variable set", "repo delete"].includes(call) || args[0] === "secret") return `"gh ${call}" changes things on GitHub, which is yours to do.`;
  }
  if (["psql", "mysql", "mariadb", "sqlite3"].includes(name) && args.some((a) => /\bdrop\s+database\b/i.test(a))) return "this drops a database.";
  return null;
}

/** The reason to refuse this command, or null. */
export function decide({ tool_name: tool, tool_input: input = {}, cwd = process.cwd() }) {
  const command = commandText(tool, input.command);
  const context = { cwd, command, branch: null };
  const parts = parseCommands(command);
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i];
    if (part.wrappers.includes("sudo") || part.name === "sudo") return "Claude does not use sudo. Run it yourself if it is really needed.";
    if (["curl", "wget"].includes(part.name) && part.operator === "|" && ["sh", "bash", "zsh", "python", "python3", "node"].includes(parts[i + 1]?.name)) {
      return "piping a download straight into a shell runs unread code. Download it, read it, then run it.";
    }
    const reason = part.name === "git" ? checkGit(part.args, context) : checkProgram(part);
    if (reason) return reason;
  }
  return null;
}

if (isMain(import.meta.url)) await runGuard(decide);
