# Skills (commands)

A skill is a saved set of instructions you start by typing its name. CatKit's skills start only when you type them, except four that Claude may also load by itself: `close-session` (when you sign
off), `risk-check`, `decision-log` and `what-we-used`.

| Command | What it does |
| ------- | ------------ |
| `/catkit:sharpen <rough idea>` | Reads the project, asks only the questions it cannot answer itself (each with a recommended answer), and writes a detailed brief (no line limit: today's code, numbered requirements, edge cases, design, risks). Changes no project file; after a yes it saves the brief under `.catkit/briefs/` |
| `/catkit:do feature <task>` | **Quick**, the default: a detailed plan without the architect, a risk check, a branch, the code, tests, a Sonnet reviewer, quality gate and a ready commit message. If the change is risky or big it **asks** whether to go full. A big change is built in slices; review rechecks are narrow, and you choose when minor findings are fixed. Never commits |
| `/catkit:do feature full <task>` | The full pipeline: brief, the architect's plan, **your approval**, a branch, the code, tests, an Opus reviewer, documents, quality gate and commit message |
| `/catkit:do fix <bug>` | Root cause first, a failing test, then a small fix on the right `fix/` branch and a review, repeated after a serious finding. It also fixes what is broken in the functions it changes. The main chat does the work; the debugger takes over if the cause stays unclear or two attempts fail |
| `/catkit:do ui <what the UI should do>` | Designs a UI as a mock-up you can react to: asks questions when the prompt is vague or has no UI, lets you pick a direction (or type your own), changes nothing in the project, and saves `design.md` for `/catkit:do feature` to build from |
| `/catkit:setup-project` | Adds the kit's project files (see the [new](guides/03-NEW-PROJECT.md) and [existing project](guides/04-EXISTING-PROJECT.md) guides). Shows the plan first, never overwrites |
| `/catkit:close-session` | Looks at the session (read-only), says what is unverified, tells you whether to resume or hand off, and asks before writing anything. Also starts when you sign off ("thanks, see you tomorrow"). `full` skips straight to saving, still asking before each write |
| `/catkit:do refactor <target>` | Restructures code only when tests cover it, and proves behaviour is unchanged |

For a tiny change, plain chat is cheaper than any pipeline.

## More commands

| Command | What it does |
| ------- | ------------ |
| `/catkit:grill <design>` | A deeper interview for big or risky designs: decisions in order, each with a recommended answer; keeps asking until every decision is settled |
| `/catkit:pre-commit-gate` | Checks, quality gate and secret scan on the current change, then a drafted message. Never commits |
| `/catkit:commit` | Picks the change's files, checks them, writes the title and body, shows both and **commits after your yes**. Never on the default branch; never pushes |
| `/catkit:pr` | Title and description for a pull request, from what the branch adds to the default branch, ready to paste. After an earlier merge only the new work is described. Never pushes or opens it |
| `/catkit:risk-check` | Answers the project's risk checklist (Claude may load it when a risky area changes) |
| `/catkit:threat-model <thing or brief name>` | A plain-words threat model; from a saved brief it reads it, and it saves the model for `/catkit:do feature`. `/catkit:do feature full` runs one by itself over the plan |
| `/catkit:deps-secrets-audit` | Vulnerable dependencies and leaked secrets; report only |
| `/catkit:cost-limits-review` | Free amounts, caps and missing limits per service, and Claude usage |
| `/catkit:decision-log <decision>` | A dated decision entry (Claude may load it) |
| `/catkit:what-we-used` | Updates the tools list with real versions (Claude may load it) |
| `/catkit:explain <topic>` | A full explanation in plain words, with a comparison and an example |
| `/catkit:vet-extension <repo or folder>` | Reads every file of an outside skill or plugin before anything runs |
| `/catkit:set-models [helper model]` | Shows or changes a helper's model in this project |
| `/catkit:settings [setting value]` | Opens a popup with every setting in one place (session notes, helper models, check commands, limits); pick, or type a value |
| `/catkit:update` | Shows what a newer CatKit changed, asks, then updates the plugin (two `claude plugin` commands) and says to restart. Changes nothing in a project |
| `/catkit:version [offline]` | Shows the installed CatKit version, the latest on GitHub, and what newer versions changed |
| `/catkit:whats-new [topic]` | Checks what is new in Claude Code, its models and its token-saving features, and proposes kit changes |
| `/catkit:kit-check` | What this project lacks or changed compared with the kit, and whether `CLAUDE.md` is over 200 lines |
| `/catkit:install-user` | Adds the personal baseline to this computer's user settings, with a backup. Applies to every project |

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
- risk-paths: src/auth/
```

`risk-paths` lists folders that always count as risky. A `model-<helper>` line (written by `/catkit:set-models`) replaces the
pipeline's own choice of model in every kind of run.

Run files go in `.catkit/runs/`, which Git ignores.

## Which runs count as risky

Stored data, permissions, sign-in, secrets, uploads, retries, money, deployment, a new package, a design change, or a folder
in `risk-paths`. Quick, full and fix make their plan in Claude Code's plan mode (read-only) and you approve it there; where plan mode is not possible, for example in a non-interactive run, they plan without it and keep their written stops. A change with UI gets a **UI preview** after the plan is approved and before the build: a mockup with fake data (a private artifact when the tools are there, otherwise a file), revised with your suggestions until you say it is done. Quick (when you decline full for a risky change) and fix (for a security, data, permissions, money or deployment cause) **ask** whether to run a threat model, yes or no; a no is written into the plan you approve. Quick checks this before writing code and again if something bigger appears. If you say no to full, the run
continues as it was, with the Sonnet reviewer. In `fix` and `refactor` the reviewer moves to Opus for these areas. The check is
the model's judgement; no program enforces it.

## How they are tested

The two programs have tests against real Git repositories. The `quick` run of an earlier version (0.8) was tried once in a
real Claude Code 2.1.334 session on macOS, on a tiny throwaway project (conductor on Sonnet, cost about $0.40): it ignored
the run folder, created a `feat/` branch, wrote the code, called the tester and the reviewer, ran the quality gate, wrote
the commit message and committed nothing. `close-session` was tried in two real sessions (Sonnet): "thanks, see you
tomorrow" started it, it ran the read-only look without a permission prompt, reported and asked, and changed no file
(about $0.16); "thanks, now also tell me ..." did not start it. **Not tried yet:** the saving half of `close-session`, the
quick default of 0.9.0 with its risk check and offer of the full run, the full pipeline with its approval stop, `commit`, `pr`,
`refactor` and `sharpen`. The `fix` of 0.10.0 was tried in a few benchmark runs on tiny throwaway projects; its recheck and
its call to the debugger have not happened in one.

## Not built yet

Nothing from the plan is missing among the commands. See the [catalog](CATALOG.md) for the generated list.
