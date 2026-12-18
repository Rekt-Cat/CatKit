#!/usr/bin/env node
// Shows and changes the kit's settings for this project. Without --apply a change is only shown.
//
//   node settings.mjs                              every setting with its value
//   node settings.mjs get <key>                    one value ("not set" when the project has none)
//   node settings.mjs set <key> <value> [--apply]  value "default" removes the project's choice
//   node settings.mjs menu [<group> <page>]        the popup as JSON for the question dialogue (no argument: the groups)
//   node settings.mjs menu all                     every popup (the groups and each page of each group) as one JSON value
//   node settings.mjs answer <key> <answer>        saves what the owner answered in the popup (choosing counts as the yes)
//   node settings.mjs answers                      saves many answers at once: a JSON list of {key, answer} read from standard input
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { factValue, readFacts, setFact } from "./lib/facts.mjs";
import { isMain } from "./lib/hook-io.mjs";
import { GROUPS, SETTINGS } from "./lib/settings-catalog.mjs";
import { allPopups, groupPopup, interpret, rootPopup } from "./lib/settings-menu.mjs";

export const NOTE_FILES = ["docs/dev/HANDOFF.md", "docs/dev/DELTAS.md", "docs/dev/SESSIONS.md"];
const MARKER = "# CatKit session notes (kept local)";
const NOTES_KEY = "catkit.session-notes";

const git = (root, ...args) => {
  try {
    return execFileSync("git", ["-C", root, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return null;
  }
};

/** The value the project has chosen, or "" when it has none. */
export function current(root, setting, environment = process.env) {
  if (setting.where === "clone") return git(root, "config", "--local", "--get", NOTES_KEY) ?? "";
  if (setting.where === "env") return environment[setting.key] ?? "";
  return factValue(readFacts(root)[setting.key]);
}

const shown = (s) => (s.usual === "not set" || s.where === "clone" ? s.usual : `${s.usual} (default)`);

function table(root) {
  return GROUPS.flatMap((group) => [
    group,
    ...SETTINGS.filter((s) => s.group === group).map((s) => {
      const value = current(root, s);
      const choices = s.options ? `  [${s.options.join(", ")}]` : "";
      return `  ${s.key.padEnd(28)} ${value || shown(s)}  : ${s.about}${choices}`;
    }),
  ]).join("\n");
}

/** Why a value cannot be saved, or null. */
export function refusal(setting, value) {
  if (setting.where === "env") return `${setting.key} is an environment variable: set it under "env" in your Claude Code settings.json.`;
  if (value === "default") return null;
  if (!value.trim() || /[\r\n]/.test(value)) return "The value must be one line and not empty.";
  if (setting.options && !setting.options.includes(value)) return `Choose one of: ${setting.options.join(", ")}, default.`;
  const n = Number(value);
  if (setting.number && !(Number.isInteger(n) && n >= setting.number.min && n <= (setting.number.max ?? Infinity)))
    return `${setting.key} needs a whole number from ${setting.number.min}${setting.number.max ? ` to ${setting.number.max}` : ""}.`;
  return null;
}

/** The exclude file's text with the session note lines added (local) or taken out (tracked or default). */
export function excludeText(text, local) {
  const ours = new Set([MARKER, ...NOTE_FILES.map((f) => `/${f}`)]);
  const lines = text.split(/\r?\n/).filter((line) => !ours.has(line));
  while (lines.at(-1) === "") lines.pop();
  if (local) lines.push(...ours);
  return lines.length ? `${lines.join("\n")}\n` : "";
}

function saveNotes(root, value, apply, write) {
  // In a worktree the exclude file lives in the shared Git folder, so ask Git where it is
  const path = resolve(root, git(root, "rev-parse", "--git-path", "info/exclude") ?? "");
  if (git(root, "rev-parse", "--git-dir") === null) throw new Error("Session notes need a Git repository.");
  const before = existsSync(path) ? readFileSync(path, "utf8") : "";
  if (apply) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, excludeText(before, value === "local"));
    if (value === "default") git(root, "config", "--local", "--unset", NOTES_KEY);
    else git(root, "config", "--local", NOTES_KEY, value);
  }
  const tracked = (git(root, "ls-files", "--", ...NOTE_FILES) ?? "").split("\n").filter(Boolean);
  if (value === "local" && tracked.length)
    write(`Already committed, so Git still tracks them: ${tracked.join(", ")}.\nTo stop (the files stay on disk; needs a commit; history keeps old copies): git rm --cached ${tracked.join(" ")}\n`);
}

