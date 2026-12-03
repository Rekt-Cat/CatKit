#!/usr/bin/env node
// Adds the kit's personal baseline to this computer's user settings. It only adds: rules you already have stay, values you
// already set are not changed, the old settings file is backed up first, and without --apply it only shows the plan.
//
//   node install-user.mjs [--apply] [--cleanup-days N] [--home <folder>]
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { isMain } from "./lib/hook-io.mjs";

const TEMPLATES = join(dirname(fileURLToPath(import.meta.url)), "..", "templates", "user");
const template = (name) => readFileSync(join(TEMPLATES, name), "utf8").replace(/\r\n/g, "\n");

/** The settings after adding the baseline, and what was added. The input is not changed. */
export function mergeSettings(current, baseline, { cleanupDays } = {}) {
  const merged = structuredClone(current);
  const added = [];
  merged.permissions ??= {};
  for (const list of ["deny", "ask"]) {
    const have = new Set(merged.permissions[list] ?? []);
    const missing = (baseline.permissions[list] ?? []).filter((rule) => !have.has(rule));
    if (missing.length === 0) continue;
    merged.permissions[list] = [...(merged.permissions[list] ?? []), ...missing];
    added.push(...missing.map((rule) => `permissions.${list}: ${rule}`));
  }
  if (merged.permissions.disableBypassPermissionsMode === undefined) {
    merged.permissions.disableBypassPermissionsMode = baseline.permissions.disableBypassPermissionsMode;
    added.push("permissions.disableBypassPermissionsMode: disable (no more bypass-permissions mode)");
  }
  if (merged.attribution === undefined) {
    merged.attribution = baseline.attribution;
    added.push("attribution: no commit trailer or pull request line");
  }
  for (const [skill, value] of Object.entries(baseline.skillOverrides)) {
    if (merged.skillOverrides?.[skill] !== undefined) continue;
    merged.skillOverrides = { ...merged.skillOverrides, [skill]: value };
    added.push(`skillOverrides: ${skill} ${value}`);
  }
  if (cleanupDays !== undefined && merged.cleanupPeriodDays === undefined) {
    merged.cleanupPeriodDays = cleanupDays;
    added.push(`cleanupPeriodDays: ${cleanupDays} (older chat transcripts are deleted)`);
  }
  return { merged, added };
}

/** Everything the install would do on this computer: a list of { path, content, action, note }. */
export function planInstall(home, options = {}) {
  const settingsPath = join(home, ".claude", "settings.json");
  const text = existsSync(settingsPath) ? readFileSync(settingsPath, "utf8") : null;
  let current = {};
  if (text !== null && text.trim() !== "") {
    try {
      current = JSON.parse(text);
    } catch (error) {
      throw new Error(`${settingsPath} is not valid JSON (${error.message}). Fix it first; nothing was changed.`);
    }
  }
  const { merged, added } = mergeSettings(current, JSON.parse(template("settings.baseline.json")), options);
  const steps = [
    added.length === 0
      ? { path: settingsPath, action: "keep" }
      : { path: settingsPath, action: text === null ? "create" : "update", content: `${JSON.stringify(merged, null, 2)}\n`, added },
  ];
  const style = join(home, ".claude", "CLAUDE.md");
  const wanted = template("CLAUDE.template.md");
  if (!existsSync(style)) steps.push({ path: style, action: "create", content: wanted });
  else if (readFileSync(style, "utf8").replace(/\r\n/g, "\n") === wanted) steps.push({ path: style, action: "keep" });
  else steps.push({ path: `${style}.catkit-proposed`, action: "propose", content: wanted });
  const words = join(home, ".config", "catkit", "private-words.toml");
  steps.push(existsSync(words) ? { path: words, action: "keep" } : { path: words, action: "create", content: template("private-words.toml") });
  return steps;
}

export function applyInstall(steps, stamp = new Date().toISOString().replace(/[:.]/g, "-")) {
  const backups = [];
  for (const step of steps) {
    if (step.action === "keep") continue;
    mkdirSync(dirname(step.path), { recursive: true });
    if (step.action === "update") {
      const backup = `${step.path}.backup-${stamp}`;
      copyFileSync(step.path, backup);
      backups.push(backup);
    }
    writeFileSync(step.path, step.content, { flag: step.action === "create" ? "wx" : "w" });
  }
  return backups;
}

export function main(argv, write = (t) => process.stdout.write(t)) {
  const value = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : undefined);
  const days = value("--cleanup-days");
  if (days !== undefined && !/^[1-9]\d*$/.test(days)) {
    write("--cleanup-days needs a whole number of days.\n");
    return 2;
  }
  const steps = planInstall(value("--home") ?? homedir(), { cleanupDays: days === undefined ? undefined : Number(days) });
  const words = { create: "create ", update: "update ", propose: "PROPOSE", keep: "keep    " };
  for (const step of steps) {
    write(`  ${words[step.action]}  ${step.path}\n`);
    for (const line of step.added ?? []) write(`             + ${line}\n`);
  }
  if (!argv.includes("--apply")) {
    write("\nNothing was changed. Run again with --apply to do it. These settings apply to every project on this computer.\n");
    return 0;
  }
  for (const backup of applyInstall(steps)) write(`Backup of the old file: ${backup}\n`);
  write("Done. Restart Claude Code.\n");
  return 0;
}

if (isMain(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`install-user failed: ${error.message}\n`);
    process.exitCode = 1;
  }
}
