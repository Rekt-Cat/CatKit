#!/usr/bin/env node
// Switches on the Git hooks in .githooks/ for this clone (Git does not do it by itself). Run once after cloning.
import { execFileSync } from "node:child_process";
import { chmodSync, readdirSync } from "node:fs";
import { join } from "node:path";

execFileSync("git", ["config", "core.hooksPath", ".githooks"]);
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
  console.warn("gitleaks (the secret scanner) was not found. The hooks refuse to run without it: https://github.com/gitleaks/gitleaks#installing");
}
