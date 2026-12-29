// Every setting of the kit, in one list: /catkit:settings shows and changes exactly these. A new configurable thing belongs
// here. `where`: "fact" is a line in "Project facts" of CLAUDE.md (committed, the whole team gets it), "clone" is local Git
// config (this computer only, never committed), "env" is an environment variable (shown only).
import { DEFAULT_LIMIT_KB } from "../guard-large-read.mjs";
import { WARN_AT_TOKENS } from "../context-health.mjs";
import { MIN_CHANGED_COVERAGE } from "./structure/coverage.mjs";
import { MAX_FILE_LINES } from "./structure/size.mjs";

export const GROUPS = ["Session notes", "Helper models", "Checks and project", "Limits and warnings"];
export const MODELS = ["opus", "sonnet", "haiku", "fable"];
export const HELPERS = ["architect", "auditor", "debugger", "docs-keeper", "refactorer", "reviewer", "tester"];
export const SESSION_CHOICES = ["local", "tracked"];

const fact = (group, key, about, usual = "not set", extra = {}) => ({ group, key, about, usual, where: "fact", ...extra });
const env = (key, about, usual) => ({ group: "Limits and warnings", key, about, usual: String(usual), where: "env" });
const project = (key, about, usual) => fact("Checks and project", key, about, usual);
const limit = (key, about, usual, extra) => fact("Limits and warnings", key, about, usual, extra);

export const SETTINGS = [
  { group: "Session notes", key: "session-notes", about: "handoff, deltas and session list: kept on this computer (local) or committed (tracked)", usual: "local (you are asked first)", where: "clone", options: SESSION_CHOICES },
  fact("Session notes", "suggest-pipeline", "at session start, remind that code changes can go through /catkit:do feature (on or off)", "on", { options: ["on", "off"] }),
  ...HELPERS.map((name) => fact("Helper models", `model-${name}`, `model of the ${name}`, "the kit's choice", { options: MODELS })),
  project("types", "type-check command"),
  project("lint", "lint command"),
  project("test", "test command"),
  project("default-branch", "branch that pull requests go into", "main"),
  project("commit-scopes", "areas allowed in commit titles"),
  project("plans-folder", "where plans are written"),
  project("docs-paths", "folders the documents helper may change", "docs/"),
  project("docs-map", "documents that must change with code (path => document; …)"),
  project("test-paths", "extra places that count as tests"),
  limit("risk-paths", "folders that always count as risky"),
  limit("max-file-lines", "longest allowed source file", String(MAX_FILE_LINES), { number: { min: 1 } }),
  limit("changed-coverage-min", "percent of changed lines tests must cover", String(MIN_CHANGED_COVERAGE), { number: { min: 0, max: 100 } }),
  limit("coverage-report", "coverage files the gate reads"),
  limit("structure-ignore", "folders the structure checks skip"),
  limit("layers", "which folders may not import which"),
  limit("import-aliases", "import shortcuts, such as @/ => src/"),
  env("CATKIT_CONTEXT_WARN_TOKENS", "chat size at which you are warned", WARN_AT_TOKENS),
  env("CATKIT_LARGE_READ_KB", "file size at which a whole read is stopped", DEFAULT_LIMIT_KB),
];
