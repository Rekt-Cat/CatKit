// The kit's notes on Claude Code and its models: the file is valid, the agents agree with it, and it is reported when old.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { checkAgents, checkPlatformFacts } from "../../scripts/check-kit.mjs";
import { checkFreshness } from "../../plugins/catkit/scripts/kit-check.mjs";
import { FACTS_PATH, factsProblems, readPlatformFacts, staleFactsMessage } from "../../plugins/catkit/scripts/lib/platform-facts.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const dirs = [];
after(() => dirs.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

const FACTS = { verified: "2026-12-01", reviewEveryDays: 30, modelAliases: ["opus", "sonnet"], effortLevels: ["low", "high"], sources: ["https://example.com/docs"] };
const agent = (model, effort) =>
  `---\nname: helper\ndescription: Helps. Only when the owner asks.\nmodel: ${model}\neffort: ${effort}\nmaxTurns: 5\ndisallowedTools: Agent\n---\nBody\n`;

function kit(files) {
  const dir = mkdtempSync(join(tmpdir(), "catkit-facts-"));
  dirs.push(dir);
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  return dir;
}

test("the kit's own facts file is valid and lists the models and efforts its agents use", () => {
  const facts = readPlatformFacts(join(ROOT, FACTS_PATH));
  assert.deepEqual(factsProblems(facts), []);
  assert.deepEqual(checkPlatformFacts(ROOT), []);
  assert.deepEqual(checkAgents(ROOT), []);
});

test("a facts file with a bad date or an empty list is reported", () => {
  const problems = factsProblems({ ...FACTS, verified: "last week", sources: [] });
  assert.equal(problems.length, 2);
  assert.match(problems.join("\n"), /verified/);
  assert.match(problems.join("\n"), /sources/);
});

test("a file that is not JSON is reported by the check, not thrown", () => {
  const dir = kit({ [FACTS_PATH]: "{ nope" });
  assert.match(checkPlatformFacts(dir)[0], /not valid JSON/);
});

test("an agent with a model or effort the facts do not list is reported; a listed one is not", () => {
  const files = (model, effort) => ({ [FACTS_PATH]: JSON.stringify(FACTS), "plugins/demo/agents/helper.md": agent(model, effort) });
  assert.deepEqual(checkAgents(kit(files("opus", "high"))), []);
  assert.match(checkAgents(kit(files("gpt", "high"))).join("\n"), /unknown model "gpt"/);
  assert.match(checkAgents(kit(files("opus", "turbo"))).join("\n"), /unknown effort "turbo"/);
});

test("facts older than their review period are named, with the command to run", () => {
  assert.equal(staleFactsMessage(FACTS, new Date("2026-12-20")), null);
  assert.match(staleFactsMessage(FACTS, new Date("2027-02-01")), /62 days ago.*\/catkit:whats-new/);
});

test("the weekly freshness check lists old facts and stays quiet about current ones", () => {
  const dir = kit({ "facts.json": JSON.stringify(FACTS) });
  const facts = join(dir, "facts.json");
  assert.deepEqual(checkFreshness(dir, new Date("2026-12-10"), facts).filter((f) => f.includes("whats-new")), []);
  assert.equal(checkFreshness(dir, new Date("2027-03-01"), facts).filter((f) => f.includes("whats-new")).length, 1);
});

test("/catkit:whats-new reads, proposes and waits for a yes before it changes anything", () => {
  const skill = readFileSync(join(ROOT, "plugins/catkit/skills/whats-new/SKILL.md"), "utf8");
  assert.match(skill, /disable-model-invocation: true/);
  assert.match(skill, /platform-facts\.json/);
  assert.match(skill, /changes nothing until the owner says yes/);
  assert.match(skill, /Never send project names, paths or personal details/);
  assert.match(skill, /benchmark run first, never made a default\s+unmeasured/);
});
