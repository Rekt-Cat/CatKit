#!/usr/bin/env node
// PostToolUse for Write: tells Claude when it wrote a very large file or wrote into a folder that is built or downloaded.
import { statSync } from "node:fs";
import { isMain, readInput } from "./lib/hook-io.mjs";

export const LARGE_BYTES = 1024 * 1024;
const GENERATED = /(^|[\\/])(node_modules|dist|build|\.next|Library|Temp|__pycache__)[\\/]/;

export function warning(path, size) {
  if (GENERATED.test(path)) return `${path} is in a folder that is built or downloaded: a change there is lost and should not be committed.`;
  if (size > LARGE_BYTES) return `${path} is ${Math.round(size / 1024)} KB. Large files do not belong in Git; check before committing it.`;
  return null;
}

if (isMain(import.meta.url)) {
  try {
    const { tool_input: input = {} } = await readInput();
    const message = input.file_path ? warning(input.file_path, statSync(input.file_path).size) : null;
    if (message) process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "PostToolUse", additionalContext: `CatKit: ${message}` } }));
  } catch (error) {
    process.stderr.write(`CatKit warn-large-write: ${error.message}\n`);
  }
}
