// Reads Claude Code's local session records and adds up what was used on a branch. Only counts, times and helper names are
// kept: never the text of a conversation. The record format is not documented, so unknown lines are skipped and counted.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join } from "node:path";

export const PAUSE_MINUTES = 5;

export const claudeHome = () => process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude");

/** The record folders of a project: its own and those of its worktrees under .claude/worktrees. */
export function recordFolders(projectPath, home = claudeHome()) {
  const base = join(home, "projects");
  if (!existsSync(base)) return [];
  const name = projectPath.replace(/[^A-Za-z0-9]/g, "-");
  return readdirSync(base)
    .filter((folder) => folder === name || folder.startsWith(`${name}--claude-worktrees-`))
    .map((folder) => join(base, folder));
}

const recordFiles = (folder) => readdirSync(folder, { recursive: true }).filter((f) => f.endsWith(".jsonl")).map((f) => join(folder, f));

/** The helper type written next to a helper's record; the main chat has none. */
function helperOf(file) {
  if (!basename(file).startsWith("agent-")) return null;
  try {
    return JSON.parse(readFileSync(file.replace(/\.jsonl$/, ".meta.json"), "utf8")).agentType || "unknown helper";
  } catch {
    return "unknown helper"; // the side file is missing or broken; the tokens still count
  }
}

const parse = (line) => {
  try {
    return JSON.parse(line);
  } catch {
    return undefined;
  }
};

const inRange = (time, since, until) => (!since || time >= since) && (!until || time < until);

const counts = (usage) => ({
  fresh: (usage.input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0),
  reread: usage.cache_read_input_tokens ?? 0,
  written: usage.output_tokens ?? 0,
});

// One reply is stored on several lines with the same id (and a forked helper repeats its parent's), so keep the largest
const largest = (a, b) => ({ fresh: Math.max(a.fresh, b.fresh), reread: Math.max(a.reread, b.reread), written: Math.max(a.written, b.written) });

/** Replies, times and helper runs on the given branches. `since` and `until` are times in milliseconds. */
export function readUsage(folders, { branches, since, until }) {
  const replies = new Map();
  const times = [];
  const runs = new Map();
  let unreadable = 0;
  // Main records first, so a reply repeated in a forked helper stays with the main chat
  const files = folders.flatMap(recordFiles).sort((a, b) => Number(helperOf(a) !== null) - Number(helperOf(b) !== null));
  for (const file of files) {
    const helper = helperOf(file);
    for (const line of readFileSync(file, "utf8").split("\n")) {
      if (!line.trim()) continue;
      const record = parse(line);
      if (record === undefined) unreadable += 1;
      if (!record || !branches.includes(record.gitBranch)) continue;
      const time = Date.parse(record.timestamp);
      if (Number.isNaN(time) || !inRange(time, since, until)) continue;
      times.push(time);
      const { id, usage } = record.message ?? {};
      if (!id || !usage) continue;
      const known = replies.get(id);
      replies.set(id, { who: known?.who ?? helper ?? "main chat", ...(known ? largest(known, counts(usage)) : counts(usage)) });
      if (helper) runs.set(file, helper);
    }
  }
  return { replies: [...replies.values()], times, helpers: [...runs.values()], unreadable };
}

/** Time with activity: the gaps between records, leaving out every gap longer than a pause. */
export function workingMinutes(times, pause = PAUSE_MINUTES) {
  const sorted = [...times].sort((a, b) => a - b);
  let total = 0;
  for (let i = 1; i < sorted.length; i += 1) {
    const gap = (sorted[i] - sorted[i - 1]) / 60_000;
    if (gap <= pause) total += gap;
  }
  return total;
}
