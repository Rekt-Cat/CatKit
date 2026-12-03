#!/usr/bin/env node
// Adds the kit's project files to a project. It never overwrites: a file that already exists and differs is written next to
// it as <name>.catkit-proposed, and ignore files only get the lines they are missing. Without --apply it only shows the plan.
//
//   node setup-project.mjs [--stack web|python|unity|android] [--name "..."] [--purpose "..."] [--apply]
import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { isMain } from "./lib/hook-io.mjs";

export const STACKS = ["web", "python", "unity", "android"];
const TEMPLATES = join(dirname(fileURLToPath(import.meta.url)), "..", "templates", "project");
const PROPOSED = ".catkit-proposed";
const SCOPES = { web: "app, ui, api, db, auth, ci, deps", python: "app, api, db, auth, cli, ci, deps", unity: "app, ui, ar, build, ci, deps", android: "app, ui, data, build, ci, deps" };
const DEPENDABOT = { web: "npm", python: "pip", android: "gradle", unity: null };

const template = (...path) => readFileSync(join(TEMPLATES, ...path), "utf8").replace(/\r\n/g, "\n");
const fill = (text, values) => text.replace(/\{\{([A-Z_]+)\}\}/g, (all, key) => (key in values ? values[key] : all));

function git(root, ...args) {
  try {
    return execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return null;
  }
}

const readIf = (path) => (existsSync(path) ? readFileSync(path, "utf8") : null);

export function detectStack(root) {
  const has = (...names) => names.some((n) => existsSync(join(root, n)));
  if (has("ProjectSettings") && has("Assets")) return "unity";
  if (has("build.gradle", "build.gradle.kts", "settings.gradle", "settings.gradle.kts")) return "android";
  if (has("package.json")) return "web";
  if (has("pyproject.toml", "requirements.txt", "setup.py")) return "python";
  return null;
}

/** What the project already tells us: package manager, scripts, default branch and the newest existing commit. */
export function projectInfo(root) {
  const manifest = readIf(join(root, "package.json"));
  const scripts = manifest ? (JSON.parse(manifest).scripts ?? {}) : {};
  const lock = [["pnpm-lock.yaml", "pnpm"], ["yarn.lock", "yarn"], ["package-lock.json", "npm"]].find(([file]) => existsSync(join(root, file)));
  const manager = lock?.[1] ?? (manifest && JSON.parse(manifest).packageManager?.split("@")[0]) ?? "npm";
  const branches = (git(root, "for-each-ref", "--format=%(refname:short)", "refs/heads/") ?? "").split("\n");
  const defaultBranch = ["main", "master"].find((b) => branches.includes(b)) ?? "main";
  return {
    manager,
    locked: Boolean(lock),
    scripts,
    defaultBranch,
    lastCommit: git(root, "rev-parse", "--verify", "-q", "HEAD"),
    husky: existsSync(join(root, ".husky")),
    nodeVersionFile: existsSync(join(root, ".node-version")),
    requirements: existsSync(join(root, "requirements.txt")),
    pyproject: existsSync(join(root, "pyproject.toml")),
  };
}

const typeScript = (info) => ["check-types", "typecheck", "type-check"].find((s) => s in info.scripts);

/** The check commands this project really has; nothing is invented. */
export function commands(stack, info) {
  if (stack === "python") return { lint: "ruff check .", test: "pytest" };
  if (stack === "android") return { lint: "./gradlew lint", test: "./gradlew test" };
  if (stack !== "web") return {};
  const run = (script) => (script && script in info.scripts ? `${info.manager} run ${script}` : undefined);
  return Object.fromEntries(Object.entries({ types: run(typeScript(info)), lint: run("lint"), test: run("test"), build: run("build") }).filter(([, v]) => v));
}

function facts(stack, info) {
  const lines = [`- default-branch: ${info.defaultBranch}`, `- commit-scopes: ${SCOPES[stack]}`];
  if (info.lastCommit) lines.push(`- commit-format-from: ${info.lastCommit} (commits after this one are checked)`);
  for (const [key, value] of Object.entries(commands(stack, info))) lines.push(`- ${key}: ${value}`);
  lines.push("- docs-paths: docs/", "- plans-folder: docs/plans");
  return lines.join("\n");
}

