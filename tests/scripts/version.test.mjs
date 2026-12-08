// /catkit:version: reads the installed version, compares it with GitHub's, and says what to do. The network is replaced by a stub.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { compareVersions, entriesSince, installedVersion, report } from "../../plugins/catkit/scripts/version.mjs";

const dirs = [];
after(() => dirs.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

function plugin(version) {
  const dir = mkdtempSync(join(tmpdir(), "catkit-version-"));
  dirs.push(dir);
  mkdirSync(join(dir, ".claude-plugin"));
  writeFileSync(join(dir, ".claude-plugin", "plugin.json"), JSON.stringify({ name: "catkit", version }));
  return dir;
}

const CHANGELOG = "# Changelog\n\nIntro.\n\n## 0.3.0\n\n- Added: c\n\n## 0.2.0\n\n- Added: b\n\n## 0.1.0\n\n- Added: a\n";
const online = (latest) => async (url) => {
  if (url.endsWith("plugin.json")) return JSON.stringify({ version: latest });
  if (url.endsWith("CHANGELOG.md")) return CHANGELOG;
  throw new Error("unexpected " + url);
};

test("versions compare by number, not by text", () => {
  assert.ok(compareVersions("0.9.0", "0.10.0") < 0);
  assert.ok(compareVersions("0.13.0", "0.12.9") > 0);
  assert.equal(compareVersions("1.2.3", "1.2.3"), 0);
});

test("the installed version is read from plugin.json, and a bad one is refused", () => {
  assert.equal(installedVersion(plugin("0.4.0")), "0.4.0");
  assert.throws(() => installedVersion(plugin("latest")), /no version like 1\.2\.3/);
});

test("only the changelog entries newer than the installed version are listed, newest first", () => {
  const entries = entriesSince(CHANGELOG, "0.1.0");
  assert.deepEqual(entries.map((e) => e.version), ["0.3.0", "0.2.0"]);
  assert.match(entries[0].text, /Added: c/);
  assert.deepEqual(entriesSince(CHANGELOG, "0.3.0"), []);
});

test("up to date, behind and ahead each get their own message", async () => {
  assert.match(await report(plugin("0.3.0"), { fetchText: online("0.3.0") }), /you are up to date/);
  const behind = await report(plugin("0.1.0"), { fetchText: online("0.3.0") });
  assert.match(behind, /you are behind/);
  assert.match(behind, /\/plugin marketplace update catkit/);
  assert.match(behind, /## 0\.3\.0[\s\S]*## 0\.2\.0/);
  assert.doesNotMatch(behind, /## 0\.1\.0/);
  assert.match(await report(plugin("0.9.0"), { fetchText: online("0.3.0") }), /development copy/);
});

test("when GitHub cannot be reached, it still gives the installed version and says why", async () => {
  const failing = async () => {
    throw new Error("network down");
  };
  const text = await report(plugin("0.2.0"), { fetchText: failing });
  assert.match(text, /CatKit 0\.2\.0 is installed/);
  assert.match(text, /Could not look up the latest version \(network down\)/);
});

test("a nonsense answer from GitHub is not trusted", async () => {
  const text = await report(plugin("0.2.0"), { fetchText: async () => JSON.stringify({ version: "<html>" }) });
  assert.match(text, /Could not look up the latest version/);
});

test("offline makes no request at all", async () => {
  const never = async () => {
    throw new Error("must not be called");
  };
  const text = await report(plugin("0.2.0"), { offline: true, fetchText: never });
  assert.match(text, /CatKit 0\.2\.0 is installed/);
  assert.match(text, /Offline/);
});

test("the command runs the script, and says it changes nothing and sends nothing about the owner", () => {
  const skill = readFileSync(fileURLToPath(new URL("../../plugins/catkit/skills/version/SKILL.md", import.meta.url)), "utf8");
  assert.match(skill, /disable-model-invocation: true/);
  assert.match(skill, /scripts\/version\.mjs/);
  assert.match(skill, /sends nothing about the owner/);
});
