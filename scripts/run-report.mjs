// Prints what a feature cost, from Claude Code's local session records and Git. It only reads and sends nothing.
//
//   node scripts/run-report.mjs <project folder> <branch> [more branches] [--since 2026-01-31] [--until …] [--base ref]
//
// --since and --until limit the days counted (until is not included). --base is what the changed lines are compared with
// (default origin/main); after a merge, give the commit the branch started from.
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { isMain } from "../plugins/catkit/scripts/lib/hook-io.mjs";
import { PAUSE_MINUTES, readUsage, recordFolders, workingMinutes } from "./lib/session-usage.mjs";

const LOCK_FILES = /(^|\/)(pnpm-lock\.yaml|package-lock\.json|yarn\.lock)$/;

/** Files and added lines between the base and the branch; lock files are not counted. Null when Git cannot tell. */
export function changedLines(project, base, branch) {
  try {
    const out = execFileSync("git", ["-C", project, "diff", "--numstat", `${base}...${branch}`, "--"], { encoding: "utf8", stdio: "pipe" });
    const rows = out.split("\n").filter(Boolean).map((row) => row.split("\t")).filter(([, , path]) => !LOCK_FILES.test(path));
    return { files: rows.length, added: rows.reduce((sum, [added]) => sum + (Number(added) || 0), 0) };
  } catch {
    return null;
  }
}

const short = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(Math.round(n)));
const sum = (items, pick) => items.reduce((total, item) => total + pick(item), 0);
const tally = (names) => names.reduce((map, name) => map.set(name, (map.get(name) ?? 0) + 1), new Map());

export function report(label, usage, changed) {
  const used = (r) => r.fresh + r.written;
  const total = sum(usage.replies, used);
  const shares = [...tally(usage.replies.map((r) => r.who)).keys()]
    .map((who) => [who, sum(usage.replies.filter((r) => r.who === who), used)])
    .sort((a, b) => b[1] - a[1])
    .map(([who, amount]) => `${who} ${total ? Math.round((100 * amount) / total) : 0}%`);
  const minutes = workingMinutes(usage.times);
  const runs = [...tally(usage.helpers)].map(([name, count]) => `${name} ${count}`);
  const lines = [
    label,
    `  working time      ${(minutes / 60).toFixed(1)} h  (gaps over ${PAUSE_MINUTES} minutes left out)`,
    `  tokens            ${short(sum(usage.replies, (r) => r.fresh))} new, ${short(sum(usage.replies, (r) => r.reread))} re-read from cache, ${short(sum(usage.replies, (r) => r.written))} written`,
    `  by who            ${shares.join(", ")}  (of new and written)`,
    `  helper runs       ${runs.join(", ") || "none"}`,
  ];
  if (!changed?.added) lines.push("  changed           unknown (nothing to compare; give --base)");
  else {
    lines.push(`  changed           ${changed.files} files, ${changed.added} added lines`);
    lines.push(`  per 1,000 lines   ${short((total * 1000) / changed.added)} new and written tokens, ${Math.round((minutes * 1000) / changed.added)} minutes`);
  }
  if (usage.unreadable) lines.push(`  skipped           ${usage.unreadable} unreadable record lines`);
  return lines.join("\n");
}

function day(text, name) {
  if (text === undefined) return undefined;
  const time = Date.parse(text);
  if (Number.isNaN(time)) throw new Error(`--${name} needs a date such as 2026-01-31, not "${text}".`);
  return time;
}

export function run(argv, home) {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: { since: { type: "string" }, until: { type: "string" }, base: { type: "string", default: "origin/main" } },
  });
  const [folder, ...branches] = positionals;
  if (!folder || branches.length === 0) throw new Error("Usage: node scripts/run-report.mjs <project folder> <branch> [--since date] [--until date] [--base ref]");
  const project = resolve(folder);
  const folders = recordFolders(project, home);
  if (folders.length === 0) throw new Error(`No session records for ${project}.`);
  const usage = readUsage(folders, { branches, since: day(values.since, "since"), until: day(values.until, "until") });
  if (usage.replies.length === 0) throw new Error(`No recorded work on ${branches.join(", ")} (old records are deleted after a while).`);
  // With several branches the last one is taken to hold all the changes
  return report(branches.join(" + "), usage, changedLines(project, values.base, branches.at(-1)));
}

if (isMain(import.meta.url)) {
  try {
    console.log(run(process.argv.slice(2)));
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