function saveFact(root, key, value, apply, write) {
  const path = join(root, "CLAUDE.md");
  if (!existsSync(path)) throw new Error("There is no CLAUDE.md here. Run /catkit:setup-project first.");
  const before = readFileSync(path, "utf8");
  const after = setFact(before, key, value === "default" ? null : value);
  if (before === after) write("Nothing to change.\n");
  else if (apply) writeFileSync(path, after);
}

function answer(root, key, text, write) {
  const setting = SETTINGS.find((s) => s.key === key && s.where !== "env");
  if (!setting || text === undefined) {
    write("Use: settings.mjs answer <key> <answer>.\n");
    return 2;
  }
  const value = interpret(setting, text);
  if (value === null) {
    write(`${key}: unchanged.\n`);
    return 0;
  }
  const why = refusal(setting, value);
  if (why) {
    write(`${key}: ${why}\n`);
    return 2;
  }
  if (setting.where === "clone") saveNotes(root, value, true, write);
  else saveFact(root, key, value, true, write);
  write(`${key}: ${value} (saved).\n`);
  return 0;
}

/** Saves a JSON list of {key, answer}; one setting that fails does not stop the others. Returns 2 when any failed. */
export function answers(root, text, write) {
  let list;
  try {
    list = JSON.parse(text);
  } catch {
    write("Give a JSON list of {\"key\": ..., \"answer\": ...} on standard input.\n");
    return 2;
  }
  if (!Array.isArray(list) || list.some((x) => typeof x?.key !== "string" || typeof x?.answer !== "string")) {
    write("Each entry needs a text \"key\" and a text \"answer\".\n");
    return 2;
  }
  return list.reduce((code, x) => Math.max(code, answer(root, x.key, x.answer, write)), 0);
}

export function main(argv, cwd = process.cwd(), write = (t) => process.stdout.write(t), readInput = () => readFileSync(0, "utf8")) {
  const root = git(cwd, "rev-parse", "--show-toplevel") ?? cwd;
  const apply = argv.includes("--apply");
  const [command, key, value] = argv.filter((a) => a !== "--apply");
  if (!command) {
    write(`${table(root)}\n`);
    return 0;
  }
  if (command === "menu" && key === "all") {
    write(`${JSON.stringify(allPopups((s) => current(root, s)))}\n`);
    return 0;
  }
  if (command === "answers") return answers(root, readInput(), write);
  if (command === "menu") {
    const popup = key === undefined ? rootPopup((s) => current(root, s)) : groupPopup(key, Number(value ?? 1), (s) => current(root, s));
    if (!popup) {
      write(`No such group or page. Groups: ${GROUPS.join(", ")}.\n`);
      return 2;
    }
    write(`${JSON.stringify(popup)}\n`);
    return 0;
  }
  if (command === "answer") return answer(root, key, value, write);
  const setting = SETTINGS.find((s) => s.key === key);
  if (!setting || !["get", "set"].includes(command) || (command === "set" && value === undefined)) {
    write("Use: settings.mjs [get <key> | set <key> <value|default> [--apply]]. Run without arguments for the keys.\n");
    return 2;
  }
  if (command === "get") {
    write(`${current(root, setting) || "not set"}\n`);
    return 0;
  }
  const why = refusal(setting, value);
  if (why) {
    write(`${why}\n`);
    return 2;
  }
  if (setting.where === "clone") saveNotes(root, value, apply, write);
  else saveFact(root, key, value, apply, write);
  write(apply ? `${key}: ${value} (saved).\n` : `${key}: ${value}. Nothing was written. Run again with --apply.\n`);
  return 0;
}

if (isMain(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`settings failed: ${error.message}\n`);
    process.exitCode = 1;
  }
}
