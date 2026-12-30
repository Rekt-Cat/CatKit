#!/usr/bin/env node
// Checks the kit's own files, so a mistake is caught before it reaches anyone who installs the kit.
// No dependencies. Run it with `node scripts/check-kit.mjs` (CI runs it on macOS, Linux and Windows).
//
// What it checks: the manifests, every agent and skill file, the hook files, that nothing personal or machine-specific is in
// the repository (paths with a user name, email addresses, and any word in the git-ignored private-words.local.txt), and
// that every relative link in the Markdown files points at a file that exists.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { isMain } from "../plugins/catkit/scripts/lib/hook-io.mjs";
import { catalog, readmeBlock, withBlock } from "./build-docs.mjs";
import { FACTS_PATH, factsProblems, readPlatformFacts } from "../plugins/catkit/scripts/lib/platform-facts.mjs";
import { parseFrontmatter, unquotedColonKeys } from "./lib/frontmatter.mjs";

export { parseFrontmatter };

// .runs holds the benchmark's results: ignored by Git, and full of throwaway projects
const SKIP_DIRS = new Set([".git", "node_modules", ".catkit", ".runs"]);
const TEXT_FILE = /\.(md|json|mjs|js|sh|yml|yaml|toml|txt|ps1)$|(^|\/)(LICENSE|\.gitignore|\.gitattributes|pre-commit|commit-msg|pre-push)$/;
// Names Claude Code reserves for itself, and the prefixes the kit avoids
const RESERVED_MARKETPLACE_NAMES = ["claude-plugins-official", "anthropic-marketplace", "anthropic-plugins", "agent-skills", "inline", "builtin", "skills-dir", "synced"];
const SEMVER = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
// Fields Claude Code ignores for agents that come from a plugin
const IGNORED_AGENT_FIELDS = ["hooks", "mcpServers", "permissionMode"];
const DESCRIPTION_MAX = 1000;
const ASK_PHRASE = "Only when the owner asks";

// What must not be in a public repository. The patterns are written so that this file does not match itself.
const PERSONAL_PATTERNS = [
  { name: "a machine path with a user name", pattern: /(?:\/Users\/|\/home\/)(?!(?:you|alice|bob|user|username|name|runner|example)\/)[A-Za-z][A-Za-z0-9._-]+\//, },
  { name: "a path on a named volume", pattern: /\/Volumes\/[A-Za-z]/ },
  { name: "a Windows machine path with a user name", pattern: /[A-Z]:\\Users\\(?!(?:you|alice|bob|user|username|name|runner|example)\\)[A-Za-z]/ },
  { name: "an email address", pattern: /[A-Za-z0-9._%+-]+@(?!example\.(?:com|org|net)\b)[A-Za-z0-9.-]+\.[A-Za-z]{2,}/ },
];

/** Every file under the folder, as paths relative to it with forward slashes. */
export function listFiles(root, dir = root) {
  const found = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) found.push(...listFiles(root, join(dir, entry.name)));
    } else {
      found.push(relative(root, join(dir, entry.name)).split("\\").join("/"));
    }
  }
  return found;
}

function readJson(root, path, problems) {
  const full = join(root, path);
  if (!existsSync(full)) {
    problems.push(`${path}: the file is missing.`);
    return null;
  }
  try {
    return JSON.parse(readFileSync(full, "utf8"));
  } catch (error) {
    problems.push(`${path}: not valid JSON (${error.message}).`);
    return null;
  }
}

/** An outside plugin runs on the user's computer: it must be fixed to one reviewed commit that is written down. */
function checkPin(root, { name, source }) {
  if (!/^[0-9a-f]{40}$/.test(source.sha ?? "")) return [`marketplace.json: the outside plugin "${name}" must be pinned with a full commit "sha".`];
  const list = join(root, "docs", "THIRD-PARTY.md");
  if (!existsSync(list) || !readFileSync(list, "utf8").includes(source.sha)) return [`docs/THIRD-PARTY.md: record the review of "${name}" at ${source.sha}.`];
  return [];
}

