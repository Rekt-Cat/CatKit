#!/usr/bin/env node
// Says which CatKit version is installed and whether GitHub has a newer one, and lists what the newer versions changed.
// Reads one plugin.json and one CHANGELOG.md from the public repository. Nothing about you or your project is sent.
//
//   node version.mjs            installed version, latest on GitHub, what changed since
//   node version.mjs --offline  installed version only
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { isMain } from "./lib/hook-io.mjs";

export const RAW = "https://raw.githubusercontent.com/Rekt-Cat/CatKit/main";
const SEMVER = /^\d+\.\d+\.\d+$/;
const TIMEOUT_MS = 8000;

/** Negative when a is older than b, 0 when equal, positive when newer. Versions look like 1.2.3. */
export function compareVersions(a, b) {
  const x = a.split(".").map(Number);
  const y = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}

export function installedVersion(pluginRoot) {
  const manifest = JSON.parse(readFileSync(join(pluginRoot, ".claude-plugin", "plugin.json"), "utf8"));
  if (!SEMVER.test(manifest.version ?? "")) throw new Error(`plugin.json has no version like 1.2.3 (found "${manifest.version}")`);
  return manifest.version;
}

/** The changelog entries newer than the installed version, newest first, as { version, text }. */
export function entriesSince(changelog, installed) {
  const parts = changelog.replace(/\r\n/g, "\n").split(/^## /m).slice(1);
  return parts
    .map((part) => ({ version: part.split("\n", 1)[0].trim(), text: part.split("\n").slice(1).join("\n").trim() }))
    .filter((entry) => SEMVER.test(entry.version) && compareVersions(entry.version, installed) > 0);
}

export const defaultFetch = async (url) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
  return response.text();
};

/** The latest version on GitHub's main branch; throws with a clear message when it cannot be read. */
export async function latestVersion(fetchText = defaultFetch) {
  const manifest = JSON.parse(await fetchText(`${RAW}/plugins/catkit/.claude-plugin/plugin.json`));
  if (!SEMVER.test(manifest.version ?? "")) throw new Error(`the version found there is "${manifest.version}"`);
  return manifest.version;
}

/** The text to show. fetchText is passed in so a test needs no network. */
export async function report(pluginRoot, { offline = false, fetchText = defaultFetch } = {}) {
  const installed = installedVersion(pluginRoot);
  const lines = [`CatKit ${installed} is installed.`];
  if (offline) return `${lines[0]}\n(Offline: the latest version was not looked up.)\n`;
  let latest;
  try {
    const manifest = JSON.parse(await fetchText(`${RAW}/plugins/catkit/.claude-plugin/plugin.json`));
    latest = manifest.version;
    if (!SEMVER.test(latest ?? "")) throw new Error(`the version found there is "${latest}"`);
  } catch (error) {
    return `${lines[0]}\nCould not look up the latest version (${error.message}). Try again, or read the top of CHANGELOG.md in the CatKit repository on GitHub.\n`;
  }
  const order = compareVersions(installed, latest);
  if (order === 0) lines.push(`The latest on GitHub is ${latest}: you are up to date.`);
  else if (order > 0) lines.push(`GitHub's main branch has ${latest}, older than yours: this looks like a development copy.`);
  else {
    lines.push(`The latest on GitHub is ${latest}: you are behind.`);
    lines.push("To update, run /catkit:update (or, in a terminal Claude Code session: /plugin marketplace update catkit, then update the plugin), then restart.");
    try {
      const entries = entriesSince(await fetchText(`${RAW}/CHANGELOG.md`), installed);
      for (const entry of entries) lines.push("", `## ${entry.version}`, entry.text);
    } catch (error) {
      lines.push(`(The list of changes could not be read: ${error.message}.)`);
    }
  }
  return `${lines.join("\n")}\n`;
}

if (isMain(import.meta.url)) {
  try {
    const pluginRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
    process.stdout.write(await report(pluginRoot, { offline: process.argv.includes("--offline") }));
  } catch (error) {
    process.stderr.write(`version failed: ${error.message}\n`);
    process.exitCode = 1;
  }
}
