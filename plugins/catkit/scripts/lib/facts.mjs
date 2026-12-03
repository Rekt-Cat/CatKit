// The "Project facts" section of a project's CLAUDE.md, and what counts as a test file. Shared by the hooks and scripts.
import { readFileSync } from "node:fs";
import { join } from "node:path";

const TEST_PATTERNS = [
  /(^|\/)(tests?|__tests__|e2e|spec|androidTest|Tests)\//,
  /\.(test|spec)\.[A-Za-z]+$/,
  /(^|\/)test_[^/]+\.py$/,
  /_test\.(py|go)$/,
  /Tests?\.(kt|java|cs)$/,
  /(^|\/)conftest\.py$/,
];

/** The `key: value` lines of the "Project facts" section; an empty object when there is no file or no section. */
export function readFacts(root) {
  let text;
  try {
    text = readFileSync(join(root, "CLAUDE.md"), "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return {};
    throw error;
  }
  const section = /^## Project facts[^\n]*\n([\s\S]*?)(?=^## |$(?![\s\S]))/m.exec(text.replace(/\r\n/g, "\n"))?.[1] ?? "";
  return Object.fromEntries([...section.matchAll(/^[-*]?[ \t]*([a-z0-9-]+):[ \t]*(.+)$/gm)].map((m) => [m[1], m[2].trim()]));
}

/** A comma-separated fact as a list. */
export const factList = (value) => (value ?? "").split(",").map((v) => v.trim().replace(/`/g, "")).filter(Boolean);

/** A single-value fact such as a command, without surrounding backticks. */
export const factValue = (value) => (value ?? "").trim().replace(/^`|`$/g, "");

/** True when the path matches an entry: `folder/`, `*.pattern`, or an exact file or folder. */
export function matchesEntry(path, entry) {
  if (entry.includes("*")) {
    const pattern = new RegExp(`^${entry.split("*").map((s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*")}$`);
    return pattern.test(entry.includes("/") ? path : path.split("/").pop());
  }
  const folder = entry.replace(/\/$/, "");
  return path === folder || path.startsWith(`${folder}/`);
}

export function isTestPath(path, facts = {}) {
  return TEST_PATTERNS.some((p) => p.test(path)) || factList(facts["test-paths"]).some((e) => matchesEntry(path, e));
}
