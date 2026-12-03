# Skills (commands)

A skill is a saved set of instructions you start by typing its name. CatKit's skills start only when you type them, except `close-session`, which may also start when you sign off.

| Command | What it does |
| ------- | ------------ |
| `/catkit:sharpen <rough idea>` | Reads the project, asks only the questions it cannot answer itself (each with a recommended answer, at most two rounds), and writes a short brief. Changes nothing |
| `/catkit:feature <task>` | The full pipeline: brief, the architect's plan, **your approval**, a branch, the code, tests, review, documents, quality gate, and a ready commit message. Never commits |
| `/catkit:feature quick <task>` | A lighter run without the architect, for small safe changes. Switches to the full run if data, permissions, money or deployment are involved |
| `/catkit:feature fix <bug>` | Root cause first with a failing test, then the fix on the right `fix/` branch. The debugger moves to Opus after two failed attempts |
| `/catkit:setup-project` | Adds the kit's project files (see the [new](guides/03-NEW-PROJECT.md) and [existing project](guides/04-EXISTING-PROJECT.md) guides). Shows the plan first, never overwrites |
| `/catkit:close-session` | Looks at the session (read-only), says what is unverified, tells you whether to resume or hand off, and asks before writing anything. Also starts when you sign off ("thanks, see you tomorrow"). `full` skips straight to saving, still asking before each write |
| `/catkit:feature refactor <target>` | Restructures code only when tests cover it, and proves behaviour is unchanged |

For a tiny change, plain chat is cheaper than any pipeline.

## Ending a session

| Situation | Best move |
| --------- | --------- |
| Same task, same computer, chat still healthy | `/rename <task>`, later `claude --resume <task>` |
| Compacted several times, context nearly full, mistakes repeating, another computer, days away, new task | a handoff note and a new chat |

The handoff note is `docs/dev/HANDOFF.md`: next step first, then state, decisions with the rejected option, gotchas, check
commands, open questions, files to read. When a new session starts, `session-info` prints it and says **STALE** if the branch
differs, there are new commits or it is older than 3 days. A tracked note reaches another computer only once committed and
pushed; private details go in `HANDOFF.local.md`. [check-handoff.mjs](../plugins/catkit/scripts/check-handoff.mjs) checks
the note, and [session-state.mjs](../plugins/catkit/scripts/session-state.mjs) is the read-only look.

## Two programs the pipeline uses

- [quality-gate.mjs](../plugins/catkit/scripts/quality-gate.mjs): fails when a change adds a type escape, a silenced checker,
  a skipped, focused or deleted test, a secret-sounding browser variable or a very large file; with `--run` it also runs the
  `types`, `lint` and `test` commands from "Project facts". It reads only what the change adds, so old code does not fail it.
- [pick-fix-branch.mjs](../plugins/catkit/scripts/pick-fix-branch.mjs): lists the unmerged `fix/` branches with their age,
  commits, scopes, bug kinds and files. A branch older than 7 days or with more than 5 commits is outside the limits.

## "Project facts" the pipeline reads

Add them to the project's `CLAUDE.md`; a missing one makes the pipeline ask instead of guessing.

```
## Project facts

- default-branch: main
- types: pnpm check-types
- lint: pnpm lint
- test: pnpm test
- plans-folder: docs/plans
- test-paths: e2e/
- docs-paths: docs/
- model-reviewer: opus
```

Run files go in `.catkit/runs/`, which Git ignores.

## How they are tested

The two programs have tests against real Git repositories. `feature quick` was run once in a real Claude Code 2.1.334
session on macOS, on a tiny throwaway project (conductor on Sonnet, cost about $0.40): it ignored the run folder, created a
`feat/` branch, wrote the code, called the tester and the reviewer, ran the quality gate, wrote the commit message and
committed nothing. `close-session` was tried in two real sessions (Sonnet): "thanks, see you tomorrow" started it, it ran the read-only look
without a permission prompt, reported and asked, and changed no file (about $0.16); "thanks, now also tell me ..." did not
start it. **Not tried yet:** the saving half of `close-session`, the full pipeline with its approval stop, `fix`,
`refactor` and `sharpen`.

## Not built yet

`grill`, `set-models` and the audit skills.
