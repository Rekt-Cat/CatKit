#!/usr/bin/env node
// PostToolUse for Write and Edit: formats the file with the project's own formatter, if it has one. It never blocks.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { extname, isAbsolute, join, relative } from "node:path";
import { isMain, readInput } from "./lib/hook-io.mjs";

const PRETTIER = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".json", ".css", ".scss", ".md", ".html", ".yml", ".yaml"]);

/** The command to format this file with, or null. Only files inside the project are touched. */
export function formatter(root, file, exists = existsSync) {
  const rest = relative(root, file);
  if (!rest || rest.startsWith("..") || isAbsolute(rest)) return null;
  const prettier = join(root, "node_modules", "prettier", "bin", "prettier.cjs");
  const ext = extname(file).toLowerCase();
  if (PRETTIER.has(ext) && exists(prettier)) return [process.execPath, [prettier, "--write", "--ignore-unknown", file]];
  if (ext === ".py") return ["ruff", ["format", file]];
  return null;
}

if (isMain(import.meta.url)) {
  try {
    const { tool_input: input = {}, cwd = process.cwd() } = await readInput();
    const root = process.env.CLAUDE_PROJECT_DIR || cwd;
    const command = input.file_path ? formatter(root, input.file_path) : null;
    if (command) execFileSync(command[0], command[1], { cwd: root, stdio: "ignore", timeout: 25_000 });
  } catch (error) {
    // A missing or failing formatter must not stop the work; the project's format check still runs later
    if (error.code !== "ENOENT") process.stderr.write(`CatKit format-file: ${error.message}\n`);
  }
}
