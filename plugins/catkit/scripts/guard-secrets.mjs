#!/usr/bin/env node
// PreToolUse guard: Claude must not read or write secret files, print the machine's secrets, or write something that looks
// like a real key into a file.
import { homedir } from "node:os";
import { isMain, runGuard } from "./lib/hook-io.mjs";
import { commandText, parseCommands } from "./lib/shell.mjs";

const TEMPLATE_ENV = /\.(example|sample|template|dist)$/;
const SECRET_EXTENSION = /\.(pem|key|p12|pfx|jks|keystore|ulf)$/;
const SECRET_FOLDERS = ["/.ssh/", "/.aws/", "/.config/gh/", "/.config/catkit/private-words"];

/** True for a file that normally holds secrets. Templates such as .env.example are fine. */
export function isSecretPath(path, home = homedir()) {
  if (!path) return false;
  const full = path.replace(/\\/g, "/").replace(/^~(?=\/|$)/, home.replace(/\\/g, "/"));
  const lower = full.toLowerCase();
  const base = lower.split("/").pop() ?? "";
  if (base === ".env" || (base.startsWith(".env") && /^\.env[.*]/.test(base))) return !TEMPLATE_ENV.test(base);
  if (base.endsWith(".env")) return !/^(example|sample|template)\.env$/.test(base);
  if (SECRET_EXTENSION.test(base) || /^id_(rsa|ed25519|ecdsa|dsa)$/.test(base)) return true;
  if (lower === `${home.replace(/\\/g, "/").toLowerCase()}/.npmrc`) return true;
  return SECRET_FOLDERS.some((folder) => `/${lower}/`.includes(folder));
}

// Shapes of real keys. A private key needs its body too, so a document that only names the header is not refused.
const KEY_SHAPES = [
  ["an AWS access key", /\bAKIA[0-9A-Z]{16}\b/],
  ["a GitHub token", /\bgh[pousr]_[A-Za-z0-9]{36,}\b/],
  ["a GitHub fine-grained token", /\bgithub_pat_[A-Za-z0-9_]{60,}\b/],
  ["a live Stripe key", /\b[sr]k_live_[A-Za-z0-9]{20,}\b/],
  ["a Slack token", /\bxox[baprs]-[A-Za-z0-9-]{20,}\b/],
  ["a Google API key", /\bAIza[0-9A-Za-z_-]{35}\b/],
  ["an Anthropic API key", /\bsk-ant-[A-Za-z0-9_-]{30,}\b/],
  ["a private key", /-----BEGIN [A-Z ]*PRIVATE KEY-----\s*\n[A-Za-z0-9+/=]{40,}/],
];

export function findKeyShape(text) {
  return KEY_SHAPES.find(([, pattern]) => pattern.test(text ?? ""))?.[0] ?? null;
}

// Programs that show, copy, send or load a file
const FILE_PROGRAMS = new Set(
  "cat head tail less more bat tac nl od xxd hexdump strings base64 grep rg ag sed awk cut sort uniq diff cmp cp mv scp rsync curl wget zip tar source . open code vim vi nano get-content gc type copy-item".split(" "),
);
// Programs whose first plain argument is a pattern or script, not a file
const PATTERN_FIRST = new Set(["grep", "rg", "ag", "sed", "awk"]);

function fileArguments({ name, args }) {
  let rest = args;
  if (PATTERN_FIRST.has(name) && !args.some((a) => a === "-e" || a === "-f")) {
    const first = args.findIndex((a) => !a.startsWith("-"));
    rest = args.filter((_, i) => i !== first);
  }
  return rest.flatMap((arg) => {
    if (arg.includes("@") && (name === "curl" || name === "wget")) return [arg.slice(arg.lastIndexOf("@") + 1)];
    if (arg.startsWith("--") && arg.includes("=")) return [arg.slice(arg.indexOf("=") + 1)];
    return [arg];
  });
}

// The arguments of git that name files: `revision:path`, what follows `--`, and .env files. A search text such as
// `process.env` is not one.
function gitFiles(args) {
  const dashes = args.indexOf("--");
  return args.flatMap((arg, i) => {
    if (arg.includes(":")) return [arg.slice(arg.indexOf(":") + 1)];
    if ((dashes >= 0 && i > dashes) || /(^|[\\/])\.env/.test(arg)) return [arg];
    return [];
  });
}

function checkCommand(command) {
  for (const part of parseCommands(command)) {
    const { name, args, redirects, wrappers } = part;
    if (name === "printenv" || (name === "" && wrappers.includes("env")) || (name === "env" && args.length === 0)) {
      return "printing the environment would show secrets. Ask the owner whether a variable is set instead.";
    }
    if (name === "gh" && args[0] === "auth" && args[1] === "token") return "this prints your GitHub token.";
    if (name === "security" && /^find-(generic|internet)-password$/.test(args[0] ?? "")) return "this reads a password from the keychain.";
    const touched = redirects.map((r) => r.target);
    if (FILE_PROGRAMS.has(name)) touched.push(...fileArguments(part));
    if (name === "git" && ["show", "diff", "log", "cat-file", "blame"].some((s) => args.includes(s))) touched.push(...gitFiles(args));
    const secret = touched.find((path) => isSecretPath(path));
    if (secret) return `"${secret}" is a secret file. Do not read, copy or write it; ask the owner. The template (.env.example) is fine.`;
  }
  return null;
}

/** The reason to refuse this tool call, or null. */
export function decide({ tool_name: tool, tool_input: input = {} }) {
  if (tool === "Bash" || tool === "PowerShell") return checkCommand(commandText(tool, input.command));
  const path = input.file_path ?? input.notebook_path ?? input.path;
  if (isSecretPath(path)) return `"${path}" is a secret file. Do not read, search or write it; ask the owner. The template (.env.example) is fine.`;
  if (tool === "Grep" && isSecretPath(input.glob)) return "this search targets secret files.";
  const written = [input.content, input.new_string, input.new_source].filter((t) => typeof t === "string").join("\n");
  const shape = findKeyShape(written);
  if (shape) return `the text to be written contains what looks like ${shape}. Use a fake value (CHANGE_ME) and keep real keys in ignored files.`;
  return null;
}

if (isMain(import.meta.url)) await runGuard(decide);
