// The benchmark's tasks and the throwaway project each run works in.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const TASKS = join(dirname(fileURLToPath(import.meta.url)), "..", "tasks");
export const taskNames = () => readdirSync(TASKS, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
export const readTask = (name) => JSON.parse(readFileSync(join(TASKS, name, "task.json"), "utf8"));

export const git = (cwd, ...args) =>
  execFileSync("git", ["-c", "user.name=Bench", "-c", "user.email=bench@example.com", ...args], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

// real paths, so every run behaves the same on every system
export const tempDir = (prefix) => realpathSync(mkdtempSync(join(tmpdir(), prefix)));

/** A fresh copy of a task's project as a Git repository; with a kit folder, the project is first set up with that kit. */
export function prepare(name, { setupKit } = {}) {
  // the folder name says nothing about the benchmark or the arm, because Claude sees it
  const dir = tempDir("work-");
  cpSync(join(TASKS, name, "project"), dir, { recursive: true });
  git(dir, "init", "-q", "-b", "main");
  if (setupKit) {
    const script = join(realpathSync(setupKit), "scripts", "setup-project.mjs");
    execFileSync(process.execPath, [script, "--stack", "web", "--name", name, "--purpose", "A small JavaScript library.", "--apply"], { cwd: dir, stdio: "ignore" });
    // an arm that claims a set-up project must never run without one
    if (!existsSync(join(dir, "CLAUDE.md"))) throw new Error("setup-project finished but added nothing.");
  }
  git(dir, "add", "-A");
  git(dir, "commit", "-q", "-m", "chore: start");
  return { dir, start: git(dir, "rev-parse", "HEAD") };
}
