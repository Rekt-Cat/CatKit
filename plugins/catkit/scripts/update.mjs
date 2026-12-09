#!/usr/bin/env node
// Updates the installed CatKit plugin: checks the installed version against GitHub's, and with --apply runs the two plugin
// commands that fetch the new version. It changes files in the user's Claude plugin folder, never in a project, and a restart
// of Claude Code is needed before the new version loads.
//
//   node update.mjs          check only: what would be updated, and the changes since
//   node update.mjs --apply  run the update (only when GitHub has a newer version)
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { isMain } from "./lib/hook-io.mjs";
import { compareVersions, defaultFetch, entriesSince, installedVersion, latestVersion, RAW } from "./version.mjs";

export const COMMANDS = [
  ["plugin", "marketplace", "update", "catkit"],
  ["plugin", "update", "catkit@catkit"],
];
const TIMEOUT_MS = 120_000;
const MAX_OUTPUT_LINES = 12;

/** Runs the claude program once. Returns { status, output, missing }; never throws. */
export function execute(args) {
  const result = spawnSync("claude", args, { encoding: "utf8", timeout: TIMEOUT_MS });
  if (result.error?.code === "ENOENT") return { status: null, output: "", missing: true };
  const output = `${result.stdout ?? ""}${result.stderr ?? ""}`.trim() + (result.error ? `\n${result.error.message}` : "");
  return { status: result.status, output, missing: false };
}

/** Installed and latest versions, and which way they differ: behind, current, ahead or unknown (GitHub could not be read). */
export async function check(pluginRoot, fetchText = defaultFetch) {
  const installed = installedVersion(pluginRoot);
  try {
    const latest = await latestVersion(fetchText);
    const order = compareVersions(installed, latest);
    return { installed, latest, state: order < 0 ? "behind" : order === 0 ? "current" : "ahead" };
  } catch (error) {
    return { installed, latest: null, state: "unknown", error: error.message };
  }
}

/** The version of catkit in the output of `claude plugin list --json`, or null when it cannot be found. */
export function versionFromList(jsonText) {
  const find = (node) => {
    if (Array.isArray(node)) return node.map(find).find(Boolean) ?? null;
    if (!node || typeof node !== "object") return null;
    const name = String(node.id ?? node.name ?? "");
    if (/^catkit(@|$)/.test(name) && typeof node.version === "string") return node.version;
    return Object.values(node).map(find).find(Boolean) ?? null;
  };
  try {
    return find(JSON.parse(jsonText));
  } catch {
    return null;
  }
}

const manualSteps = () =>
  ["In a terminal, run:", ...COMMANDS.map((args) => `  claude ${args.join(" ")}`), "then restart Claude Code."].join("\n");

const tail = (text) => text.split("\n").slice(-MAX_OUTPUT_LINES).join("\n");

/** Runs the update. run is passed in so a test starts no program. */
export function apply(state, run = execute) {
  if (state.state === "current") return { ok: true, text: `CatKit ${state.installed} is already the latest; nothing was run.` };
  if (state.state === "ahead") return { ok: true, text: `CatKit ${state.installed} is newer than GitHub's ${state.latest}; nothing was run.` };
  if (state.state === "unknown") return { ok: false, text: `Could not look up the latest version (${state.error}); nothing was run. Try again when you are online.` };
  const lines = [];
  for (const args of COMMANDS) {
    const result = run(args);
    if (result.missing) return { ok: false, text: `The claude program was not found on this computer's PATH, so nothing was run.\n${manualSteps()}` };
    lines.push(`$ claude ${args.join(" ")}`);
    if (result.output) lines.push(tail(result.output));
    if (result.status !== 0) {
      lines.push(`That command failed (exit ${result.status}). The update stopped; nothing else was run.`, manualSteps());
      return { ok: false, text: lines.join("\n") };
    }
  }
  const listed = run(["plugin", "list", "--json"]);
  const now = listed.status === 0 ? versionFromList(listed.output) : null;
  lines.push(now ? `The plugin list now shows catkit ${now}.` : "The new version could not be read from the plugin list; check with /catkit:version after the restart.");
  lines.push("Restart Claude Code to load it (VS Code: run \"Developer: Reload Window\", then open a new chat). This chat keeps the old version until then.");
  return { ok: true, text: lines.join("\n") };
}

/** The text of a check: versions, the commands --apply would run, and what changed. */
export async function describe(pluginRoot, state, fetchText = defaultFetch) {
  const lines = [`CatKit ${state.installed} is installed.`];
  if (state.state === "unknown") return `${lines[0]}\nCould not look up the latest version (${state.error}).\n`;
  if (state.state === "current") return `${lines[0]}\nThe latest on GitHub is ${state.latest}: you are up to date, nothing to update.\n`;
  if (state.state === "ahead") return `${lines[0]}\nGitHub's main branch has ${state.latest}, older than yours: this looks like a development copy; nothing to update.\n`;
  lines.push(`The latest on GitHub is ${state.latest}: an update is available.`, "Updating runs these commands. They change files in your Claude plugin folder, not in any project:");
  for (const args of COMMANDS) lines.push(`  claude ${args.join(" ")}`);
  try {
    for (const entry of entriesSince(await fetchText(`${RAW}/CHANGELOG.md`), state.installed)) lines.push("", `## ${entry.version}`, entry.text);
  } catch (error) {
    lines.push(`(The list of changes could not be read: ${error.message}.)`);
  }
  return `${lines.join("\n")}\n`;
}

if (isMain(import.meta.url)) {
  try {
    const pluginRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
    const state = await check(pluginRoot);
    if (process.argv.includes("--apply")) {
      const result = apply(state);
      process.stdout.write(`${result.text}\n`);
      process.exitCode = result.ok ? 0 : 1;
    } else process.stdout.write(await describe(pluginRoot, state));
  } catch (error) {
    process.stderr.write(`update failed: ${error.message}\n`);
    process.exitCode = 1;
  }
}