function webSteps(info) {
  const node = info.nodeVersionFile ? "node-version-file: .node-version" : 'node-version: "24"';
  const install = { pnpm: "pnpm install --frozen-lockfile", yarn: "yarn install --immutable", npm: info.locked ? "npm ci" : "npm install" }[info.manager] ?? "npm install";
  const steps = ["      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0", "        with:", `          ${node}`];
  if (info.manager !== "npm") steps.push("      - run: corepack enable");
  steps.push(`      - run: ${install}`);
  const wanted = ["format:check", "lint", typeScript(info), "test", "build"].filter((s) => s && s in info.scripts);
  for (const script of wanted) steps.push(`      - run: ${info.manager} run ${script}`);
  if (!wanted.includes("test")) steps.push('      - run: echo "::error::There is no test script yet. Add one to package.json." && exit 1');
  return `${steps.join("\n")}\n`;
}

function pythonSteps(info) {
  const install = info.requirements ? "      - run: pip install -r requirements.txt" : info.pyproject ? "      - run: pip install -e ." : "      # Add the step that installs this project's packages";
  return fill(template("ci", "python.yml"), { INSTALL: install });
}

export function workflow(stack, info) {
  const steps = stack === "web" ? webSteps(info) : stack === "python" ? pythonSteps(info) : template("ci", `${stack}.yml`);
  return fill(template("ci", "common.yml"), { DEFAULT_BRANCH: info.defaultBranch }) + template("ci", "verify-head.yml") + steps + template("ci", "required.yml");
}

function dependabot(stack) {
  const block = (ecosystem, prefix) => `  - package-ecosystem: ${ecosystem}\n    directory: /\n    schedule:\n      interval: weekly\n    open-pull-requests-limit: 5\n    commit-message:\n      prefix: "${prefix}"\n    groups:\n      minor-and-patch:\n        update-types: [minor, patch]\n`;
  return `version: 2\nupdates:\n${block("github-actions", "ci(deps):")}${DEPENDABOT[stack] ? block(DEPENDABOT[stack], "build(deps):") : ""}`;
}

function prePush(stack, info) {
  const found = commands(stack, info);
  const quick = [found.types, found.lint].filter(Boolean);
  return quick.length > 0 ? quick.join(" && ") : "# (add this project's type check and lint here)";
}

/** Every file the project should have: { path, content, kind: "file" | "lines", executable }. */
export function projectFiles(stack, info, { name, purpose }) {
  const values = { NAME: name, PURPOSE: purpose, FACTS: facts(stack, info), PREPUSH: prePush(stack, info) };
  const file = (path, content, extra = {}) => ({ path, content, kind: "file", ...extra });
  const hooks = ["env.sh", "pre-commit", "commit-msg", "pre-push"].map((h) => file(`.githooks/${h}`, fill(template("githooks", h), values), { executable: h !== "env.sh", hook: true }));
  return [
    file("CLAUDE.md", fill(template("CLAUDE.template.md"), values)),
    file("AGENTS.md", fill(template("AGENTS.template.md"), values)),
    { path: ".gitignore", content: template("gitignore", "common.txt") + template("gitignore", `${stack}.txt`), kind: "lines" },
    { path: ".gitattributes", content: template("gitattributes.txt"), kind: "lines" },
    file(".gitleaks.toml", fill(template("gitleaks.toml"), values)),
    file(".claude/settings.json", template("claude-settings.json")),
    ...hooks,
    file("scripts/git-rules.mjs", template("scripts", "git-rules.mjs")),
    file("scripts/setup-hooks.mjs", template("scripts", "setup-hooks.mjs"), { huskySkip: true }),
    file("scripts/docs-index.mjs", template("scripts", "docs-index.mjs")),
    file(".github/workflows/ci.yml", workflow(stack, info)),
    file(".github/dependabot.yml", dependabot(stack)),
    file(".github/pull_request_template.md", template("github", "pull_request_template.md")),
    ...["RISK-CHECKS.md", "LEAKED-SECRET.md", "FOLLOW-UPS.md"].map((d) => file(`docs/dev/${d}`, template("docs", d), { document: true })),
    file("docs/PLAN.md", template("docs", "PLAN.md"), { document: true }),
    file("docs/DECISIONS.md", template("docs", "DECISIONS.md"), { document: true }),
  ];
}

/** A document of the same name anywhere under docs/ (projects sort their documents differently), or null. */
function findDocument(root, name, folder = "docs") {
  const full = join(root, folder);
  if (!existsSync(full)) return null;
  for (const entry of readdirSync(full, { withFileTypes: true })) {
    const path = `${folder}/${entry.name}`;
    if (entry.isFile() && entry.name.toLowerCase() === name.toLowerCase()) return path;
    if (entry.isDirectory() && entry.name !== "node_modules") {
      const found = findDocument(root, name, path);
      if (found) return found;
    }
  }
  return null;
}

