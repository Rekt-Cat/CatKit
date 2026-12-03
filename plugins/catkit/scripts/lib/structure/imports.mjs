// Import rules for JavaScript and TypeScript, judged only for imports the change adds: no new cycle, and no import across a
// layer boundary written in the `layers` fact ("src/lib/ !> src/components/"). Only relative paths and the aliases in the
// `import-aliases` fact ("@/ => apps/web/src/") are followed; package imports and `import type` are ignored.
import { posix } from "node:path";
import { factList, matchesEntry } from "../facts.mjs";

const SCRIPT = /\.(ts|tsx|js|jsx|mjs|cjs)$/;
const ENDINGS = ["", ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", "/index.ts", "/index.tsx", "/index.js"];
const IMPORT = /(?:^|\n)\s*(?:import|export)\s+(?!type\s)(?:[^'";]*?\sfrom\s*)?['"]([^'"\n]+)['"]|\b(?:require|import)\(\s*['"]([^'"\n]+)['"]\s*\)/g;

export const specifiers = (text) => [...text.matchAll(IMPORT)].map((m) => m[1] ?? m[2]);

const pairs = (value, arrow) => (value ?? "").split(";").map((e) => e.split(arrow).map((s) => s.trim().replace(/`/g, ""))).filter((p) => p.length === 2 && p[0] && p[1]);

/** The project file an import points at, or null when it is a package or cannot be found. */
export function resolveImport(from, specifier, { aliases, exists }) {
  const alias = aliases.find(([prefix]) => specifier.startsWith(prefix));
  let base;
  if (alias) base = posix.join(alias[1], specifier.slice(alias[0].length));
  else if (specifier.startsWith(".")) base = posix.join(posix.dirname(from), specifier);
  else return null;
  // TypeScript projects may write "./a.js" for a.ts
  const candidates = [base, base.replace(/\.(js|jsx|mjs)$/, "")];
  for (const candidate of candidates) for (const ending of ENDINGS) if (SCRIPT.test(candidate + ending) && exists(candidate + ending)) return candidate + ending;
  return null;
}

function pathBetween(start, goal, next) {
  const queue = [[start]];
  const seen = new Set([start]);
  while (queue.length > 0) {
    const path = queue.shift();
    if (path.at(-1) === goal) return path;
    for (const file of next(path.at(-1))) {
      if (seen.has(file)) continue;
      seen.add(file);
      queue.push([...path, file]);
    }
  }
  return null;
}

export function importRules(files, { facts = {}, read, exists }) {
  const result = { problems: [], warnings: [] };
  const options = { aliases: pairs(facts["import-aliases"], "=>"), exists };
  const layers = pairs(facts.layers, "!>").map(([from, to]) => [from, factList(to)]);
  const targets = (path, text) => specifiers(text).map((s) => resolveImport(path, s, options)).filter(Boolean);
  const cache = new Map();
  const next = (path) => cache.get(path) ?? cache.set(path, targets(path, read(path))).get(path);
  const reported = new Set();
  for (const file of files) {
    if (file.status === "D" || !SCRIPT.test(file.path)) continue;
    const added = new Set(targets(file.path, file.added.join("\n")));
    for (const target of added) {
      for (const [from, forbidden] of layers) {
        if (matchesEntry(file.path, from) && forbidden.some((to) => matchesEntry(target, to))) {
          result.problems.push(`${file.path}: imports ${target}, but the "layers" rule says ${from} must not import it.`);
        }
      }
      const cycle = target === file.path ? null : pathBetween(target, file.path, next);
      const key = cycle && [...cycle].sort().join("|");
      if (cycle && !reported.has(key)) {
        reported.add(key);
        result.problems.push(`The change adds an import cycle: ${[file.path, ...cycle].join(" -> ")}.`);
      }
    }
  }
  return result;
}