/** The marketplace and plugin manifests, and that the version is written in the changelog. */
export function checkManifests(root) {
  const problems = [];
  const marketplace = readJson(root, ".claude-plugin/marketplace.json", problems);
  if (!marketplace) return problems;

  const name = marketplace.name;
  if (typeof name !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name) || name.includes("..")) {
    problems.push("marketplace.json: name must use letters, digits, . _ - and start with a letter or digit.");
  } else if (RESERVED_MARKETPLACE_NAMES.includes(name) || name.startsWith("claudeai-") || /^(claude|anthropic)-/.test(name)) {
    problems.push(`marketplace.json: the name "${name}" is reserved or starts with claude- or anthropic-.`);
  }
  if (!marketplace.owner?.name) problems.push("marketplace.json: owner.name is missing.");
  if (!Array.isArray(marketplace.plugins) || marketplace.plugins.length === 0) {
    problems.push("marketplace.json: plugins must be a list with at least one plugin.");
    return problems;
  }

  const changelog = existsSync(join(root, "CHANGELOG.md")) ? readFileSync(join(root, "CHANGELOG.md"), "utf8") : "";
  for (const entry of marketplace.plugins) {
    if (!entry.name || !entry.source) {
      problems.push("marketplace.json: every plugin needs a name and a source.");
      continue;
    }
    if (typeof entry.source !== "string") {
      problems.push(...checkPin(root, entry));
      continue;
    }
    if (!entry.source.startsWith("./")) continue; // an outside plugin: pinned by commit elsewhere
    const manifestPath = `${entry.source.slice(2)}/.claude-plugin/plugin.json`;
    const manifest = readJson(root, manifestPath, problems);
    if (!manifest) continue;
    if (manifest.name !== entry.name) problems.push(`${manifestPath}: name "${manifest.name}" differs from the marketplace entry "${entry.name}".`);
    if (typeof manifest.version !== "string" || !SEMVER.test(manifest.version)) {
      problems.push(`${manifestPath}: version must look like 1.2.3.`);
    } else if (!new RegExp(`^## ${manifest.version.replace(/\./g, "\\.")}(?:\\s|$)`, "m").test(changelog)) {
      problems.push(`CHANGELOG.md: no entry for version ${manifest.version} (add "## ${manifest.version}").`);
    }
    problems.push(...checkReadmeVersion(root, manifest.version));
  }
  return problems;
}

/** The "Status: ... (version X)" line of the README must name the released version. */
function checkReadmeVersion(root, version) {
  if (!existsSync(join(root, "README.md"))) return [];
  const found = readFileSync(join(root, "README.md"), "utf8").match(/Status:[^\n]*?\(version (\d+\.\d+\.\d+)\)/);
  if (!found || found[1] === version) return [];
  return [`README.md: the status line says version ${found[1]}, but plugin.json says ${version}.`];
}

function pluginFolders(root, subfolder) {
  const base = join(root, "plugins");
  if (!existsSync(base)) return [];
  return readdirSync(base, { withFileTypes: true })
    .filter((e) => e.isDirectory() && existsSync(join(base, e.name, subfolder)))
    .map((e) => `plugins/${e.name}/${subfolder}`);
}

const colonProblems = (path, text) => unquotedColonKeys(text).map((key) => `${path}: put "${key}" in quotes; its value holds ": ", which YAML cannot read unquoted.`);

/** Every agent file: name, description, model, and the rules that keep helpers from costing more than they should. */
export function checkAgents(root) {
  const problems = [];
  const facts = readPlatformFacts(join(root, FACTS_PATH));
  const models = new Set(facts?.modelAliases ?? ["opus", "sonnet", "haiku", "fable", "inherit"]);
  const efforts = new Set(facts?.effortLevels ?? ["low", "medium", "high", "xhigh", "max"]);
  for (const folder of pluginFolders(root, "agents")) {
    for (const file of readdirSync(join(root, folder)).filter((f) => f.endsWith(".md"))) {
      const path = `${folder}/${file}`;
      const text = readFileSync(join(root, path), "utf8");
      problems.push(...colonProblems(path, text));
      const data = parseFrontmatter(text);
      if (!data) {
        problems.push(`${path}: no front matter (the --- block at the top).`);
        continue;
      }
      if (!data.name) problems.push(`${path}: name is missing.`);
      else if (data.name !== file.replace(/\.md$/, "")) problems.push(`${path}: name "${data.name}" must match the file name.`);
      if (!data.description) problems.push(`${path}: description is missing.`);
      else {
        if (!data.description.includes(ASK_PHRASE)) problems.push(`${path}: the description must contain "${ASK_PHRASE}" so Claude does not start helpers by itself.`);
        if (data.description.length > DESCRIPTION_MAX) problems.push(`${path}: description is longer than ${DESCRIPTION_MAX} characters.`);
      }
      if (!data.model) problems.push(`${path}: model is missing (use opus, sonnet, haiku, fable or inherit).`);
      else if (!models.has(data.model) && !/^claude-/.test(data.model)) problems.push(`${path}: unknown model "${data.model}".`);
      if (data.effort && !efforts.has(data.effort)) problems.push(`${path}: unknown effort "${data.effort}" (the facts file lists ${[...efforts].join(", ")}).`);
      if (!(data.disallowedTools ?? "").split(",").map((s) => s.trim()).includes("Agent")) {
        problems.push(`${path}: disallowedTools must include Agent, so a helper cannot start more helpers.`);
      }
      for (const field of IGNORED_AGENT_FIELDS) {
        if (field in data) problems.push(`${path}: "${field}" is ignored for agents that come from a plugin; remove it.`);
      }
    }
  }
  return problems;
}

