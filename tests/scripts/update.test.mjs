// /catkit:update: checks the versions, runs the two plugin commands only on an update that is available, and says what to do
// when it cannot. The network and the claude program are replaced by stubs, so nothing is installed.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { apply, check, COMMANDS, describe, versionFromList } from "../../plugins/catkit/scripts/update.mjs";

const dirs = [];
after(() => dirs.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

function plugin(version) {
  const dir = mkdtempSync(join(tmpdir(), "catkit-update-"));
  dirs.push(dir);
  mkdirSync(join(dir, ".claude-plugin"));
  writeFileSync(join(dir, ".claude-plugin", "plugin.json"), JSON.stringify({ name: "catkit", version }));
  return dir;
}

const CHANGELOG = "# Changelog\n\n## 0.3.0\n\n- Added: c\n\n## 0.2.0\n\n- Added: b\n\n## 0.1.0\n\n- Added: a\n";
const github = (latest) => async (url) => (url.endsWith("plugin.json") ? JSON.stringify({ version: latest }) : CHANGELOG);
const behind = { installed: "0.1.0", latest: "0.3.0", state: "behind" };

function recorder(results = []) {
  const calls = [];
  const run = (args) => {
    calls.push(args.join(" "));
    return results[calls.length - 1] ?? { status: 0, output: "ok", missing: false };
  };
  return { calls, run };
}

test("check says behind, current, ahead or unknown", async () => {
  assert.equal((await check(plugin("0.1.0"), github("0.3.0"))).state, "behind");
  assert.equal((await check(plugin("0.3.0"), github("0.3.0"))).state, "current");
  assert.equal((await check(plugin("0.9.0"), github("0.3.0"))).state, "ahead");
  const failing = async () => {
    throw new Error("network down");
  };
  const unknown = await check(plugin("0.1.0"), failing);
  assert.equal(unknown.state, "unknown");
  assert.match(unknown.error, /network down/);
});

test("the check text lists the commands and the changes since, and changes nothing", async () => {
  const text = await describe(plugin("0.1.0"), behind, github("0.3.0"));
  assert.match(text, /an update is available/);
  assert.match(text, /claude plugin marketplace update catkit/);
  assert.match(text, /claude plugin update catkit@catkit/);
  assert.match(text, /not in any project/);
  assert.match(text, /## 0\.3\.0[\s\S]*## 0\.2\.0/);
  assert.doesNotMatch(text, /## 0\.1\.0/);
  assert.match(await describe(plugin("0.3.0"), { installed: "0.3.0", latest: "0.3.0", state: "current" }, github("0.3.0")), /nothing to update/);
});

test("apply runs the marketplace update, then the plugin update, then reads the new version", () => {
  const { calls, run } = recorder([undefined, undefined, { status: 0, output: JSON.stringify([{ id: "catkit@catkit", version: "0.3.0" }]), missing: false }]);
  const result = apply(behind, run);
  assert.deepEqual(calls.slice(0, 2), COMMANDS.map((args) => args.join(" ")));
  assert.equal(calls[2], "plugin list --json");
  assert.equal(result.ok, true);
  assert.match(result.text, /now shows catkit 0\.3\.0/);
  assert.match(result.text, /Restart Claude Code/);
  assert.match(result.text, /keeps the old version/);
});

test("nothing is run when there is no update or GitHub could not be read", () => {
  for (const state of [
    { installed: "0.3.0", latest: "0.3.0", state: "current" },
    { installed: "0.9.0", latest: "0.3.0", state: "ahead" },
    { installed: "0.1.0", latest: null, state: "unknown", error: "network down" },
  ]) {
    const { calls, run } = recorder();
    apply(state, run);
    assert.deepEqual(calls, [], state.state);
  }
});

test("a failing command stops the update and gives the commands to run by hand", () => {
  const { calls, run } = recorder([{ status: 1, output: "could not reach the marketplace", missing: false }]);
  const result = apply(behind, run);
  assert.equal(calls.length, 1);
  assert.equal(result.ok, false);
  assert.match(result.text, /could not reach the marketplace/);
  assert.match(result.text, /That command failed \(exit 1\)/);
  assert.match(result.text, /claude plugin update catkit@catkit/);
});

test("when the claude program is not on the PATH, it says so and gives the commands instead of failing", () => {
  const { run } = recorder([{ status: null, output: "", missing: true }]);
  const result = apply(behind, run);
  assert.equal(result.ok, false);
  assert.match(result.text, /was not found on this computer's PATH/);
  assert.match(result.text, /claude plugin marketplace update catkit/);
});

test("an unreadable plugin list does not fail an update that worked", () => {
  const { run } = recorder([{ status: 0, output: "", missing: false }, { status: 0, output: "", missing: false }, { status: 0, output: "not json", missing: false }]);
  const result = apply(behind, run);
  assert.equal(result.ok, true);
  assert.match(result.text, /could not be read from the plugin list/);
});

test("the version is found in the plugin list however it is nested, and only for catkit", () => {
  assert.equal(versionFromList(JSON.stringify([{ id: "other@x", version: "9.9.9" }, { id: "catkit@catkit", version: "0.3.0" }])), "0.3.0");
  assert.equal(versionFromList(JSON.stringify({ installed: { plugins: [{ name: "catkit", version: "1.0.0" }] } })), "1.0.0");
  assert.equal(versionFromList(JSON.stringify([{ id: "other@x", version: "9.9.9" }])), null);
  assert.equal(versionFromList("nope"), null);
});

test("the command asks before it updates, never retries another way, and says a restart is needed", () => {
  const skill = readFileSync(fileURLToPath(new URL("../../plugins/catkit/skills/update/SKILL.md", import.meta.url)), "utf8").replace(/\s+/g, " ");
  assert.match(skill, /disable-model-invocation: true/);
  assert.match(skill, /\*\*Ask yes or no\.\*\* Never update without the yes/);
  assert.match(skill, /scripts\/update\.mjs" --apply/);
  assert.match(skill, /do not retry in another way/);
  assert.match(skill, /restart Claude Code/);
  assert.match(skill, /\/catkit:kit-check/);
});
