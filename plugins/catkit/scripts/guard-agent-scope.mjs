#!/usr/bin/env node
// PreToolUse guard for file edits made by CatKit's helpers: each one may only write where its job is (the tester writes
// tests, the docs keeper writes documents, the reviewer writes nothing). Claude Code names a plugin's helper
// "catkit:<name>" in agent_type. The main chat and other people's agents are not affected. A shell command can still
// write, so the helpers' instructions say the same thing.
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { isAbsolute, relative, resolve } from "node:path";
import { factList, isTestPath, matchesEntry, readFacts } from "./lib/facts.mjs";
import { isMain, runGuard } from "./lib/hook-io.mjs";

const PREFIX = "catkit:";

export { readFacts, isTestPath };

export function isDocumentPath(path, facts = {}) {
  if (path.startsWith(".claude/")) return false;
  const folders = [...factList(facts["docs-paths"] ?? "docs/"), ...factList(facts["plans-folder"])];
  return path.endsWith(".md") || folders.some((e) => matchesEntry(path, e));
}

const RULES = {
  reviewer: { allows: () => false, why: "the reviewer only reports; it does not change files" },
  auditor: { allows: () => false, why: "the auditor only reports; it does not change files" },
  architect: { allows: isDocumentPath, why: "the architect writes plans and documents, not code" },
  "docs-keeper": { allows: isDocumentPath, why: "the docs keeper writes documents only" },
  tester: { allows: isTestPath, why: "the tester writes tests only; report a bug in the code instead of changing it" },
  refactorer: { allows: (path, facts) => !isTestPath(path, facts), why: "the refactorer must not change tests: unchanged tests are the proof that behaviour is unchanged" },
};

function projectRoot(cwd) {
  try {
    return execFileSync("git", ["rev-parse", "--show-toplevel"], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return cwd; // not a repository
  }
}

const inside = (parent, path) => {
  const rest = relative(parent, path);
  return rest !== "" && !rest.startsWith("..") && !isAbsolute(rest);
};

/** The reason to refuse this edit, or null. */
export function decide({ agent_type: agent, tool_input: input = {}, cwd = process.cwd() }) {
  if (!agent?.startsWith(PREFIX)) return null;
  const role = agent.slice(PREFIX.length);
  const rule = RULES[role];
  if (!rule) return null; // the debugger fixes code, so it has no limit
  const file = input.file_path ?? input.notebook_path;
  if (!file) return null;
  const root = projectRoot(cwd);
  const full = resolve(cwd, file);
  // Git reports the real location of the project, which can differ from the given one through links
  const relativeTo = [root, cwd].find((base) => inside(base, full));
  if (!relativeTo) {
    if (inside(tmpdir(), full)) return null;
    return `${rule.why}. "${file}" is outside the project.`;
  }
  const path = relative(relativeTo, full).split("\\").join("/");
  return rule.allows(path, readFacts(root)) ? null : `${rule.why} ("${path}").`;
}

if (isMain(import.meta.url)) await runGuard(decide);
