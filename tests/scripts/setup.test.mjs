// setup-project on real temporary projects: what it creates, that it never overwrites, and that what it creates works.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { checkPrivacy } from "../../scripts/check-kit.mjs";
import { readFacts } from "../../plugins/catkit/scripts/lib/facts.mjs";
import { detectStack, main, STACKS } from "../../plugins/catkit/scripts/setup-project.mjs";

const dirs = [];
after(() => dirs.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

function project(files = {}, { commit = false } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "catkit-setup-"));
  dirs.push(dir);
  const git = (...args) => execFileSync("git", ["-c", "user.name=T", "-c", "user.email=t@example.com", ...args], { cwd: dir, encoding: "utf8" }).trim();
  const write = (path, text) => {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  };
  git("init", "-q", "-b", "main");
  for (const [path, text] of Object.entries(files)) write(path, text);
  if (commit) {
    git("add", ".");
    git("commit", "-q", "-m", "old style message");
  }
  const run = (...argv) => {
    let output = "";
    const status = main(argv, dir, (t) => (output += t));
    return { status, output };
  };
  const read = (path) => readFileSync(join(dir, path), "utf8");
  return { dir, git, write, read, run };
}

const WEB = {
  "package.json": JSON.stringify({ name: "demo", type: "module", scripts: { lint: "node --check a.js", "check-types": "node --check a.js", test: "node --test" } }),
  "pnpm-lock.yaml": "lockfileVersion: '9.0'\n",
  "a.js": "export const a = 1;\n",
};

test("knows the stack from the files", () => {
  assert.equal(detectStack(project(WEB).dir), "web");
  assert.equal(detectStack(project({ "pyproject.toml": "[project]\n" }).dir), "python");
  assert.equal(detectStack(project({ "settings.gradle.kts": "" }).dir), "android");
  assert.equal(detectStack(project({ "Assets/a.txt": "", "ProjectSettings/b.txt": "" }).dir), "unity");
  const unknown = project();
  assert.equal(detectStack(unknown.dir), null);
  assert.equal(unknown.run().status, 2);
});

test("without --apply it only shows the plan", () => {
  const p = project(WEB);
  const { status, output } = p.run();
  assert.equal(status, 0);
  assert.match(output, /Nothing was written/);
  assert.equal(existsSync(join(p.dir, "CLAUDE.md")), false);
});

test("sets up a web project with the commands it really has, leaving no placeholder", () => {
  const p = project(WEB, { commit: true });
  assert.equal(p.run("--apply", "--name", "Demo", "--purpose", "A demo.").status, 0);
  const facts = readFacts(p.dir);
  assert.equal(facts.test, "pnpm run test");
  assert.equal(facts.types, "pnpm run check-types");
  assert.equal(facts.build, undefined);
  assert.match(facts["commit-format-from"], /^[0-9a-f]{40}/);
  const ci = p.read(".github/workflows/ci.yml");
  assert.match(ci, /pnpm install --frozen-lockfile[\s\S]*pnpm run test[\s\S]*ci-required/);
  assert.ok(!ci.includes("pnpm run build"));
  for (const file of ["CLAUDE.md", ".gitleaks.toml", ".githooks/pre-push", ".github/workflows/ci.yml"]) assert.ok(!/\{\{[A-Z_]+\}\}/.test(p.read(file)), file);
  assert.deepEqual(checkPrivacy(p.dir), []);
  assert.equal(JSON.parse(p.read(".claude/settings.json")).permissions.deny.includes("Bash(git push)"), true);
});

test("running it again changes nothing", () => {
  const p = project(WEB);
  p.run("--apply", "--name", "Demo");
  const before = p.read("CLAUDE.md") + p.read(".gitignore");
  const again = p.run("--apply", "--name", "Demo").output;
  assert.ok(!/PROPOSE|create |add lines/.test(again), again);
  assert.equal(p.read("CLAUDE.md") + p.read(".gitignore"), before);
});

