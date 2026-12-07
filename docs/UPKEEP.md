# Keeping a project's documents useful

## Docs index (saves tokens)

`node scripts/docs-index.mjs` writes `docs/INDEX.md`: every document with its headings and line numbers, so Claude reads one
section instead of a whole long file. Once the index exists, the commit hook fails when it is out of date.
`setup-project` copies the script into a project.

## Which documents can go stale

| Kind | Examples | How it stays right |
| ---- | -------- | ------------------ |
| Made by a script | the docs index | cannot be wrong while the commit hook checks it |
| Kept by hand | plan, setup notes | a first-lines header, listed when overdue or when a linked file changed |
| Prompted | decisions, tools list, deltas | `feature` and `close-session` ask; they depend on your yes |
| Only you can see | hosting settings, spending caps | a reminder in the monthly review |

Header for a hand-kept document:

```
Verified: 2026-05-01 · commit abc1234 · mode: manual · review every: 30 days
```

A date shows that a document is old, not that it is wrong.

## Two rhythms

- **Claude Code and model changes:** `references/platform-facts.json` holds what the kit assumes (model names, effort levels, helper settings) and the date it was checked. `check-kit` makes the agent files agree with it, the weekly freshness check says when it is over 30 days old, and `/catkit:whats-new` reads the release notes and documentation, lists what changed and proposes kit changes. It changes nothing until you say yes, and a new model or setting is benchmarked before it becomes a default.
- **Weekly, nearly free:** `/catkit:kit-check freshness` runs a script (no model needed for the check itself). It also warns when `CLAUDE.md`, `.claude/CLAUDE.md` or `AGENTS.md` is over 200 lines (`MAX_CONTEXT_LINES` in [kit-check.mjs](../plugins/catkit/scripts/kit-check.mjs), the size Claude Code's own documentation gives), because they are read in every session. `/catkit:kit-check` shows the same warning. After the
  first run, a session start reminds you when a week passed and the project moved on.
- **Monthly:** the same command, then go through the list and open deltas one at a time, approving each edit.

## Documents that must change with code

In "Project facts":

```
- docs-map: src/auth/ => docs/DECISIONS.md; package.json => docs/TOOLS.md
- risk-paths: src/auth/
```

The quality gate warns when a mapped area changes and its document does not, and fails when the area is a risk path. It
checks that the document changed, not that the change is good. `/catkit:feature` also treats a change in a risk path as risky
([which runs count as risky](SKILLS.md#which-runs-count-as-risky)).

## Before adopting an outside plugin

Read it first (`/catkit:vet-extension`). Then, if it changes how code gets written, run the canary:

```bash
node plugins/catkit/scripts/canary.mjs --with <plugin folder>
```

It runs three small tasks without and with the plugin, judges them with tests Claude never saw and with the quality gate, and
shows cost and output tokens. Each task runs 3 times per side (18 Claude runs); with fewer (`--runs 1`) it gives no verdict,
because one run each cannot tell a worse plugin from bad luck. Even 3 runs only catches obvious damage. It costs usage, a candidate's hooks run on your computer, and three small tasks are weak
evidence: a "worse" result is a reason to stop, an equal one is not a proof of safety.
