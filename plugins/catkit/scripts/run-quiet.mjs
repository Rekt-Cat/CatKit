#!/usr/bin/env node
// `run-quiet <command> [arguments]`: runs a test or build command and keeps its output short for Claude, without ever
// hiding a failure: the exit code is kept, a failing run shows its first error and its end, and the full log is saved with
// its path printed, so nothing is cut without a way back.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, win32 } from "node:path";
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

// cmd.exe reads these characters as instructions, so each is escaped with ^
const CMD_SPECIAL = /([()\][%!^"`<>&|;, *?])/g;

/** One argument for a batch file: quoted the way Windows programs read it, then escaped for cmd.exe. */
function quoteForCmd(arg, twice) {
  const quoted = `"${String(arg).replace(/(\\*)"/g, '$1$1\\"').replace(/(\\*)$/, "$1$1")}"`;
  const escaped = quoted.replace(CMD_SPECIAL, "^$1");
  return twice ? escaped.replace(CMD_SPECIAL, "^$1") : escaped;
}

/** Finds a program the way Windows does: along PATH, trying the PATHEXT endings. Null when it is not there. */
function findOnWindows(program, env, exists) {
  const endings = (env.PATHEXT ?? ".COM;.EXE;.BAT;.CMD").split(";").filter(Boolean);
  const hasPath = /[\\/]/.test(program);
  const folders = hasPath ? [""] : (env.Path ?? env.PATH ?? "").split(";").filter(Boolean);
  const names = win32.extname(program) ? [program] : endings.map((e) => program + e.toLowerCase());
  for (const folder of folders) {
    for (const name of names) {
      const path = folder ? win32.join(folder, name) : name;
      if (exists(path)) return path;
    }
  }
  return null;
}

/**
 * How to start `argv` on Windows without losing or reinterpreting its arguments. Programs (.exe) are started directly.
 * Batch files (such as pnpm.cmd) can only run through cmd.exe, so there every argument is quoted and escaped.
 */
export function windowsCommand([program, ...args], { env = process.env, exists = existsSync } = {}) {
  const found = findOnWindows(program, env, exists);
  if (!found || !/\.(cmd|bat)$/i.test(found)) return { file: found ?? program, args, options: {} };
  const twice = /node_modules[\\/]\.bin[\\/]/i.test(found);
  const line = [found.replace(CMD_SPECIAL, "^$1"), ...args.map((a) => quoteForCmd(a, twice))].join(" ");
  return { file: env.ComSpec ?? "cmd.exe", args: ["/d", "/s", "/c", `"${line}"`], options: { windowsVerbatimArguments: true } };
}

export function runQuiet(argv, { write = (t) => process.stdout.write(t) } = {}) {
  return new Promise((done) => {
    if (argv.length === 0) {
      write("Use: run-quiet <command> [arguments]\n");
      done(2);
      return;
    }
    const start = process.platform === "win32" ? windowsCommand(argv) : { file: argv[0], args: argv.slice(1), options: {} };
    const child = spawn(start.file, start.args, { ...start.options, stdio: ["inherit", "pipe", "pipe"] });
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
