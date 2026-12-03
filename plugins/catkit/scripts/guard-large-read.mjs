#!/usr/bin/env node
// PreToolUse for Read: a very large file read whole fills the context (and is sent again with every later request). Ask for a
// part instead. Nothing is cut or rewritten: Claude can always read any range.
import { statSync } from "node:fs";
import { extname } from "node:path";
import { isMain, readInput, denial } from "./lib/hook-io.mjs";

export const DEFAULT_LIMIT_KB = 64;
// Read handles these in its own way (pictures, pages, cells)
const NOT_TEXT = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp", ".pdf", ".ipynb"]);

export function decide({ tool_input: input = {} }, limitKb = Number(process.env.CATKIT_LARGE_READ_KB) || DEFAULT_LIMIT_KB) {
  const { file_path: path, offset, limit, pages } = input;
  if (!path || offset !== undefined || limit !== undefined || pages !== undefined) return null;
  if (NOT_TEXT.has(extname(path).toLowerCase())) return null;
  let size;
  try {
    size = statSync(path).size;
  } catch {
    return null; // a missing file: Read reports that itself
  }
  if (size <= limitKb * 1024) return null;
  return `this file is ${Math.round(size / 1024)} KB. Search it first (Grep), then read the part you need with offset and limit. Reading it in pieces is always allowed.`;
}

if (isMain(import.meta.url)) {
  // Only a token saver, not a safety guard: if it breaks, the read goes ahead and the error is shown
  try {
    const reason = decide(await readInput());
    if (reason) process.stdout.write(JSON.stringify(denial(reason)));
  } catch (error) {
    process.stderr.write(`CatKit guard-large-read failed: ${error.message}\n`);
    process.exitCode = 1;
  }
}
