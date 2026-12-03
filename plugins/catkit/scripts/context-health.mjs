#!/usr/bin/env node
// Context health: warns you when the chat has grown large, and after a compaction gives Claude fresh facts from Git so it
// does not work from a blurred summary. It never blocks, never starts a new chat and never writes into the project.
//
// The size comes from the session transcript, whose format Claude Code does not document: if it changes, the size warning
// goes quiet; the compaction handling uses the documented SessionStart "compact" event and keeps working.
import { execFileSync } from "node:child_process";
import { closeSync, existsSync, fstatSync, mkdirSync, openSync, readFileSync, readSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isMain, readInput } from "./lib/hook-io.mjs";

export const WARN_AT_TOKENS = 150_000;
export const WARN_AGAIN_EVERY = 100_000;
export const NEW_CHAT_AFTER_COMPACTIONS = 2;
const TAIL_BYTES = 2 * 1024 * 1024;
const MAX_LISTED_FILES = 20;

const ADVICE = "At a good break, type /catkit:close-session and then start a new chat (/clear).";

/** Tokens sent with the latest request of the main chat, or null when the transcript does not say. */
export function latestTokens(text) {
  const lines = text.split("\n");
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    // anything measured before the latest compaction describes a chat that no longer exists
    if (lines[i].includes('"subtype":"compact_boundary"')) return null;
    if (!lines[i].includes('"usage"')) continue;
    let entry;
    try {
      entry = JSON.parse(lines[i]);
    } catch {
      continue; // the first line of a tail may be cut, the last one half written
    }
    const usage = entry.message?.usage;
    if (entry.type !== "assistant" || entry.isSidechain || !usage) continue;
    const total = ["input_tokens", "cache_read_input_tokens", "cache_creation_input_tokens"].reduce((sum, key) => sum + (usage[key] ?? 0), 0);
    if (total > 0) return total;
  }
  return null;
}

/** The end of the transcript; empty when there is none yet (the first prompt of a session). */
function tail(path) {
  if (!path || !existsSync(path)) return "";
  const file = openSync(path, "r");
  try {
    const { size } = fstatSync(file);
    const buffer = Buffer.alloc(Math.min(size, TAIL_BYTES));
    readSync(file, buffer, 0, buffer.length, size - buffer.length);
    return buffer.toString("utf8");
  } finally {
    closeSync(file);
  }
}

/** The warning for this size, or null. Repeats only after the chat grew by another step. */
export function sizeWarning(tokens, state, { warnAt = WARN_AT_TOKENS, step = WARN_AGAIN_EVERY } = {}) {
  if (tokens === null || tokens < warnAt) return null;
  if (state.warnedAt && tokens < state.warnedAt + step) return null;
  const size = `${Math.round(tokens / 1000)}k tokens`;
  return {
    user: `CatKit: this chat sends about ${size} with every request, which costs more and makes details easier to lose. ${ADVICE}`,
    claude: `CatKit: the chat is large (about ${size}). Read files again before relying on what you remember of them. Mention a handoff at the next natural break.`,
  };
}

/** Facts read from Git now, which a summary of the chat may have lost or blurred. */
export function projectState(cwd) {
  const git = (...args) => {
    try {
      return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trimEnd();
    } catch {
      return "";
    }
  };
  const branch = git("branch", "--show-current");
  if (!branch) return "";
  const changed = git("status", "--porcelain").split("\n").filter(Boolean);
  const listed = changed.slice(0, MAX_LISTED_FILES).join("\n");
  const more = changed.length > MAX_LISTED_FILES ? `\n(and ${changed.length - MAX_LISTED_FILES} more)` : "";
  return `Branch: ${branch}\nUncommitted files:\n${listed || "(none)"}${more}\nLast commits:\n${git("log", "--oneline", "-3")}`;
}

export function afterCompaction(count, state) {
  return {
    user: count >= NEW_CHAT_AFTER_COMPACTIONS ? `CatKit: this chat has been compacted ${count} times, and each summary loses detail. ${ADVICE}` : null,
    claude: [
      `CatKit: the chat was just compacted (${count} so far). Treat the summary as a claim, not as fact:`,
      "read a file again before editing it or saying what it contains, run a check again before saying it passes, and say",
      "\"not verified\" for anything you cannot re-check. Read CLAUDE.md and docs/dev/HANDOFF.md again if you rely on them.",
      state ? `\nState read from Git just now:\n${state}` : "",
    ].join("\n"),
  };
}

const statePath = (folder, session) => join(folder, "context", `${String(session).replace(/[^\w-]/g, "")}.json`);

function loadState(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return {}; // no state yet, or a damaged file: starting over only repeats a warning
  }
}

function saveState(path, state) {
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, JSON.stringify(state));
}

function answer(event, message) {
  if (!message) return null;
  return { ...(message.user ? { systemMessage: message.user } : {}), hookSpecificOutput: { hookEventName: event, additionalContext: message.claude } };
}

/** What the hook says for this input, or null. */
export function respond(input, { folder, warnAt = WARN_AT_TOKENS }) {
  const path = statePath(folder, input.session_id);
  const state = loadState(path);
  if (input.hook_event_name === "SessionStart") {
    if (input.source !== "compact") return null;
    const compactions = (state.compactions ?? 0) + 1;
    // the chat shrank, so the size warning starts again
    saveState(path, { compactions });
    return answer("SessionStart", afterCompaction(compactions, projectState(input.cwd)));
  }
  const tokens = latestTokens(tail(input.transcript_path));
  const warning = sizeWarning(tokens, state, { warnAt });
  if (!warning) return null;
  saveState(path, { ...state, warnedAt: tokens });
  return answer("UserPromptSubmit", warning);
}

if (isMain(import.meta.url)) {
  try {
    const folder = process.env.CLAUDE_PLUGIN_DATA || join(tmpdir(), "catkit");
    const warnAt = Number(process.env.CATKIT_CONTEXT_WARN_TOKENS) || WARN_AT_TOKENS;
    const output = respond(await readInput(), { folder, warnAt });
    if (output) process.stdout.write(JSON.stringify(output));
  } catch (error) {
    // never in the way of a prompt
    process.stderr.write(`CatKit context-health failed: ${error.message}\n`);
    process.exitCode = 1;
  }
}
