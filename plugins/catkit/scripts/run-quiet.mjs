#!/usr/bin/env node
// `run-quiet <command> [arguments]`: runs a test or build command and keeps its output short for Claude, without ever
// hiding a failure: the exit code is kept, a failing run shows its first error and its end, and the full log is saved with
// its path printed, so nothing is cut without a way back.
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isMain } from "./lib/hook-io.mjs";

export const SHOW_ALL_UP_TO = 120;
const FIRST_ERROR_BEFORE = 3;
const FIRST_ERROR_AFTER = 40;
const TAIL = 40;
const PASS_TAIL = 8;
const ERROR_LINE = /(✖|✗|\bnot ok\b|\bFAIL(ED)?\b|\b[A-Za-z]*(Error|Exception)\b|\berror\b[:[]|\bpanic:)/;

/** What to show for a finished run. */
export function summarize(output, code, logPath) {
  const lines = output.replace(/\n$/, "").split("\n");
  const head = `run-quiet: ${code === 0 ? "passed" : "FAILED"} (exit code ${code}, ${lines.length} lines). Full log: ${logPath}`;
  if (lines.length <= SHOW_ALL_UP_TO) return `${output.replace(/\n$/, "")}\n${head}`;
  if (code === 0) return [head, "Last lines:", ...lines.slice(-PASS_TAIL)].join("\n");
  const first = lines.findIndex((l) => ERROR_LINE.test(l));
  const tailStart = lines.length - TAIL;
  const shown = [head];
  if (first >= 0 && first < tailStart) {
    const from = Math.max(0, first - FIRST_ERROR_BEFORE);
    const to = Math.min(tailStart, first + FIRST_ERROR_AFTER);
    shown.push(`--- first error, lines ${from + 1} to ${to}:`, ...lines.slice(from, to));
    if (to < tailStart) shown.push(`--- ${tailStart - to} lines not shown (they are in the log)`);
  } else if (first < 0) {
    shown.push(`--- ${tailStart} lines not shown (they are in the log)`);
  }
  shown.push(`--- last ${TAIL} lines:`, ...lines.slice(tailStart), head);
  return shown.join("\n");
}

export function runQuiet(argv, { write = (t) => process.stdout.write(t) } = {}) {
  return new Promise((done) => {
    if (argv.length === 0) {
      write("Use: run-quiet <command> [arguments]\n");
      done(2);
      return;
    }
    // Windows needs a shell to find commands such as pnpm.cmd
    const child = spawn(argv[0], argv.slice(1), { shell: process.platform === "win32", stdio: ["inherit", "pipe", "pipe"] });
    const chunks = [];
    child.stdout.on("data", (c) => chunks.push(c));
    child.stderr.on("data", (c) => chunks.push(c));
    child.on("error", (error) => {
      write(`run-quiet: could not start "${argv[0]}": ${error.message}\n`);
      done(127);
    });
    child.on("close", (code, signal) => {
      if (code === null && !signal) return;
      const exit = code ?? 1;
      const output = Buffer.concat(chunks).toString("utf8");
      const logPath = join(mkdtempSync(join(tmpdir(), "run-quiet-")), "output.log");
      writeFileSync(logPath, output, { mode: 0o600 });
      write(`${summarize(output, exit, logPath)}${signal ? `\nrun-quiet: stopped by ${signal}` : ""}\n`);
      done(exit);
    });
  });
}

if (isMain(import.meta.url)) process.exitCode = await runQuiet(process.argv.slice(2));
