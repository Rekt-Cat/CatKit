// What every hook shares: read the JSON Claude Code sends on stdin, and answer in the documented form
// (https://code.claude.com/docs/en/hooks: "PreToolUse decision control" and "Exit code output").
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

export async function readInput(stream = process.stdin) {
  let text = "";
  for await (const chunk of stream) text += chunk;
  return JSON.parse(text);
}

/** The JSON that refuses a tool call; Claude sees the reason. */
export function denial(reason) {
  return {
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: "deny",
      permissionDecisionReason: `CatKit: ${reason}`,
    },
  };
}

/**
 * Runs a safety guard: `decide(input)` returns a reason to refuse, or null. If the guard itself breaks, it exits with 2,
 * which blocks the call: a guard that fails must not silently let everything through.
 */
export async function runGuard(decide) {
  try {
    const reason = await decide(await readInput());
    if (reason) process.stdout.write(JSON.stringify(denial(reason)));
  } catch (error) {
    process.stderr.write(`CatKit guard failed, so the call is blocked: ${error.message}. To switch the kit off: /plugin disable catkit@catkit\n`);
    process.exitCode = 2;
  }
}

/**
 * True when the module was started directly (not imported by a test). Both sides are turned into real paths: Node gives the
 * module its real one, while the typed one may go through a link, and a difference would silently skip the script.
 */
export function isMain(moduleUrl) {
  const started = process.argv[1];
  if (!started) return false;
  try {
    return realpathSync(started) === realpathSync(fileURLToPath(moduleUrl));
  } catch (error) {
    // the first argument is not a file (as with `node -e`); any other error must be seen, so a guard still blocks
    if (error.code === "ENOENT" || error.code === "ENOTDIR") return false;
    throw error;
  }
}
