import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import {
  checkAgents,
  checkAll,
  checkCopies,
  checkHooks,
  checkIgnored,
  checkLinks,
  checkManifests,
  checkModels,
  checkPrivacy,
  checkSkills,
  parseFrontmatter,
} from "./check-kit.mjs";

// A minimal kit that passes every check; each test breaks one thing in it
const FILES = {
  ".claude-plugin/marketplace.json": JSON.stringify({
    name: "demo",
    owner: { name: "Someone" },
    plugins: [{ name: "demo", source: "./plugins/demo" }],
  }),
  "plugins/demo/.claude-plugin/plugin.json": JSON.stringify({ name: "demo", version: "1.2.3" }),
  "CHANGELOG.md": "# Changelog\n\n## 1.2.3\n\n- first\n",
  "README.md": "# Demo\n\nSee [the changelog](CHANGELOG.md#top).\n",
  "plugins/demo/agents/reviewer.md":
    "---\nname: reviewer\ndescription: Reviews changes. Only when the owner asks.\nmodel: opus\neffort: high\nmaxTurns: 60\ndisallowedTools: Agent, Edit\n---\nBody\n",
  "docs/MODELS.md": "| Helper | Model | Effort | Turns |\n| --- | --- | --- | --- |\n| reviewer | opus | high | 60 |\n",
  "plugins/demo/skills/hello/SKILL.md": "---\nname: hello\ndescription: Says hello.\n---\nBody\n",
  "plugins/demo/hooks/hooks.json": JSON.stringify({
    hooks: {
      PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: 'node "${CLAUDE_PLUGIN_ROOT}/scripts/guard.mjs"' }] }],
    },
  }),
  "plugins/demo/scripts/guard.mjs": "// guard\n",
};