/** Every skill: the folder name equals the skill name, and the description is there and not too long. */
export function checkSkills(root) {
  const problems = [];
  for (const folder of pluginFolders(root, "skills")) {
    for (const entry of readdirSync(join(root, folder), { withFileTypes: true }).filter((e) => e.isDirectory())) {
      const path = `${folder}/${entry.name}/SKILL.md`;
      if (!existsSync(join(root, path))) {
        problems.push(`${path}: the file is missing.`);
        continue;
      }
      const text = readFileSync(join(root, path), "utf8");
      problems.push(...colonProblems(path, text));
      const data = parseFrontmatter(text);
      if (!data) problems.push(`${path}: no front matter.`);
      else {
        if (data.name !== entry.name) problems.push(`${path}: name "${data.name ?? ""}" must equal the folder name "${entry.name}".`);
        if (!data.description) problems.push(`${path}: description is missing.`);
        else if (data.description.length > DESCRIPTION_MAX) problems.push(`${path}: description is longer than ${DESCRIPTION_MAX} characters.`);
      }
    }
  }
  return problems;
}

/** Hook files: wrapped in a "hooks" key, every command uses the plugin folder variable, every script exists. */
export function checkHooks(root) {
  const problems = [];
  for (const folder of pluginFolders(root, "hooks")) {
    const path = `${folder}/hooks.json`;
    const config = readJson(root, path, problems);
    if (!config) continue;
    if (typeof config.hooks !== "object" || config.hooks === null) {
      problems.push(`${path}: the events must be inside a top-level "hooks" key.`);
      continue;
    }
    const pluginRoot = resolve(root, folder, "..");
    for (const [event, groups] of Object.entries(config.hooks)) {
      for (const group of groups) {
        for (const hook of group.hooks ?? []) {
          if (hook.type !== "command") continue;
          // The script may be inside the command (shell form) or in the argument list (exec form)
          const command = [hook.command ?? "", ...(hook.args ?? [])].join(" ");
          if (!command.includes("${CLAUDE_PLUGIN_ROOT}")) problems.push(`${path}: the ${event} command must use \${CLAUDE_PLUGIN_ROOT}.`);
          const script = /\$\{CLAUDE_PLUGIN_ROOT\}"?\/([\w./-]+)/.exec(command)?.[1];
          if (script && !existsSync(join(pluginRoot, script))) problems.push(`${path}: the script ${script} does not exist.`);
        }
      }
    }
  }
  return problems;
}

/** The notes on Claude Code and its models are a valid file. (How old they are is reported by the weekly freshness check.) */
export function checkPlatformFacts(root) {
  try {
    const facts = readPlatformFacts(join(root, FACTS_PATH));
    return facts ? factsProblems(facts) : [];
  } catch (error) {
    return [error.message];
  }
}

/** docs/MODELS.md, the one table people read, must say what the agent files really use. */
export function checkModels(root) {
  const agents = pluginFolders(root, "agents").flatMap((folder) =>
    readdirSync(join(root, folder))
      .filter((f) => f.endsWith(".md"))
      .map((f) => parseFrontmatter(readFileSync(join(root, folder, f), "utf8")))
      .filter(Boolean),
  );
  if (agents.length === 0) return [];
  const path = "docs/MODELS.md";
  if (!existsSync(join(root, path))) return [`${path}: the file is missing (it lists each helper's model).`];
  const rows = new Map(
    readFileSync(join(root, path), "utf8")
      .split("\n")
      .filter((l) => l.startsWith("|"))
      .map((l) => l.split("|").slice(1, -1).map((c) => c.trim()))
      .filter((cells) => cells.length >= 4)
      .map(([name, model, effort, turns]) => [name, { model, effort, maxTurns: turns }]),
  );
  const problems = [];
  for (const agent of agents) {
    const row = rows.get(agent.name);
    if (!row) problems.push(`${path}: no row for the helper "${agent.name}".`);
    else {
      for (const key of ["model", "effort", "maxTurns"]) {
        if ((agent[key] ?? "") !== row[key]) problems.push(`${path}: ${agent.name} ${key} is "${row[key]}" in the table and "${agent[key] ?? ""}" in the agent file.`);
      }
    }
  }
  return problems;
}

