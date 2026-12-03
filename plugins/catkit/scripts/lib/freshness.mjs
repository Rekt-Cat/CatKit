// Which documents may be out of date. A hand-kept document says so itself in its first lines:
//   Verified: 2026-05-01 · commit abc1234 · mode: manual · review every: 30 days
// It is listed when that time has passed, or when a file it links to changed after that commit.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, posix } from "node:path";

const HEADER = /Verified:\s*(\d{4}-\d{2}-\d{2})(?:.*?commit\s+`?([0-9a-f]{7,40}))?.*?review every:\s*(\d+)\s*days/i;

function git(root, ...args) {
  try {
    return execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return null;
  }
}

function markdownFiles(root, folder = ".", depth = 0) {
  return readdirSync(join(root, folder), { withFileTypes: true }).flatMap((entry) => {
    const path = posix.join(folder, entry.name);
    if (entry.isDirectory()) return depth === 0 && entry.name !== "docs" ? [] : markdownFiles(root, path, depth + 1);
    return path.endsWith(".md") ? [path] : [];
  });
}

/** Documents with a "Verified" line that are overdue or whose linked files changed since. */
export function staleDocuments(root, now = new Date()) {
  const stale = [];
  for (const path of markdownFiles(root)) {
    const text = readFileSync(join(root, path), "utf8");
    const header = HEADER.exec(text.split(/\r?\n/).slice(0, 8).join("\n"));
    if (!header) continue;
    const [, date, commit, days] = header;
    const reasons = [];
    const age = Math.floor((now - new Date(date)) / 86_400_000);
    if (age > Number(days)) reasons.push(`checked ${age} days ago, review every ${days}`);
    if (commit) {
      const changed = git(root, "diff", "--name-only", `${commit}..HEAD`);
      if (changed === null) reasons.push(`its commit ${commit} is not in the history`);
      else {
        const linked = [...text.matchAll(/\]\(([^)\s#]+)/g)]
          .map((m) => m[1])
          .filter((t) => !/^[a-z]+:/i.test(t) && existsSync(join(root, dirname(path), t)))
          .map((t) => posix.normalize(posix.join(dirname(path), t)));
        const hit = changed.split("\n").filter((f) => linked.includes(f));
        if (hit.length > 0) reasons.push(`linked files changed since: ${hit.slice(0, 3).join(", ")}`);
      }
    }
    if (reasons.length > 0) stale.push({ path, reasons });
  }
  return stale;
}
