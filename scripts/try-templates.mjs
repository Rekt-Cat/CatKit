#!/usr/bin/env node
// Proves that what setup-project writes really works: it sets up throwaway projects, uses their Git hooks, runs the commands
// of their generated CI and checks the workflow files with actionlint. A missing tool is reported as "not run"; with
// --require-tools it fails, which is how CI runs it.
//
//   node scripts/try-templates.mjs [--require-tools]
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { main as setupProject, STACKS } from "../plugins/catkit/scripts/setup-project.mjs";
import { isMain } from "../plugins/catkit/scripts/lib/hook-io.mjs";

// The smallest project of each stack whose CI can run without a vendor licence or an app skeleton
export const SAMPLES = {
  web: {
    "package.json": `${JSON.stringify({ name: "sample", private: true, type: "module", scripts: { lint: "node --check src/add.js", test: "node --test" } }, null, 2)}\n`,
    "src/add.js": "export const add = (a, b) => a + b;\n",
    "test/add.test.js": 'import assert from "node:assert/strict";\nimport test from "node:test";\nimport { add } from "../src/add.js";\n\ntest("adds two numbers", () => assert.equal(add(1, 2), 3));\n',
  },
  python: {
    "requirements.txt": "\n",
    "add.py": "def add(a, b):\n    return a + b\n",
    "test_add.py": "from add import add\n\n\ndef test_adds_two_numbers():\n    assert add(1, 2) == 3\n",
  },
};

/** The one-line `run:` commands of a job in a generated workflow. */
export function jobCommands(workflow, job) {
  const section = new RegExp(`^  ${job}:\\n((?:(?:    .*)?\\n)*)`, "m").exec(workflow)?.[1] ?? "";
  return [...section.matchAll(/^\s+(?:- )?run: (?!\|)(.+)$/gm)].map((m) => m[1]);
}

const available = (program, args = ["--version"]) => spawnSync(program, args, { stdio: "ignore" }).status === 0;

function write(dir, files) {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
}

function sample(stack, report) {
  const dir = mkdtempSync(join(tmpdir(), `catkit-try-${stack}-`));
  const env = { ...process.env, GIT_AUTHOR_NAME: "T", GIT_AUTHOR_EMAIL: "t@example.com", GIT_COMMITTER_NAME: "T", GIT_COMMITTER_EMAIL: "t@example.com", HOME: dir, USERPROFILE: dir };
  const run = (command, args = []) => spawnSync(command, args, { cwd: dir, env, encoding: "utf8", shell: args.length === 0 });
  const git = (...args) => run("git", args);
  const expect = (name, result, wanted = 0) => {
    const ok = (result.status === 0) === (wanted === 0);
    report(`${stack}: ${name}`, ok ? "ok" : "FAILED", ok ? "" : `${result.stdout}${result.stderr}`.trim().slice(-600));
  };
  git("init", "-q", "-b", "main");
  write(dir, SAMPLES[stack]);
  setupProject(["--stack", stack, "--apply"], dir, () => {});
  return { dir, run, git, expect };
}

function tryHooks(stack, { dir, run, git, expect }, report) {
  if (!available("gitleaks", ["version"])) return report(`${stack}: Git hooks`, "not run", "gitleaks is not installed");
  git("add", "-A");
  expect("the first commit on main is allowed", git("commit", "-q", "-m", "chore: start the project"));
  expect("the hooks switch on", run(process.execPath, ["scripts/setup-hooks.mjs"]));
  write(dir, { "notes.txt": "one\n" });
  git("add", "-A");
  expect("a commit on main is refused", git("commit", "-q", "-m", "chore: add notes"), 1);
  git("switch", "-q", "-c", "chore/notes");
  expect("a badly formed message is refused", git("commit", "-q", "-m", "stuff"), 1);
  expect("a good commit on a branch passes", git("commit", "-q", "-m", "chore: add notes"));
  // built at run time, so that this repository holds nothing that looks like a key
  write(dir, { "key.txt": `token = "ghp_${"Zq8Lm3Xv7Rt2Nc9Wb4Ks6Hd1Pf5Gy0Ja8Eu3".slice(0, 36)}"\n` });
  git("add", "-A");
  expect("a made-up key is refused", git("commit", "-q", "-m", "chore: add a key"), 1);
  git("rm", "-q", "-f", "--cached", "key.txt");
  rmSync(join(dir, "key.txt"));
  expect("the branch passes the pull request checks", run("node scripts/git-rules.mjs --branch chore/notes && node scripts/git-rules.mjs --range main..HEAD"));
  expect("the history scan of CI passes", run("gitleaks git --no-banner --config .gitleaks.toml"));
}

function tryCi(stack, { dir, run, expect }, report) {
  if (stack === "python" && !(available("ruff") && available("pytest"))) return report(`${stack}: CI commands`, "not run", "ruff and pytest are not installed");
  const commands = jobCommands(readFileSync(join(dir, ".github", "workflows", "ci.yml"), "utf8"), "verify").filter((c) => !c.startsWith("pip install"));
  if (commands.length === 0) return report(`${stack}: CI commands`, "FAILED", "the verify job has no commands");
  for (const command of commands) expect(`CI runs "${command}"`, run(command));
}

function tryWorkflows(report) {
  if (!available("actionlint", ["-version"])) return report("workflow files", "not run", "actionlint is not installed");
  for (const stack of STACKS) {
    const dir = mkdtempSync(join(tmpdir(), "catkit-lint-"));
    execFileSync("git", ["init", "-q"], { cwd: dir });
    setupProject(["--stack", stack, "--apply"], dir, () => {});
    const result = spawnSync("actionlint", [join(".github", "workflows", "ci.yml")], { cwd: dir, encoding: "utf8" });
    report(`${stack}: workflow file`, result.status === 0 ? "ok" : "FAILED", result.status === 0 ? "" : result.stdout.trim().slice(-900));
    rmSync(dir, { recursive: true, force: true });
  }
}

export function tryTemplates({ requireTools = false, log = console.log } = {}) {
  const results = [];
  const report = (name, state, detail = "") => {
    results.push({ name, state });
    log(`  ${state.padEnd(7)} ${name}${detail ? `\n          ${detail.replace(/\n/g, "\n          ")}` : ""}`);
  };
  for (const stack of Object.keys(SAMPLES)) {
    const project = sample(stack, report);
    tryCi(stack, project, report);
    tryHooks(stack, project, report);
    rmSync(project.dir, { recursive: true, force: true });
  }
  tryWorkflows(report);
  const failed = results.filter((r) => r.state === "FAILED" || (requireTools && r.state === "not run"));
  log(failed.length === 0 ? "try-templates: passed." : `try-templates: ${failed.length} problem(s).`);
  return { results, ok: failed.length === 0 };
}

if (isMain(import.meta.url)) process.exitCode = tryTemplates({ requireTools: process.argv.includes("--require-tools") }).ok ? 0 : 1;