/** What would happen to each file. Nothing existing is ever replaced. */
export function planActions(root, files, info) {
  return files.map((f) => {
    // A project with husky keeps husky: our hooks are only offered, because switching them on would switch husky off
    if (f.huskySkip && info.husky) return { ...f, action: "skip", target: f.path, why: "this project uses husky" };
    if (f.hook && info.husky) return { ...f, action: "propose", target: f.path + PROPOSED };
    if (f.document && !existsSync(join(root, f.path))) {
      const elsewhere = findDocument(root, basename(f.path));
      if (elsewhere) return { ...f, action: "skip", target: f.path, why: `you have ${elsewhere}` };
    }
    const current = readIf(join(root, f.path))?.replace(/\r\n/g, "\n");
    if (current === undefined || current === null) return { ...f, action: "create", target: f.path };
    if (f.kind === "lines") {
      const have = new Set(current.split("\n").map((l) => l.trim()));
      const missing = f.content.split("\n").filter((l) => l.trim() && !l.startsWith("#") && !have.has(l.trim()));
      if (missing.length === 0) return { ...f, action: "keep", target: f.path };
      const glue = current === "" || current.endsWith("\n") ? "" : "\n";
      return { ...f, action: "append", target: f.path, added: missing, content: `${current}${glue}\n# Added by CatKit\n${missing.join("\n")}\n` };
    }
    if (current === f.content) return { ...f, action: "keep", target: f.path };
    return { ...f, action: "propose", target: f.path + PROPOSED };
  });
}

export function applyActions(root, actions) {
  for (const a of actions) {
    if (a.action === "keep" || a.action === "skip") continue;
    const path = join(root, a.target);
    mkdirSync(dirname(path), { recursive: true });
    // "wx" refuses to replace a file that appeared since the plan was made; only appending rewrites one
    writeFileSync(path, a.content, { flag: a.action === "create" ? "wx" : "w" });
    if (a.executable) chmodSync(path, 0o755);
  }
}

export function describe(stack, actions, info) {
  const words = { create: "create ", append: "add lines", propose: "PROPOSE", keep: "keep    ", skip: "skip    " };
  const lines = [`Stack: ${stack}. Default branch: ${info.defaultBranch}.`, ""];
  for (const a of actions) lines.push(`  ${words[a.action]}  ${a.target}${a.added ? `  (${a.added.length} lines)` : ""}${a.action === "keep" ? "  (already there)" : ""}${a.why ? `  (${a.why})` : ""}`);
  const notes = [];
  if (actions.some((a) => a.action === "propose")) notes.push(`Files ending in ${PROPOSED} are the kit's version of a file you already have: compare, merge by hand, then delete them.`);
  if (info.husky) notes.push("This project uses husky. Add the checks from the proposed hooks to .husky yourself; do not run setup-hooks.");
  if (stack === "web" && !("test" in info.scripts)) notes.push("There is no test script: the CI fails on purpose until you add one.");
  if (stack === "unity" || stack === "android") notes.push(`The ${stack} CI template has not been tried on a real ${stack} project yet.`);
  return [...lines, ...(notes.length ? ["", ...notes.map((n) => `Note: ${n}`)] : [])].join("\n") + "\n";
}

const flag = (argv, name) => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
};

export function main(argv, cwd = process.cwd(), write = (t) => process.stdout.write(t)) {
  const root = resolve(git(cwd, "rev-parse", "--show-toplevel") ?? cwd);
  const stack = flag(argv, "--stack") ?? detectStack(root);
  if (!STACKS.includes(stack)) {
    write(`Say which stack: --stack ${STACKS.join("|")}\n`);
    return 2;
  }
  const info = projectInfo(root);
  const options = { name: flag(argv, "--name") ?? basename(root), purpose: flag(argv, "--purpose") ?? "Describe in two lines what this project is and who it is for." };
  const actions = planActions(root, projectFiles(stack, info, options), info);
  write(describe(stack, actions, info));
  if (!argv.includes("--apply")) {
    write("\nNothing was written. Run again with --apply to do it.\n");
    return 0;
  }
  applyActions(root, actions);
  write("\nDone. Nothing was committed.\n");
  return 0;
}

if (isMain(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`setup-project failed: ${error.message}\n`);
    process.exitCode = 1;
  }
}
