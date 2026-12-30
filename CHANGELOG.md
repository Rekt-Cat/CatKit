# Changelog

All notable changes to CatKit. The plugin version is in `plugins/catkit/.claude-plugin/plugin.json`; every release gets an
entry here (`scripts/check-kit.mjs` checks that they match). Read the entry before updating a project.

## 0.20.1

- Added: every plan or brief made by `/catkit:do feature`, `feature full`, `fix` and `refactor` now starts with a paragraph
  "What I understood": what you asked for in plain words close to your own, what must or must not happen, and a short
  "Assumed" line for what the AI guessed. You see it at the approval stop and correct it before any code is written.
  Refactor, which had no written plan, now saves a short `brief.md` with just this paragraph.

## 0.20.0

- Added: a UI rulebook (`references/ui-rules.md`), written the way the engineering rules are: guidelines with a reason for each,
  a floor and not a ceiling, and a way to break a rule with a stated reason. It covers direction, tokens, hierarchy, colour and
  contrast, states, input and accessibility, responsive layouts, copy, a list of generic-UI "tells", and how to review UI.
- Changed: a feature with UI and no design to follow first offers 3 or 4 directions and builds only the one you pick. The
  chosen direction and tokens are saved in `brief.md`; the architect puts them in the plan; the reviewer checks the built UI
  against the rules as well as the mock-up. The direction is asked in the question popup: pick one, or type your own idea or a mix.
- Added: `/catkit:do ui <prompt>` designs a UI only. It asks questions when the prompt is vague or has no UI in it, asks for a
  direction when the project has no design, builds a mock-up for the chosen direction only, changes nothing in the project, and
  saves `design.md` and `mockup.html`. `/catkit:do feature` can then build from them and skips its own preview.
- Changed: the handoff message that `/catkit:close-session` gives for the next chat now comes in two forms: one that starts
  with the command (`/catkit:do feature …`, `do fix`, `do refactor` or `do ui`), because only a message that begins with the
  command starts the pipeline, and a plain one for people who do not want it. The handoff note has a "Start it with:" line.
- Added: at session start a one-line hint about the pipeline when a handoff note is read. The setting `suggest-pipeline`
  (`/catkit:settings`, default on) turns it off. Nothing is ever forced.
- Renamed: one command, `/catkit:do`, replaces `/catkit:feature` and `/catkit:ui`. The first word picks the kind:
  `/catkit:do feature`, `do feature full`, `do fix`, `do refactor` and `do ui`. Nothing else changed. The old names no longer
  exist: a handoff note or chat that says `/catkit:feature …` must say `/catkit:do feature …` now.

## 0.19.2

- Changed: the optional outside plugins unslop and diagram-design moved to newer reviewed commits (no hooks, nothing runs by
  itself; details in `docs/THIRD-PARTY.md`). security-audit stays at its old pin: its newer code is large and was not read in full.