/** Nothing personal or machine-specific in the repository (this repository is public). */
export function checkPrivacy(root, privateWords = []) {
  const problems = [];
  for (const file of listFiles(root).filter((f) => TEXT_FILE.test(f) && f !== "LICENSE")) {
    const lines = readFileSync(join(root, file), "utf8").split("\n");
    lines.forEach((line, index) => {
      for (const { name, pattern } of PERSONAL_PATTERNS) {
        if (pattern.test(line)) problems.push(`${file}:${index + 1}: contains ${name}.`);
      }
      for (const word of privateWords) {
        if (line.toLowerCase().includes(word.toLowerCase())) problems.push(`${file}:${index + 1}: contains a word from your private-words list.`);
      }
    });
  }
  return problems;
}

// Templates that are copies of files this repository uses and tests: they must not drift apart
const COPIES = [
  ["scripts/git-rules.mjs", "plugins/catkit/templates/project/scripts/git-rules.mjs"],
  [".githooks/env.sh", "plugins/catkit/templates/project/githooks/env.sh"],
  [".githooks/commit-msg", "plugins/catkit/templates/project/githooks/commit-msg"],
];

export function checkCopies(root) {
  const read = (path) => readFileSync(join(root, path), "utf8").replace(/\r\n/g, "\n");
  return COPIES.filter(([from, to]) => existsSync(join(root, from)) && existsSync(join(root, to)) && read(from) !== read(to)).map(
    ([from, to]) => `${to}: differs from ${from}. Copy the file again.`,
  );
}

/** A file inside the plugin that Git ignores would never be published: the installed kit would be missing it. */
export function checkIgnored(root) {
  if (!existsSync(join(root, ".git")) || !existsSync(join(root, "plugins"))) return [];
  const ignored = execFileSync("git", ["ls-files", "--others", "--ignored", "--exclude-standard", "-z", "--", "plugins"], { cwd: root, encoding: "utf8" });
  return ignored
    .split("\0")
    .filter((f) => f && !/(^|\/)(\.DS_Store|node_modules\/)/.test(f))
    .map((f) => `${f}: Git ignores this file, so it would be missing from the installed kit. Rename it or change .gitignore.`);
}

/** Every /catkit:<name> written in a document must be a command that exists. */
export function checkCommandNames(root) {
  const names = new Set(pluginFolders(root, "skills").flatMap((folder) => readdirSync(join(root, folder))));
  if (names.size === 0) return [];
  const problems = [];
  for (const file of listFiles(root).filter((f) => f.endsWith(".md") && f !== "CHANGELOG.md")) { // the changelog keeps old names as history
    for (const match of readFileSync(join(root, file), "utf8").matchAll(/\/catkit:([a-z][a-z-]*)/g)) {
      if (!names.has(match[1])) problems.push(`${file}: "/catkit:${match[1]}" is not a command of the kit.`);
    }
  }
  return [...new Set(problems)];
}

/** Relative links in the Markdown files must point at files that exist. */
export function checkLinks(root) {
  const problems = [];
  for (const file of listFiles(root).filter((f) => f.endsWith(".md"))) {
    const text = readFileSync(join(root, file), "utf8").replace(/```[\s\S]*?```/g, "");
    for (const match of text.matchAll(/\]\(([^)\s]+)\)/g)) {
      const target = match[1];
      if (/^(?:[a-z]+:|#)/i.test(target)) continue;
      const path = decodeURIComponent(target.split("#")[0]);
      if (path && !existsSync(resolve(root, dirname(file), path))) problems.push(`${file}: the link "${target}" points at a file that does not exist.`);
    }
  }
  return problems;
}

function readPrivateWords(root) {
  const path = join(root, "private-words.local.txt");
  if (!existsSync(path)) return [];
  return readFileSync(path, "utf8").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
}

/** Runs every check; returns the list of problems. */
export function checkAll(root) {
  return [
    ...checkManifests(root),
    ...checkAgents(root),
    ...checkModels(root),
    ...checkPlatformFacts(root),
    ...checkSkills(root),
    ...checkHooks(root),
    ...checkPrivacy(root, readPrivateWords(root)),
    ...checkCopies(root),
    ...checkIgnored(root),
    ...checkCommandNames(root),
    ...checkLinks(root),
  ];
}

if (isMain(import.meta.url)) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const problems = checkAll(root);
  const current = (path) => (existsSync(join(root, path)) ? readFileSync(join(root, path), "utf8").replace(/\r\n/g, "\n") : "");
  const readme = current("README.md");
  if (withBlock(readme, readmeBlock(root)) !== readme) problems.push("README.md: the command list is missing or out of date (node scripts/build-docs.mjs).");
  if (current("docs/CATALOG.md") !== catalog(root)) problems.push("docs/CATALOG.md is out of date (node scripts/build-docs.mjs).");
  if (problems.length === 0) {
    console.log("check-kit: all checks passed.");
  } else {
    console.error(`check-kit: ${problems.length} problem(s):`);
    for (const problem of problems) console.error(`  - ${problem}`);
    process.exit(1);
  }
}
