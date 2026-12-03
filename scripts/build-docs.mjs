#!/usr/bin/env node
// Writes the parts of the documents that describe the kit's own files, so they cannot go stale: the "All commands" block in
// README.md (between the markers) and docs/CATALOG.md. check-kit fails when they are not current.
//
//   node scripts/build-docs.mjs
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { isMain } from "../plugins/catkit/scripts/lib/hook-io.mjs";
import { parseFrontmatter } from "./lib/frontmatter.mjs";

export const START = "<!-- commands:start (made by scripts/build-docs.mjs; do not edit) -->";
export const END = "<!-- commands:end -->";
const PLUGIN = "plugins/catkit";

const read = (root, path) => readFileSync(join(root, path), "utf8").replace(/\r\n/g, "\n");
const cell = (text) => String(text ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");
const table = (head, rows) => [`| ${head.join(" | ")} |`, `| ${head.map(() => "---").join(" | ")} |`, ...rows.map((r) => `| ${r.map(cell).join(" | ")} |`)].join("\n");

export function skills(root) {
  const base = `${PLUGIN}/skills`;
  if (!existsSync(join(root, base))) return [];
  return readdirSync(join(root, base))
    .filter((name) => existsSync(join(root, base, name, "SKILL.md")))
    .sort()
    .map((name) => {
      const data = parseFrontmatter(read(root, `${base}/${name}/SKILL.md`)) ?? {};
      return { name, description: data.description, hint: data["argument-hint"], manual: data["disable-model-invocation"] === "true" };
    });
}

export function agents(root) {
  const base = `${PLUGIN}/agents`;
  if (!existsSync(join(root, base))) return [];
  return readdirSync(join(root, base))
    .filter((f) => f.endsWith(".md"))
    .sort()
    .map((f) => parseFrontmatter(read(root, `${base}/${f}`)) ?? {});
}

/** The first sentence of the comment at the top of a script: what it is for. */
function purpose(root, path) {
  const comment = [];
  for (const line of read(root, path).split("\n")) {
    if (line.startsWith("#!")) continue;
    if (!line.startsWith("//")) break;
    if (line.trim() === "//") break;
    comment.push(line.replace(/^\/\/\s?/, ""));
  }
  return comment.join(" ").split(/(?<=\.)\s+(?=[A-Z`])/)[0];
}

export function hooks(root) {
  const path = `${PLUGIN}/hooks/hooks.json`;
  if (!existsSync(join(root, path))) return [];
  return Object.entries(JSON.parse(read(root, path)).hooks).flatMap(([event, groups]) =>
    groups.flatMap((group) =>
      group.hooks.map((hook) => {
        const script = /scripts\/([\w.-]+)\.mjs/.exec([hook.command, ...(hook.args ?? [])].join(" "))?.[1];
        return { name: script, event, matcher: group.matcher, blocks: hook.onFailure === "block", purpose: purpose(root, `${PLUGIN}/scripts/${script}.mjs`) };
      }),
    ),
  );
}

function commandRows(root) {
  return skills(root).map((s) => [`\`/catkit:${s.name}${s.hint ? ` ${s.hint}` : ""}\``, s.description, s.manual ? "you type it" : "you, or Claude when it fits"]);
}

export function readmeBlock(root) {
  const list = skills(root);
  const helpers = agents(root);
  return [
    START,
    "<details>",
    `<summary><strong>All commands (${list.length})</strong> and helpers (${helpers.length})</summary>`,
    "",
    table(["Command", "What it does", "Starts when"], commandRows(root)),
    "",
    "**Helpers** (call by name, or pick with `@`; they run only when you ask):",
    "",
    table(["Helper", "Model", "Effort", "What it does"], helpers.map((a) => [`\`catkit:${a.name}\``, a.model, a.effort, a.description])),
    "",
    "</details>",
    END,
  ].join("\n");
}

export function catalog(root) {
  return [
    "# Catalog",
    "",
    "Everything the kit installs, made from the files themselves by `scripts/build-docs.mjs`. Do not edit.",
    "",
    "## Commands",
    "",
    table(["Command", "What it does", "Starts when"], commandRows(root)),
    "",
    "## Helpers",
    "",
    table(["Helper", "Model", "Effort", "Turn limit", "Tools", "What it does"], agents(root).map((a) => [a.name, a.model, a.effort, a.maxTurns, a.tools, a.description])),
    "",
    "## Hooks",
    "",
    table(["Hook", "When", "For", "Blocks if it breaks", "Purpose"], hooks(root).map((h) => [h.name, h.event, h.matcher, h.blocks ? "yes" : "no", h.purpose])),
    "",
  ].join("\n");
}

/** The README with its generated block replaced; null when it has no markers. */
export function withBlock(readme, block) {
  const from = readme.indexOf(START);
  const to = readme.indexOf(END);
  return from < 0 || to < from ? null : readme.slice(0, from) + block + readme.slice(to + END.length);
}

export function build(root) {
  const readme = withBlock(read(root, "README.md"), readmeBlock(root));
  if (readme === null) throw new Error("README.md has no command markers.");
  writeFileSync(join(root, "README.md"), readme);
  writeFileSync(join(root, "docs", "CATALOG.md"), catalog(root));
}

if (isMain(import.meta.url)) {
  build(resolve(dirname(fileURLToPath(import.meta.url)), ".."));
  console.log("Wrote the README command list and docs/CATALOG.md.");
}