- Changed: the notes on Claude Code (`platform-facts.json`) were checked again on 2026-12-22: an effort variable beats a helper's
  own effort, helpers may start helpers by default (the kit's helpers still cannot), plugin agents also ignore `initialPrompt`.
- Added: `docs/MODELS.md` says that `opus` and `sonnet` now mean Opus 5.6 and Sonnet 5.6 and how to stay on 5.5.

## 0.19.1

- Changed: `/catkit:settings` chains its popups. One command loads every screen, so clicking an area opens its page straight
  away with no approval in between, and your answers are saved in one run at the end (two approvals in all, before one for
  every screen and every setting).
- Added: every page ends with a "Go to" question: next page, previous page, back to areas, or save and finish. A page holds
  3 settings and the question dialogue has no scroller, so a long area comes in up to 3 pages, marked `[2/3]`.
  Closing a popup saves the earlier pages, not the open one.

## 0.19.0

- Added: an engineering rulebook (`references/engineering-rules.md`), written as the roles of one team (analyst, architect,
  engineer, security, tester, reviewer, operator, writer). Each rule has its reason. The rules are a floor: a helper may break
  one with a stated reason, and the reviewer judges the reason. No new helper and no new step; the architect, reviewer, tester,
  debugger and refactorer read their part.
- Changed: before writing a new function the builder searches the project for existing code and records it in a "Reuse"
  section of `impl-notes.md`. The architect's plan says what is reused and what is new. The reviewer flags copy-paste and
  abstractions with no second use. The project template's code standard adds "search first, extract when it would exist twice";
  run `/catkit:kit-check` to see the difference in your copy.

## 0.18.1

- Fixed: `/catkit:settings` printed a text list first. It now opens the question popup straight away: pick the area, then
  each setting shows its current value with the choices. The popup holds 4 questions at a time, so a long area comes in pages.
  Anything can be typed instead of picked.

## 0.18.0

- Added: `/catkit:settings` shows every setting of the kit in one place and lets you pick what to change: session notes,
  helper models, check commands and project facts, limits. Environment variables are shown only.
- Changed: **session notes** (handoff, deltas, session list) are **local by default.** `close-session` and `setup-project`
  ask once per clone; local notes are listed in `.git/info/exclude`, so the team never sees them. Notes that were already
  committed stay tracked until you agree to `git rm --cached`.

## 0.17.1

- Fixed: `risk-check`, `decision-log` and `cost-limits-review` had a description that YAML could not read, so
  `claude plugin validate` failed and warned that their settings block would be dropped. The kit's check now refuses this.

## 0.17.0

Meant to make review rounds fewer and shorter in `/catkit:feature`. Not yet tried on a real feature.

- Added: a **big change is built in slices** (more than one part that works alone, or more than 15 files or 1,500 added lines).
  Each slice is built, reviewed and gated alone, and the run stops for you to commit it.
- Added: the plan has a **failure table**: for each connection or resource, what happens on repeat, disconnect, retry,
  refusal and service down, each with a test. The reviewer checks the rows.
- Added: a **self-check** before the first review (types, lint, tests, gate, the reviewer's own list). A gate that ran no
  types, lint or tests no longer counts as a pass in a run.
- Changed: **documents are written after the review fixes.**
- Changed: a **recheck is narrow** (only the fixes, only critical and high). After 2 rechecks you are asked whether to go on.
- Added: before the handover you choose to **fix the minor findings in one batch** or leave them in the follow-ups file; a
  later change to the same files asks whether to include them.

## 0.16.0

- Added: `/catkit:update` checks the installed version against GitHub's, shows what the newer versions changed, asks yes or no,
  and then runs `claude plugin marketplace update catkit` and `claude plugin update catkit@catkit`. It changes files in your
  Claude plugin folder, never in a project, and says that a restart loads the new version. If the `claude` program is not on
  the PATH, or a command fails, it stops and lists the commands to run in a terminal. `/catkit:version` now points to it.

## 0.15.0

- Added: a change with UI gets a **UI preview** in quick, full and fix. After the plan is approved and before the build, the
  main chat makes a static mockup (plain HTML and CSS, fake data, the project's look, every state from the plan's edge cases),
  saves it as `.catkit/runs/<name>/ui/mockup.html`, publishes it as a private artifact when the artifact tools are available
  (otherwise it gives the file path) and revises it with your suggestions, in as many rounds as you want. When you say the UI
  is done, it is written into the plan, the build follows it, and the reviewer checks the built UI against the mockup. A
  non-interactive run skips the preview.
- Changed: quick (when you decline full for a risky change) and fix (for a security, data, permissions, money or deployment
  cause) now **ask** whether to run a threat model, yes or no, instead of offering it. A yes models the plan; a no is written
  into the plan as `Threat model: declined by the owner`, so approving the plan approves the decision.

## 0.14.0

- Added: `/catkit:version` shows the installed CatKit version, looks up the latest on GitHub (two public files; nothing about
  you or your project is sent) and lists what the newer versions changed and how to update. `offline` skips the lookup.

## 0.13.0

- Changed: `/catkit:feature full` always makes a threat model, after the architect's plan and over the brief and the plan together
  (the plan is the design, so it names real routes, data and messages and lists every entry point the brief did not). Each
  "what is missing" row becomes a must-have with a test, the plan is revised, and you approve the plan and the threat model
  together at STOP 1. The step is done by the main chat, with no new helper. Quick still only offers to go full, which
  includes it; refactor never runs it.
- Added: `/catkit:feature fix` offers a threat model of the fix, once, when the bug is a security one or lies in data,
  permissions, money or deployment; the reviewer then checks that the fix opens no new way around the rule.
- Added: the plan carries a `Threat model:` line with the file's path, and each must-have made from a threat row says which row.
  The reviewer is given `threat-model.md` and checks that every "what is missing" row has a must-have (a row without one is a
  high finding), that the code and tests implement it, and that no protection named under "what stops it today" is weakened.
- Changed: `/catkit:threat-model` also reads the plan of a run folder when there is one.
- Fixed: `docs/SKILLS.md` still said grill asks at most 3 rounds of 7.

## 0.12.0

- Added: `/catkit:sharpen` offers to save its confirmed brief as `.catkit/briefs/<name>.md` (a folder Git ignores). `/catkit:threat-model <name>`
  reads it and saves its result as `<name>.threat-model.md`; `/catkit:feature <name>` reads both and turns each "what is
  missing" row into a requirement with a test. Nothing is saved without a yes, and nothing needs to be pasted.
- Added: `/catkit:feature` offers `/catkit:threat-model` once for a risky change that has none; it is never required.
- Added: `/catkit:threat-model` points to the optional outside `security-audit` plugin for a whole-codebase audit and never installs
  or runs it. The README and `docs/THIRD-PARTY.md` say how to install the outside plugins (one command each).
- Added: `/catkit:whats-new` also compares each pinned outside plugin with its repository and reports newer commits.
- Changed: `/catkit:feature` quick, full and fix make their plan in Claude Code's plan mode, so nothing changes while it reads
  and thinks. The owner's approval of the plan there is the stop: quick now has one (before it had none unless the change
  was risky), full's STOP 1 is that approval, and fix asks for approval of the cause and the planned fix. The files are
  saved after the approval. Where plan mode is not possible (no tool, or a non-interactive run such as `claude -p`) they
  plan without it and keep the stops they had.
- Fixed: `docs/SKILLS.md` still said sharpen asks at most two rounds.

## 0.11.0

- Added: `/catkit:whats-new` reads Claude Code's release notes and documentation, lists what is new since the kit's notes were
  checked (models, effort levels, helper and hook settings, token-saving features, breaking changes) and proposes kit
  changes. It changes nothing until you say yes.
- Added: `plugins/catkit/references/platform-facts.json`, the kit's notes on Claude Code and its models with the date they were
  checked. `check-kit` fails when an agent uses a model or effort level the notes do not list; the weekly freshness check
  warns when the notes are over 30 days old.

## 0.10.3

- Changed: `/catkit:sharpen` writes a detailed brief with no line limit. It was under 40 lines. The brief now has today's
  code with file paths, numbered requirements that can be checked, edge cases with their tests, the design and the options
  rejected, risks (and whether to go full), assumptions and open questions. A small request still gets a short brief, but
  no part is left out. It still changes nothing.

- Changed: no limits on the model's thinking. Removed the caps on questions and rounds (sharpen, grill, setup), on review fix
  rounds, on helper runs per pipeline (it no longer asks before the 8th) and the "keep it short" instructions; helper turn
  limits are now 200. Approval stops, no-commit rules and safety hooks stay.
- Added: when a helper fails on a weaker model, it is retried at `high` effort before a stronger model is used.

## 0.10.2

- Added: `/catkit:kit-check` and its weekly `freshness` check warn when `CLAUDE.md`, `.claude/CLAUDE.md` or `AGENTS.md` is over
  200 lines, the size Claude Code's own documentation gives. These files are read in every session, so long ones use
  context and may be followed less well. The warning says to move detail into linked documents and changes nothing.
- Idea taken from the folder-structure method (a small entry file that points to the rest); the stage-folder method itself
  was not adopted.

## 0.10.1

- Added: `/catkit:commit` commits the current change after you agree to the files and the message it shows. It refuses the
  default branch and never pushes. The other commands still never commit.
- Added: `/catkit:pr` writes a pull request title and description from what the branch adds to the default branch, so work
  merged earlier is not repeated (with merge commits). It never pushes or opens the pull request.
- Both read the branch with `scripts/branch-state.mjs` (tested on real repositories). Neither has been tried in a session.
- Fixed: in `/catkit:feature fix`, a debugger called to find the cause was not told to stop there, so it could change code
  before the `fix/` branch and the approval. It now returns the cause and the failing test and changes no tracked file.
- If it cannot show the cause it is tried once more on Opus; then the run stops and says what it needs. Before, nothing
  said what to do.
- The debugger rules are checked by text tests; it has not been called in a trial run.

## 0.10.0

- **Changed:** `/catkit:feature fix` is lighter. The main chat finds the root cause, writes the failing test and fixes the bug;
  no tester, and the debugger only when the cause cannot be shown or after 2 failed attempts.
- Fixes stay small: every place with the same cause is fixed; nothing new is built around the bug.
- It also fixes what is broken in the functions it changes (a written rule not kept, a crash, a meaningless result), asking
  where the right behaviour is unclear. Problems elsewhere are listed, each with an example.
- After fixing a critical or high finding the reviewer checks again. The last message says what no reviewer has seen.
- Calculations get a test over many generated inputs, in `fix` and in quick runs (see `references/edge-cases.md`).
- Why: in one trial run the old `fix` took 9 minutes and 15 times the cost of plain chat. A first version of the new one
  was faster but left edge cases unfixed, which the three rules above answer.
- Trial runs of this version: three on a money-rounding bug missed none of its hidden or later cases (about 3 minutes, a
  little over a third of the old cost); two on a caching bug also passed everything, as plain chat did. Few runs on small
  tasks; the second review, the debugger takeover and the new rule in quick runs have not happened in a run yet.

## 0.9.0

- **Changed:** `/catkit:feature <task>` now runs quick: no architect, no plan approval, a Sonnet reviewer. The former default is
  `/catkit:feature full <task>`.
- Quick still writes a detailed plan, on any model: today's code, changes file by file, edge cases, tests and risks.
  Before, it was about 10 lines.
- Quick checks the risk before writing code and again if something bigger appears, and asks before going full. If you say no,
  it continues unchanged. Before, it switched to the full pipeline by itself.
- `fix` and `refactor` use a Sonnet reviewer, and Opus when a risky area is involved.
- A model set with `/catkit:set-models` wins over these choices. A project with a `model-reviewer` fact keeps that model in
  every run; remove it (`set-models reviewer default`) to get the new choices.
- The README has a developer guide: which command for which situation, who runs on which model, and how to change it.
- The risk check is the model's judgement, and the new default has not been tried in a real session or benchmarked.

## 0.8.2

- `ci-required` now passes only when every job it needs succeeded; before, it failed only on the words `failure` or
  `cancelled`. The two pull-request jobs may still be skipped on a push. A project set up earlier should copy the
  `ci-required` job from `templates/project/ci/required.yml` into its workflow, keeping its own `needs` list.

## 0.8.1

- Scripts now run correctly when their path goes through a linked folder. Update an installed copy. A project set up earlier
  should copy `scripts/git-rules.mjs` and `scripts/docs-index.mjs` again.

## 0.8.0

- Structure checks in the quality gate, judged on the change only: file length, import cycles, layer rules, repeated blocks,
  function complexity and length (through the project's ESLint or Ruff) and coverage of new lines (from an `lcov` report).
- Context health: a warning when the chat grows large, and after a compaction Claude is told to re-check and gets the current
  state from Git.
- Edge cases are written down with their expected behaviour before code is written, tested, and hunted for in review.
- The quality standard now names understandable, testable and scalable code.
- A short writing style for steps and messages in the project template, inspired by Simplified Technical English, which
  never allows dropping a fact to shorten a sentence.
- CI proves the project templates: Git hooks used for real, generated CI commands run, workflow files checked.
- A quality canary: three small tasks run without and with an outside plugin, judged by hidden tests and the quality gate. A comparison runs each
  task 3 times and gives no verdict on fewer.

## 0.7.0

- A full README with the command and helper list generated from the files, `docs/CATALOG.md`, the remaining guides (daily
  work, spending caps, leaked secret, going public, updating, troubleshooting) and `docs/DECISIONS.md`.
- `check-kit` fails when the generated parts are out of date or a document names a command that does not exist.

## 0.6.0

- Optional outside skills in the marketplace, each pinned to the reviewed commit: diagram-design, security-audit
  (Cloudflare), unslop (docs/THIRD-PARTY.md). `check-kit` fails on an unpinned or unrecorded outside plugin.
- `docs-index.mjs`: an index of document headings with line numbers; `setup-project` copies it, and the commit hook checks
  it once an index exists.
- `kit-check --freshness`: stale hand-kept documents ("Verified" line), an old index or handoff note, open deltas; a weekly
  reminder at session start.
- Quality gate: `docs-map` and `risk-paths` facts, so code cannot change without its documents unnoticed.
- Hooks: `format-file` (the project's own formatter) and `warn-large-write`.

## 0.5.0

- Thirteen more skills: `grill`, `set-models`, `install-user`, `kit-check`, `pre-commit-gate`, `risk-check`, `threat-model`,
  `deps-secrets-audit`, `cost-limits-review`, `decision-log`, `what-we-used`, `explain`, `vet-extension`.
- Programs behind them: `install-user.mjs` (only adds to user settings, with a backup), `set-models.mjs`, `kit-check.mjs`,
  `vet-scan.mjs`. Engineering lenses (`references/lenses.md`) used by `sharpen`, `grill` and `feature`.
- Deleting old chat transcripts is opt-in, not part of the baseline.

## 0.4.0

- `/catkit:setup-project`: adds CLAUDE.md, AGENTS.md, ignore files, the secret scan, Git hooks, the Git rules, Claude deny
  rules, CI (web and Python; Unity and Android templates not yet tried on real projects), Dependabot, a pull request
  template and documents to a new or existing project. It shows the plan first and never overwrites a file.
- Guides for a new project, an existing project and the GitHub settings. `check-kit` reports template copies that drift.

## 0.3.0

- `/catkit:close-session`: on a sign-off it looks (read-only), reports, and asks before writing a handoff note, record
  updates, deltas, the method log and a session row. Two programs back it: `session-state.mjs` and `check-handoff.mjs`;
  templates in `templates/session/`. The start-up hook now also reports open deltas.
- `check-kit` fails when Git would leave a plugin file out of the published kit.

## 0.2.0

- First skills: `/catkit:sharpen` and `/catkit:feature` (with `quick`, `fix` and `refactor`), and the two programs the
  pipeline uses: `quality-gate.mjs` and `pick-fix-branch.mjs` (see docs/SKILLS.md).
- The version number changes so that an installed 0.1.0 picks up the helpers and skills when updated.

## 0.1.0

- First skeleton: marketplace and plugin manifests, repository checks (`scripts/check-kit.mjs`), the Git rules check,
  Git hooks with a secret scan, and CI on macOS, Linux and Windows.
- Claude Code safety hooks: `guard-secrets`, `guard-commands`, `guard-large-read`, `session-info`, and the `run-quiet`
  command (see docs/HOOKS.md).
- Seven helpers: architect, reviewer, tester, debugger, refactorer, docs-keeper and auditor, each with its own model, turn
  limit and tools (docs/MODELS.md), and `guard-agent-scope`, which keeps each one's file edits to its job. No skills yet.