test("never overwrites: clashing files get a proposal, ignore files only gain missing lines", () => {
  const p = project({ ...WEB, "CLAUDE.md": "# mine\n", ".gitignore": "node_modules/\nmine.txt", ".github/workflows/ci.yml": "name: mine\n" });
  const { output } = p.run("--apply");
  assert.match(output, /PROPOSE +CLAUDE\.md\.catkit-proposed/);
  assert.equal(p.read("CLAUDE.md"), "# mine\n");
  assert.equal(p.read(".github/workflows/ci.yml"), "name: mine\n");
  assert.ok(existsSync(join(p.dir, "CLAUDE.md.catkit-proposed")));
  const ignore = p.read(".gitignore");
  assert.ok(ignore.startsWith("node_modules/\nmine.txt\n"));
  assert.match(ignore, /# Added by CatKit[\s\S]*\.env/);
  assert.equal(ignore.split("\n").filter((l) => l === "node_modules/").length, 1);
});

test("a husky project keeps husky: the hooks are only proposed", () => {
  const p = project({ ...WEB, ".husky/pre-push": "pnpm test\n" });
  const { output } = p.run("--apply");
  assert.match(output, /uses husky/);
  assert.equal(existsSync(join(p.dir, ".githooks", "pre-commit")), false);
  assert.ok(existsSync(join(p.dir, ".githooks", "pre-commit.catkit-proposed")));
  assert.equal(existsSync(join(p.dir, "scripts", "setup-hooks.mjs")), false);
});

test("every stack sets up, and a web project without tests fails its CI on purpose", () => {
  for (const stack of STACKS) {
    const p = project();
    const { status, output } = p.run("--stack", stack, "--apply");
    assert.equal(status, 0, stack);
    const ci = p.read(".github/workflows/ci.yml");
    assert.match(ci, /\n {2}verify:[\s\S]*\n {2}ci-required:/, stack);
    assert.ok(!/\{\{[A-Z_]+\}\}/.test(ci), stack);
    assert.ok(readdirSync(join(p.dir, "docs", "dev")).includes("RISK-CHECKS.md"));
    if (stack === "web") assert.match(ci, /There is no test script/);
    if (stack === "unity") assert.match(output, /not been tried/);
  }
});

test("the Git rules and hooks it installs work in the new project", () => {
  const p = project(WEB);
  p.run("--apply");
  const rules = (title) => spawnSync(process.execPath, ["scripts/git-rules.mjs", "--title", title], { cwd: p.dir }).status;
  assert.equal(rules("update stuff"), 1);
  assert.equal(rules("feat(app): add a thing"), 0);
  assert.equal(spawnSync(process.execPath, ["scripts/setup-hooks.mjs"], { cwd: p.dir }).status, 0);
  assert.equal(p.git("config", "core.hooksPath"), ".githooks");
});

const hasTools = spawnSync("gitleaks", ["version"]).status === 0 && process.platform !== "win32";
test("a real commit goes through the installed hooks", { skip: !hasTools && "needs gitleaks and a Unix shell" }, () => {
  const p = project(WEB);
  p.run("--apply");
  spawnSync(process.execPath, ["scripts/setup-hooks.mjs"], { cwd: p.dir });
  const commit = (message) => spawnSync("git", ["-c", "user.name=T", "-c", "user.email=t@example.com", "commit", "-q", "-m", message], { cwd: p.dir, encoding: "utf8" }).status;
  p.git("add", ".");
  assert.notEqual(commit("update stuff"), 0);
  assert.equal(commit("chore: set up the project"), 0);
  p.write("b.js", "export const b = 2;\n");
  p.git("add", ".");
  assert.notEqual(commit("chore: on main again"), 0);
  p.git("switch", "-q", "-c", "feat/x");
  p.write("leak.txt", `t = "${"gh" + "p_"}${"q7Rk2LmXv9TbZ4cWd8YsHn3PfJ6gAe1UoIiq".slice(0, 36)}"\n`);
  p.git("add", ".");
  assert.notEqual(commit("chore: add a file"), 0);
});

test("a document the project keeps elsewhere under docs/ is not created a second time", () => {
  const p = project({ ...WEB, "docs/overview/PLAN.md": "# mine\n", "docs/overview/DECISIONS.md": "# mine\n" });
  const { output } = p.run("--apply");
  assert.match(output, /skip +docs\/PLAN\.md +\(you have docs\/overview\/PLAN\.md\)/);
  assert.equal(existsSync(join(p.dir, "docs", "PLAN.md")), false);
  assert.equal(existsSync(join(p.dir, "docs", "DECISIONS.md")), false);
  assert.ok(existsSync(join(p.dir, "docs", "dev", "RISK-CHECKS.md")));
});

