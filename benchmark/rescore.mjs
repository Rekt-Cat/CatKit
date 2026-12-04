#!/usr/bin/env node
// Judges the saved projects of an earlier benchmark again with today's tests and planted bugs. It runs no Claude session and
// leaves results.json as it was.
//
//   node benchmark/rescore.mjs <results folder>     writes rescored.json there and prints the tables
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { isMain } from "../plugins/catkit/scripts/lib/hook-io.mjs";
import { hiddenCases, judgeLater } from "./lib/judge.mjs";
import { summarize, table } from "./lib/report.mjs";
import { strength } from "./lib/strength.mjs";
import { tempDir } from "./lib/tasks.mjs";
import { keepProject } from "./run.mjs";

export function rescore(folder) {
  const results = JSON.parse(readFileSync(join(folder, "results.json"), "utf8"));
  return results.map((result) => {
    const saved = join(folder, `${result.task}-${result.arm}-${result.run}-project`);
    if (!existsSync(saved)) throw new Error(`No saved project at ${saved}; runs from before projects were kept cannot be scored again.`);
    // judged in a copy, so the saved project stays as the session left it
    const dir = tempDir("again-");
    keepProject(saved, dir);
    try {
      const { missed } = hiddenCases(result.task, dir);
      // the first score was made before the fixed reply; those files are gone, so it stays as recorded
      return { ...result, missed, later: judgeLater(result.task, dir), strength: strength(result.task, dir) };
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
}

if (isMain(import.meta.url)) {
  try {
    const folder = process.argv[2] && resolve(process.argv[2]);
    if (!folder) throw new Error("Give the results folder.");
    const results = rescore(folder);
    writeFileSync(join(folder, "rescored.json"), `${JSON.stringify(results, null, 2)}\n`);
    const byTask = summarize(results.map((r) => ({ ...r, arm: `${r.task} / ${r.arm}` })));
    console.log(`${table(summarize(results))}\n\nTask by task:\n${table(byTask.sort((a, b) => a.arm.localeCompare(b.arm)))}`);
    for (const r of results) {
      console.log(`${r.task} ${r.arm}: later missed ${r.later.missed.length}/${r.later.cases}; planted bugs ${r.strength.caught}/${r.strength.total} (${r.strength.usable} usable tests, ${r.strength.unusable} unusable)`);
      for (const line of r.later.missed) console.log(`    - ${line}`);
    }
  } catch (error) {
    process.stderr.write(`rescore failed: ${error.message}\n`);
    process.exitCode = 2;
  }
}
