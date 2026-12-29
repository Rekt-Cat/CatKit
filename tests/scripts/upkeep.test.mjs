// The docs index, document freshness, the docs-impact check, the two file hooks and the outside plugin pins.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { checkManifests } from "../../scripts/check-kit.mjs";
import { formatter } from "../../plugins/catkit/scripts/format-file.mjs";
import { checkFreshness, recordFreshness } from "../../plugins/catkit/scripts/kit-check.mjs";
import { staleDocuments } from "../../plugins/catkit/scripts/lib/freshness.mjs";
import { docsImpact } from "../../plugins/catkit/scripts/quality-gate.mjs";
import { freshnessNudge } from "../../plugins/catkit/scripts/session-info.mjs";
import { warning } from "../../plugins/catkit/scripts/warn-large-write.mjs";
import { buildIndex, headings, isCurrent } from "../../plugins/catkit/templates/project/scripts/docs-index.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const INDEXER = join(ROOT, "plugins", "catkit", "templates", "project", "scripts", "docs-index.mjs");
const dirs = [];
after(() => dirs.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

function project(files = {}) {
  const dir = mkdtempSync(join(tmpdir(), "catkit-upkeep-"));
  dirs.push(dir);
  const git = (...args) => execFileSync("git", ["-c", "user.name=T", "-c", "user.email=t@example.com", ...args], { cwd: dir, encoding: "utf8" }).trim();
  const write = (path, text) => {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  };
  git("init", "-q", "-b", "main");
  for (const [path, text] of Object.entries(files)) write(path, text);
  const commit = () => {
    git("add", "-A");
    git("commit", "-q", "--allow-empty", "-m", "docs: x");
    return git("rev-parse", "--short", "HEAD");
  };
  commit();
  return { dir, git, write, commit };
}

test("the docs index lists headings with line numbers and skips code blocks and private notes", () => {
  const p = project({ "docs/a.md": "# A\n\n## One\n\n```\n# not a heading\n```\n\n#### too deep\n### Two\n", "docs/sub/b.md": "# B\n", "docs/secret.local.md": "# S\n" });
  assert.deepEqual(headings("# A\r\n## B ##\r\n").map((h) => [h.line, h.title]), [[1, "A"], [2, "B"]]);
  const index = buildIndex(p.dir);
  assert.match(index, /## docs\/a\.md \(10 lines\)\n\n- 1: A\n  - 3: One\n    - 10: Two\n/);
  assert.match(index, /docs\/sub\/b\.md/);
  assert.ok(!index.includes("not a heading") && !index.includes("secret"));
});

test("the docs index check fails when a document changed", () => {
  const p = project({ "docs/a.md": "# A\n" });
  const run = (...args) => spawnSync(process.execPath, [INDEXER, ...args], { cwd: p.dir }).status;
  assert.equal(run("--check"), 1);
  assert.equal(run(), 0);
  assert.equal(run("--check"), 0);
  assert.equal(isCurrent(p.dir), true);
  p.write("docs/a.md", "# A\n\n## New\n");
  assert.equal(run("--check"), 1);
});

test("a hand-kept document is stale when overdue or when a file it links to changed", () => {
  const p = project({ "src/a.js": "1\n" });
  const base = p.git("rev-parse", "--short", "HEAD");
  const header = (date) => `# Plan\n\nVerified: ${date} · commit ${base} · mode: manual · review every: 7 days\n\n[code](../src/a.js)\n`;
  p.write("docs/PLAN.md", header("2026-05-09"));
  p.write("docs/free.md", "# no header\n");
  const now = new Date("2026-05-10");
  assert.deepEqual(staleDocuments(p.dir, now), []);
  assert.match(staleDocuments(p.dir, new Date("2026-06-10"))[0].reasons.join(), /review every 7/);
  p.write("src/a.js", "2\n");
  p.commit();
  assert.match(staleDocuments(p.dir, now)[0].reasons.join(), /linked files changed since: src\/a\.js/);
});

test("the light check reports, remembers only in an ignored folder, and nudges a week later after new commits", () => {
  const p = project({ "docs/a.md": "# A\n", "docs/INDEX.md": "old\n" });
  assert.match(checkFreshness(p.dir).join(), /INDEX\.md is out of date/);
  assert.equal(recordFreshness(p.dir), false, "not written where Git would see it");
  p.write(".gitignore", ".catkit/\n");
  const then = new Date(Date.now() - 10 * 86_400_000);
  assert.equal(freshnessNudge(p.dir), null, "silent before the first run");
  assert.equal(recordFreshness(p.dir, then), true);
  p.commit();
  assert.match(freshnessNudge(p.dir), /overdue: 10 days/);
  recordFreshness(p.dir);
  assert.equal(freshnessNudge(p.dir), null);
});

test("code that changes without its document warns, and fails in a risk area", () => {
  const facts = { "docs-map": "src/auth/ => docs/DECISIONS.md; package.json => docs/TOOLS.md", "risk-paths": "src/auth/" };
  const files = (...paths) => paths.map((path) => ({ path, status: "M", added: [] }));
  assert.equal(docsImpact(files("src/auth/a.ts"), facts).problems.length, 1);
  assert.equal(docsImpact(files("package.json"), facts).warnings.length, 1);
  assert.deepEqual(docsImpact(files("src/auth/a.ts", "docs/DECISIONS.md"), facts), { problems: [], warnings: [] });
  assert.deepEqual(docsImpact(files("src/other.ts"), facts), { problems: [], warnings: [] });
  assert.deepEqual(docsImpact(files("src/auth/a.ts"), {}), { problems: [], warnings: [] });
});

test("files are formatted only with the project's own formatter and only inside the project", () => {
  const root = join(tmpdir(), "some-project");
  const yes = () => true;
  assert.match(formatter(root, join(root, "src", "a.ts"), yes)[1][0], /prettier\.cjs$/);
  assert.equal(formatter(root, join(root, "a.py"), () => false)[0], "ruff");
  assert.equal(formatter(root, join(root, "a.ts"), () => false), null);
  assert.equal(formatter(root, join(root, "..", "elsewhere.ts"), yes), null);
  assert.equal(formatter(root, join(root, "a.png"), yes), null);
});

test("large or generated files are pointed out", () => {
  assert.match(warning("/p/node_modules/x/a.js", 10), /built or downloaded/);
  assert.match(warning("C:\\p\\Library\\a.asset", 10), /built or downloaded/);
  assert.match(warning("/p/a.bin", 2 * 1024 * 1024), /Large files/);
  assert.equal(warning("/p/src/builder.ts", 10), null);
});

test("an outside plugin must be pinned to a commit that is written in THIRD-PARTY.md", () => {
  const sha = "a".repeat(40);
  const kit = (source, list) => {
    const p = project({ ".claude-plugin/marketplace.json": JSON.stringify({ name: "demo", owner: { name: "S" }, plugins: [{ name: "x", source }] }), ...(list ? { "docs/THIRD-PARTY.md": list } : {}) });
    return checkManifests(p.dir).join(" ");
  };
  assert.match(kit({ source: "github", repo: "a/b" }), /must be pinned/);
  assert.match(kit({ source: "github", repo: "a/b", sha: "main" }), /must be pinned/);
  assert.match(kit({ source: "github", repo: "a/b", sha }), /record the review/);
  assert.equal(kit({ source: "github", repo: "a/b", sha }, `| x | ${sha} |\n`), "");
});

test("the README status line must name the released version", () => {
  const kit = (readme) => checkManifests(project({
    ".claude-plugin/marketplace.json": JSON.stringify({ name: "demo", owner: { name: "S" }, plugins: [{ name: "x", source: "./plugins/x" }] }),
    "plugins/x/.claude-plugin/plugin.json": JSON.stringify({ name: "x", version: "1.2.3" }),
    "CHANGELOG.md": "## 1.2.3\n",
    "README.md": readme,
  }).dir).join(" ");
  assert.match(kit("> **Status: early (version 1.2.2).** Built."), /says version 1\.2\.2, but plugin\.json says 1\.2\.3/);
  assert.equal(kit("> **Status: early (version 1.2.3).** Built."), "");
  assert.equal(kit("No status line here."), "");
});

test("the real marketplace pins every outside plugin", () => {
  const market = JSON.parse(readFileSync(join(ROOT, ".claude-plugin", "marketplace.json"), "utf8"));
  const outside = market.plugins.filter((p) => typeof p.source !== "string");
  assert.equal(outside.length, 3);
  for (const p of outside) assert.match(p.source.sha, /^[0-9a-f]{40}$/);
  assert.deepEqual(checkManifests(ROOT), []);
});