function makeKit(overrides = {}) {
  const root = mkdtempSync(join(tmpdir(), "check-kit-"));
  for (const [path, content] of Object.entries({ ...FILES, ...overrides })) {
    if (content === null) continue;
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  return root;
}

function withKit(overrides, run) {
  const root = makeKit(overrides);
  try {
    return run(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test("a good kit has no problems", () => {
  withKit({}, (root) => assert.deepEqual(checkAll(root), []));
});

test("reads front matter", () => {
  assert.deepEqual(parseFrontmatter('---\nname: x\ndescription: "A: b"\n---\nbody'), { name: "x", description: "A: b" });
  assert.equal(parseFrontmatter("no front matter"), null);
});

test("refuses a reserved or claude- marketplace name and a missing owner", () => {
  for (const name of ["claude-tools", "anthropic-plugins", "claudeai-x", "bad name"]) {
    const manifest = JSON.stringify({ name, owner: { name: "S" }, plugins: [{ name: "demo", source: "./plugins/demo" }] });
    withKit({ ".claude-plugin/marketplace.json": manifest }, (root) => assert.notDeepEqual(checkManifests(root), [], name));
  }
  const noOwner = JSON.stringify({ name: "demo", plugins: [{ name: "demo", source: "./plugins/demo" }] });
  withKit({ ".claude-plugin/marketplace.json": noOwner }, (root) => assert.match(checkManifests(root).join(" "), /owner/));
});

test("refuses a plugin whose name or version is wrong, or whose version has no changelog entry", () => {
  withKit({ "plugins/demo/.claude-plugin/plugin.json": JSON.stringify({ name: "other", version: "1.2.3" }) }, (root) =>
    assert.match(checkManifests(root).join(" "), /differs/),
  );
  withKit({ "plugins/demo/.claude-plugin/plugin.json": JSON.stringify({ name: "demo", version: "one" }) }, (root) =>
    assert.match(checkManifests(root).join(" "), /version must look like/),
  );
  withKit({ "CHANGELOG.md": "# Changelog\n\n## 9.9.9\n" }, (root) => assert.match(checkManifests(root).join(" "), /no entry for version 1\.2\.3/));
});

test("refuses an agent without the ask phrase, a bad model, no Agent block, or an ignored field", () => {
  const agent = (front) => ({ "plugins/demo/agents/reviewer.md": `---\n${front}\n---\nBody\n` });
  const ok = "name: reviewer\ndescription: Reviews. Only when the owner asks.\nmodel: opus\ndisallowedTools: Agent";
  withKit(agent(ok), (root) => assert.deepEqual(checkAgents(root), []));
  withKit(agent(ok.replace("Only when the owner asks.", "Use often.")), (root) => assert.match(checkAgents(root).join(" "), /Only when the owner asks/));
  withKit(agent(ok.replace("model: opus", "model: gpt")), (root) => assert.match(checkAgents(root).join(" "), /unknown model/));
  withKit(agent(ok.replace("disallowedTools: Agent", "disallowedTools: Edit")), (root) => assert.match(checkAgents(root).join(" "), /disallowedTools/));
  withKit(agent(`${ok}\npermissionMode: auto`), (root) => assert.match(checkAgents(root).join(" "), /ignored/));
  withKit(agent(ok.replace("name: reviewer", "name: other")), (root) => assert.match(checkAgents(root).join(" "), /match the file name/));
});

test("refuses a skill whose name differs from its folder or has no description", () => {
  withKit({ "plugins/demo/skills/hello/SKILL.md": "---\nname: hi\ndescription: x\n---\n" }, (root) =>
    assert.match(checkSkills(root).join(" "), /equal the folder name/),
  );
  withKit({ "plugins/demo/skills/hello/SKILL.md": "---\nname: hello\n---\n" }, (root) => assert.match(checkSkills(root).join(" "), /description is missing/));
});

test("refuses an unquoted colon in front matter and accepts a quoted one", () => {
  const skill = (description) => ({ "plugins/demo/skills/hello/SKILL.md": `---\nname: hello\ndescription: ${description}\n---\n` });
  withKit(skill("Checks this: that"), (root) => assert.match(checkSkills(root).join(" "), /put "description" in quotes/));
  for (const fine of ['"Checks this: that"', "Runs /demo:hello", "Checks this"])
    withKit(skill(fine), (root) => assert.doesNotMatch(checkSkills(root).join(" "), /in quotes/));
});

test("refuses hook files without the hooks key, the plugin variable or the script", () => {
  withKit({ "plugins/demo/hooks/hooks.json": JSON.stringify({ PreToolUse: [] }) }, (root) => assert.match(checkHooks(root).join(" "), /top-level "hooks" key/));
  const noVariable = { hooks: { PreToolUse: [{ hooks: [{ type: "command", command: "node scripts/guard.mjs" }] }] } };
  withKit({ "plugins/demo/hooks/hooks.json": JSON.stringify(noVariable) }, (root) => assert.match(checkHooks(root).join(" "), /CLAUDE_PLUGIN_ROOT/));
  withKit({ "plugins/demo/scripts/guard.mjs": null }, (root) => assert.match(checkHooks(root).join(" "), /does not exist/));
});

test("finds personal details, built at run time so this file stays clean", () => {
  const machinePath = ["", "Users", "carol", "project"].join("/");
  const volume = ["", "Volumes", "disk"].join("/");
  const windowsPath = ["C:", "Users", "Carol", "project"].join("\\");
  const email = ["someone", "mail.test"].join("@");
  for (const bad of [machinePath, volume, windowsPath, email]) {
    withKit({ "docs.md": `Look at ${bad} for it.\n` }, (root) => assert.notDeepEqual(checkPrivacy(root), [], bad));
  }
  const fine = [["", "Users", "you", "project"].join("/"), ["someone", "example.com"].join("@")];
  for (const ok of fine) withKit({ "docs.md": `Use ${ok} here.\n` }, (root) => assert.deepEqual(checkPrivacy(root), [], ok));
});

test("finds a word from the private-words list, in any letter case", () => {
  withKit({ "docs.md": "Written for Acmecorp staff.\n" }, (root) => {
    assert.deepEqual(checkPrivacy(root, []), []);
    assert.match(checkPrivacy(root, ["acmecorp"]).join(" "), /private-words/);
  });
});

test("finds a link to a file that does not exist, and ignores links in code blocks and outside links", () => {
  withKit({ "README.md": "See [gone](missing.md) and [web](https://example.com) and [top](#top).\n\n```\n[x](nothing.md)\n```\n" }, (root) => {
    const problems = checkLinks(root);
    assert.equal(problems.length, 1);
    assert.match(problems[0], /missing\.md/);
  });
});

test("the model table must match the helper files", () => {
  withKit({ "docs/MODELS.md": "| reviewer | sonnet | high | 60 |\n" }, (root) => assert.match(checkModels(root).join(" "), /model is "sonnet"/));
  withKit({ "docs/MODELS.md": "| someone | opus | high | 60 |\n" }, (root) => assert.match(checkModels(root).join(" "), /no row for the helper/));
  withKit({ "docs/MODELS.md": null }, (root) => assert.match(checkModels(root).join(" "), /missing/));
});

test("finds a plugin file that Git would leave out of the published kit", () => {
  withKit({ ".gitignore": "*.local.md\n", "plugins/demo/templates/LOG.local.md": "x\n" }, (root) => {
    execFileSync("git", ["init", "-q"], { cwd: root });
    assert.match(checkIgnored(root).join(" "), /LOG\.local\.md: Git ignores/);
  });
  withKit({ ".gitignore": "*.local.md\n" }, (root) => {
    execFileSync("git", ["init", "-q"], { cwd: root });
    assert.deepEqual(checkIgnored(root), []);
  });
});

test("a template copy that drifted from its original is reported", () => {
  const files = { "scripts/git-rules.mjs": "a\n", "plugins/catkit/templates/project/scripts/git-rules.mjs": "a\r\n" };
  withKit(files, (root) => assert.deepEqual(checkCopies(root), []));
  withKit({ ...files, "scripts/git-rules.mjs": "b\n" }, (root) => assert.match(checkCopies(root).join(" "), /differs from/));
});

test("saved benchmark runs are not scanned: they never leave the computer", () => {
  withKit({ "benchmark/.runs/x/results.json": `{"by": "someone${"@"}company.test"}` }, (root) => {
    assert.deepEqual(checkPrivacy(root), []);
  });
  withKit({ "benchmark/results.json": `{"by": "someone${"@"}company.test"}` }, (root) => {
    assert.notDeepEqual(checkPrivacy(root), []);
  });
});
