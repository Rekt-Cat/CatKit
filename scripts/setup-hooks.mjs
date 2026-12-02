#!/usr/bin/env node
// Switches on the Git hooks in .githooks/ for this clone (Git does not do it by itself: hooks are not copied on clone).
// Run once after cloning: `node scripts/setup-hooks.mjs`. Works on macOS, Linux and Windows (Git Bash runs the hooks).
import { execFileSync } from "node:child_process";
import { chmodSync, readdirSync } from "node:fs";
import { join } from "node:path";

function git(...args) {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

git("config", "core.hooksPath", ".githooks");
for (const name of readdirSync(".githooks")) {
  try {
    chmodSync(join(".githooks", name), 0o755);
  } catch (error) {
    console.warn(`Could not mark ${name} as runnable (${error.message}); on Windows this is fine.`);
  }
}
console.log("Git hooks are on (core.hooksPath = .githooks).");

try {
  execFileSync("gitleaks", ["version"], { stdio: "ignore" });
} catch {
  console.warn("gitleaks (the secret scanner) was not found. The hooks refuse to run without it: see docs/guides/ (01 for macOS and Linux, 02 for Windows).");
}
