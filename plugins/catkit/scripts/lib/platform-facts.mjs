// What CatKit assumes about Claude Code and its models, kept in references/platform-facts.json. The file carries the date it
// was last checked against the documentation, so a script can say when it is time to check again.
import { existsSync, readFileSync } from "node:fs";

export const FACTS_PATH = "plugins/catkit/references/platform-facts.json";
const DAY = 86_400_000;

/** The facts, or null when the file is missing; throws a clear message when it is not valid. */
export function readPlatformFacts(path) {
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new Error(`${path}: not valid JSON (${error.message}).`);
  }
}

/** Problems with the file itself: the fields every reader needs. */
export function factsProblems(facts, path = FACTS_PATH) {
  const problems = [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(facts.verified ?? "")) problems.push(`${path}: "verified" must be a date like 2026-12-07.`);
  if (!Number.isInteger(facts.reviewEveryDays) || facts.reviewEveryDays < 1) problems.push(`${path}: "reviewEveryDays" must be a whole number of days.`);
  for (const key of ["modelAliases", "effortLevels", "sources"]) {
    if (!Array.isArray(facts[key]) || facts[key].length === 0) problems.push(`${path}: "${key}" must be a list with at least one entry.`);
  }
  return problems;
}

/** A sentence when the facts are older than their review period, otherwise null. */
export function staleFactsMessage(facts, now = new Date()) {
  const age = Math.floor((now - new Date(facts.verified)) / DAY);
  if (!(age > facts.reviewEveryDays)) return null;
  return `CatKit's notes on Claude Code and its models were checked ${age} days ago (review every ${facts.reviewEveryDays}); run /catkit:whats-new`;
}
