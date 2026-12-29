<div align="center">

# CatKit

**Careful, repeatable AI-assisted development with Claude Code**<br>
The same safeguards, helpers and way of working in every web, Python, Unity and Android project.

[![kit CI](https://github.com/Rekt-Cat/CatKit/actions/workflows/kit-ci.yml/badge.svg?branch=main)](https://github.com/Rekt-Cat/CatKit/actions/workflows/kit-ci.yml)

[Quick start](#quick-start) · [Commands](#pick-a-command) · [Developer guide](docs/DEVELOPER-GUIDE.md) · [Guides](docs/guides/00-START-HERE.md) · [Changelog](CHANGELOG.md)

</div>

> [!NOTE]
> **Status: early (version 0.18.0).** Built, tested on macOS, Linux and Windows in CI, and tried in short real sessions.
> **It has had little use on real projects so far**, so no results are claimed here.

## What it does for you

- 🧭 **Plans before it codes.** Every feature starts with a written plan and its edge cases.
- 🔍 **Checks its own work.** Tests, a reviewer that starts without the chat's history, and a quality gate.
- 🛡️ **Guards the risky parts.** Hooks refuse reading secret files, pushing, force-deleting and deploying.
- ✋ **Leaves the decisions to you.** It asks before spending more, commits only after your yes and never pushes.

## Quick start

**1. Install the plugin.** Inside Claude Code:

```
/plugin marketplace add Rekt-Cat/CatKit
/plugin install catkit@catkit
```

**2. Restart Claude Code,** then set up a project. It shows the plan first and never overwrites a file:

```
/catkit:setup-project
```

**3. Ask for something:**

```
/catkit:do feature add a CSV export button to the reports page
```

Full steps, including the secret scanner the hooks need: [macOS and Linux](docs/guides/01-NEW-COMPUTER-MAC-LINUX.md) ·
[Windows](docs/guides/02-NEW-COMPUTER-WINDOWS.md).

![CatKit is installed once on your computer; /catkit:setup-project then adds the project files to each project.](docs/images/overview.svg)

## Pick a command

| You want to... | Type |
| :------------- | :--- |
| Turn a vague idea into a clear task | `/catkit:sharpen <idea>` |
| Build a normal feature | `/catkit:do feature <task>` |
| Build something risky or big | `/catkit:do feature full <task>` |
| Fix a bug | `/catkit:do fix <bug>` |
| Clean up code | `/catkit:do refactor <target>` |
| Design a screen only (a mock-up, nothing built) | `/catkit:do ui <what it should do>` |
| Commit | `/catkit:commit` |
| Write a pull request | `/catkit:pr` |
| Stop for the day | `/catkit:close-session` |
| See what is new in Claude Code and its models | `/catkit:whats-new` |
| Change how CatKit behaves in a project | `/catkit:settings` |

For a change of a few lines with no risk, plain chat is cheaper; then `/catkit:commit`.
More situations: [scenarios](docs/DEVELOPER-GUIDE.md#scenarios).
Every situation as a diagram: [how CatKit flows](docs/diagrams/catkit-flows.html) (open the file in a browser).

## What to type, in order

First time, once: `/plugin install catkit@catkit`, restart Claude Code, then `/catkit:setup-project` in your project.

| Situation | Commands, in order |
| :-------- | :----------------- |
| **A small, clear feature** (the usual case) | 1. `/catkit:do feature <task>`: read and approve the plan<br>2. try it by hand, as the last message says<br>3. `/catkit:commit`<br>4. push, then `/catkit:pr` |
| **A vague idea** | 1. `/catkit:sharpen <idea>`: answer its questions, confirm, let it save the brief<br>2. `/catkit:do feature <brief-name>`<br>3. `/catkit:commit`, then `/catkit:pr` |
| **Sign-in, payments, uploads or stored data** | 1. `/catkit:sharpen <idea>`<br>2. `/catkit:do feature full <brief-name>`: it plans, threat-models the plan and asks you to approve both<br>3. `/catkit:risk-check` on the result<br>4. `/catkit:commit`, then `/catkit:pr` |
| **A bug** | 1. `/catkit:do fix <what you saw and what you expected>`: approve the cause and the fix<br>2. `/catkit:commit`, then `/catkit:pr` |
| **Messy code** | 1. `/catkit:do refactor <target>`<br>2. `/catkit:commit`, then `/catkit:pr` |
| **A design you are unsure about** | `/catkit:grill <design>` first, then the risky row above |
| **Designing a screen** | `/catkit:do ui <what it should do>`: it asks if the prompt is vague, you pick a direction or type your own, and you get a mock-up; build it later with `/catkit:do feature` |
| **Ending the day** | `/catkit:close-session`; paste its last message into the next chat, using the form that starts with `/catkit:do …` to run the pipeline |
| **Changing a setting** | `/catkit:settings`: pick a setting and a value |
| **Keeping CatKit current** | `/catkit:version` for your version and the latest; `/catkit:update` to update after you agree; weekly `/catkit:kit-check freshness`; for new models or features `/catkit:whats-new` |

For a change of a few lines with no risk, skip `/catkit:do feature`: ask in plain chat, then `/catkit:commit`.

## How a feature goes

![A feature: you describe it, CatKit plans and checks the risk, builds on a branch, tests and reviews, runs the quality gate, and you commit.](docs/images/feature-flow.svg)

| Variant | What is different | Reviewer |
| :------ | :---------------- | :------- |
| **Quick** (the default) | The main chat plans in plan mode and you approve. If the change has a screen, it shows a mockup first and you adjust it; then it builds. If the change is risky or big, it **asks** whether to go full, and then whether to run a threat model | Sonnet |
| **Full** | An architect plans, a threat model checks the plan, and **you approve both** before any code; a change with a screen gets a mockup you adjust; the reviewer checks every threat is handled | Opus |
| **Fix** | Finds the cause, writes a failing test, then fixes it and what is broken beside it; **asks** whether to run a threat model for a security or data bug; shows a mockup if the fix changes what is shown | Sonnet, Opus if risky |
| **Refactor** | Changes structure only, on code that tests cover | Sonnet, Opus if risky |

In every variant that writes code:

- **A big change is built in slices,** each reviewed on its own; it stops so you can commit before the next one.
- **The plan has a failure table:** what happens on a repeat, disconnect, retry, refusal or outage, each with a test.
- **It checks its own diff before the review,** and writes documents only after the review fixes.
- **Rechecks look only at the fixes.** After two you decide whether to go on, and you choose when minor findings are fixed.

_Risky_ means [stored data, permissions, sign-in, secrets, uploads, money, deployment and the like](docs/SKILLS.md#which-runs-count-as-risky).
Which helper runs on which model, and how to change it: [developer guide](docs/DEVELOPER-GUIDE.md#who-does-what-and-on-which-model).

## Settings and session notes

`/catkit:settings` shows every setting in one place and changes the ones you pick.

| Group | What you can set |
| :---- | :--------------- |
| Session notes | kept on your computer, or committed |
| Helper models | the model of each helper |
| Checks and project | type, lint and test commands, default branch, commit areas, plan and document folders |
| Limits and warnings | file length, test coverage, risky folders; two environment variables are shown only |

**Session notes** (the handoff, deltas and session list) are **local by default:** they are listed in `.git/info/exclude`,
so your team never sees them. CatKit asks once per clone, at project setup or before it first writes a note. Choose
"tracked" to commit them, for example to continue on another computer. Other settings are lines in the project's `CLAUDE.md`,
so the team gets them when you commit them.

## From change to pull request

```
/catkit:commit     checks the change, shows the files and message, commits after your yes
git push           yours to do
/catkit:pr         writes the title and description to paste into GitHub
```

Wait for the checks, then merge.

## Built to prevent mistakes

| Risk | What stands in the way |
| :--- | :--------------------- |
| A leaked secret | rules in CLAUDE.md, ignore files, [a guard](plugins/catkit/scripts/guard-secrets.mjs), a secret scan on commit, message and push, CI over the whole history, GitHub push protection (you switch it on) |
| A broken `main` | branches only, pull requests, [one required check](.github/workflows/kit-ci.yml), message and branch rules |
| Destroyed work or a surprise deploy | [a command guard](plugins/catkit/scripts/guard-commands.mjs): no pushes, force operations, deploys or remote migrations |
| Quality slipping | a [quality standard](plugins/catkit/templates/project/CLAUDE.template.md) that outranks any skill, the reviewer, and the [quality gate](plugins/catkit/scripts/quality-gate.mjs) with [structure checks](plugins/catkit/scripts/lib/structure) |
| Forgotten edge cases | a [checklist](plugins/catkit/references/edge-cases.md) filled in before code, tested, and hunted for in review |
| A surprise bill | helpers run only when asked, turn limits, [spending checklist](docs/guides/07-SPENDING-CAPS.md) |
| The kit itself breaking | [tests](tests) on three systems, a [self-check](scripts/check-kit.mjs) of every file, link, command name and generated list, and a [trial of the project templates](scripts/try-templates.mjs) |
| Outside code | optional, [pinned to a reviewed commit](docs/THIRD-PARTY.md), with a [quality canary](docs/UPKEEP.md#before-adopting-an-outside-plugin) to compare results with and without it |

## What you get

| Area | In short | Details |
| :--- | :------- | :------ |
| **Commands** | a pipeline with stops, plus commands for committing, pull requests, risks, audits and records | [skills](docs/SKILLS.md) |
| **Two rulebooks** | [engineering rules](plugins/catkit/references/engineering-rules.md) and [UI rules](plugins/catkit/references/ui-rules.md): a floor not a ceiling, each rule with its reason, and any rule may be broken with a stated reason | [decisions](docs/DECISIONS.md) |
| **Seven helpers** | stronger models for full and risky runs, cheaper ones for routine work, each limited in what it may write | [models](docs/MODELS.md) |
| **Safety hooks** | small programs that refuse dangerous actions before they happen | [hooks](docs/HOOKS.md) |
| **Project setup** | CLAUDE.md, secret scan, Git hooks, CI and documents, added without overwriting | [new](docs/guides/03-NEW-PROJECT.md) · [existing](docs/guides/04-EXISTING-PROJECT.md) |
| **No lost context** | warnings when a chat grows large or is compacted, and a handoff note (local by default) shown at the next start | [daily work](docs/guides/06-DAILY-WORKFLOW.md) |
| **Upkeep and cost** | docs index, freshness check, a check for new Claude Code models and features, quiet test output that never hides a failure | [upkeep](docs/UPKEEP.md) |

<!-- commands:start (made by scripts/build-docs.mjs; do not edit) -->
<details>
<summary><strong>All commands (23)</strong> and helpers (7)</summary>

| Command | What it does | Starts when |
| --- | --- | --- |
| `/catkit:close-session [full]` | Closes a work session so the next one does not start blind. Use when the owner signs off ("done for today", "thanks, see you tomorrow", "let's wrap up") or asks for a handoff. Not when the message also asks for more work. It first only looks, and writes nothing without the owner's yes. | you, or Claude when it fits |
| `/catkit:commit [a note about the change]` | Commits the current change after your yes. Checks it, picks its files, writes the title and body, shows both and asks. Never pushes. | you type it |
| `/catkit:cost-limits-review` | Walks the spending checklist for each outside service and for Claude usage: what is free, what happens beyond it, and whether a cap exists. | you type it |
| `/catkit:decision-log [decision]` | Adds a dated entry to the project's decision log: what was chosen, what was rejected and why. Use when a non-obvious choice has just been made. | you, or Claude when it fits |
| `/catkit:deps-secrets-audit` | Checks dependencies for known problems and the history for leaked secrets, and reports without changing anything. | you type it |
| `/catkit:do feature [full] \| fix \| refactor \| ui  <what you want>` | Takes a change from request to commit message (plan, branch, code, tests, review, quality gate). Quick by default and asks before going full, which adds the architect and your approval of its plan. Kinds: feature, feature full, fix, refactor, and ui (design a UI only, builds nothing). Never commits. | you type it |
| `/catkit:explain <topic>` | Explains a tool, concept or piece of this project in full, in plain words. | you type it |
| `/catkit:grill <design or idea>` | A deeper interview for a big, risky or vague design, as a tree of decisions asked in the right order. Changes no code. | you type it |
| `/catkit:install-user` | Adds the kit's personal baseline (deny and ask rules, working style, private-words file) to this computer's user settings, after showing the plan. | you type it |
| `/catkit:kit-check` | Compares a project with the kit's templates, or with "freshness" lists documents that may be out of date. | you type it |
| `/catkit:pr [who will read it, or what to stress]` | Writes the title and description of a pull request for this branch from what it really adds to the default branch, ready to paste. Never pushes or opens it. | you type it |
| `/catkit:pre-commit-gate` | Runs the project's checks and the quality gate on the current change, scans it for secrets, and drafts the commit message. Never commits. | you type it |
| `/catkit:risk-check [files or change]` | Answers the project's risk checklist for a change: cost and limits, stored data, permissions, accessibility, messages, secrets and supply chain. Use before or after changing routes, uploads, permissions, deletion, retries, messaging, interface controls, dependencies or deployment. | you, or Claude when it fits |
| `/catkit:set-models [helper model]` | Shows or changes which model each CatKit helper uses in this project. | you type it |
| `/catkit:settings [setting value]` | Opens a popup with the CatKit settings of this project, so you pick what to change instead of reading a list. | you type it |
| `/catkit:setup-project [web\|python\|unity\|android]` | Adds the kit's project files (CLAUDE.md, Git hooks, secret scan, CI, docs) to a new or existing project, showing the plan first and never overwriting a file. | you type it |
| `/catkit:sharpen [rough idea]` | Turns a vague request into a detailed brief by reading the project first and asking only the few questions that cannot be answered from it. Changes no project file; saves the brief under .catkit/ only after a yes. | you type it |
| `/catkit:threat-model <feature, service or saved brief name>` | Writes a plain-words threat model for a new feature or outside service, from the sharpened brief if there is one. | you type it |
| `/catkit:update` | Updates the installed CatKit plugin to the latest version after you agree, and says what changed and that a restart is needed. | you type it |
| `/catkit:version [offline]` | Shows which CatKit version is installed, whether GitHub has a newer one, and what the newer versions changed. | you type it |
| `/catkit:vet-extension <repository or folder>` | Reads every file of an outside skill, plugin, hook or server before anything runs, and recommends adopt, adopt selectively or skip. | you type it |
| `/catkit:what-we-used [what was added]` | Updates the project's list of tools and libraries with real installed versions. Use after something new was installed or introduced. | you, or Claude when it fits |
| `/catkit:whats-new [topic]` | Checks what changed in Claude Code, its models and its token-saving features since the kit's notes were last verified, and proposes the kit changes that follow. | you type it |

**Helpers** (call by name, or pick with `@`; they run only when you ask):

| Helper | Model | Effort | What it does |
| --- | --- | --- | --- |
| `catkit:architect` | opus | high | Plans big or risky changes (design, data, security, deployment) before code is written, and writes the plan as a document. Not for small fixes. Only when the owner asks. |
| `catkit:auditor` | opus | high | Audits a whole project for leaked secrets, vulnerable dependencies, risky CI permissions and uncapped spending, and reports without editing. For before a deployment or about monthly. Only when the owner asks. |
| `catkit:debugger` | sonnet | high | Finds the root cause of a bug with evidence, writes a failing test, then fixes the cause. Only when the owner asks. |
| `catkit:docs-keeper` | sonnet | medium | Brings the project's documents up to date with the code (status, decisions, tools used, settings), changing documents only. Only when the owner asks. |
| `catkit:refactorer` | sonnet | high | Restructures code covered by tests without changing its behaviour, proving it with the unchanged tests. Only when the owner asks. |
| `catkit:reviewer` | opus | high | Reviews a change for bugs, security holes, data loss, cost and broken project rules, and reports without editing. Only when the owner asks. |
| `catkit:tester` | sonnet | medium | Writes and runs tests for a feature or a bug fix and reports failures, without changing application code. Only when the owner asks. |

</details>
<!-- commands:end -->

## Optional extras

Three outside skills are listed in the marketplace, each fixed to a reviewed commit ([details](docs/THIRD-PARTY.md)). None is
installed with CatKit; install one with a single command, for example a whole-codebase security audit from Cloudflare:

```
/plugin install security-audit@catkit
```

It starts several helpers and costs a lot, so run it only when you want a deep audit.

## Honest limits

- The kit puts no cap on how long a model thinks or how many questions it asks, so hard or vague tasks use more of your usage window.
- A kit cannot add knowledge to a model. It makes the model follow a careful process and checks the result.
- The guards read the command Claude is about to run; a script or another language can get around them. Git hooks can be
  skipped. CI and GitHub's own protections are the backstop.
- Not yet tried in real use: slices, the failure table and narrow rechecks, the settings dialogue, most skill conversations, the generated CI on a real project, the Unity and Android templates,
  and a Claude session on Windows.
- Helper write limits cover file edits, not shell commands.
- Edge cases, good design and whether a change is risky rest on the model's judgement and yours; the checks catch only what
  can be measured.

## Results

_Empty on purpose until there is enough real use to compare._ Planned measurements, each to be listed with method, date and raw data:
tokens and cost per task with and without the kit; tests passing the first time; problems caught by the gates; secrets
blocked; time to set up a new project. [`scripts/run-report.mjs`](scripts/run-report.mjs) collects time and tokens per branch.

## Read more

| | |
| :-- | :-- |
| [Developer guide](docs/DEVELOPER-GUIDE.md) | scenarios, helpers, models and effort |
| [Setup guides](docs/guides/00-START-HERE.md) | new computer, new or existing project, GitHub settings, troubleshooting |
| [Catalog](docs/CATALOG.md) | everything that is installed, generated from the files |
| [Decisions](docs/DECISIONS.md) | each choice and the rejected alternative |
| [Credits](docs/CREDITS.md) · [Outside plugins](docs/THIRD-PARTY.md) | ideas taken from others, and what was read before adopting |
| [Rules for working on the kit](CLAUDE.md) · [Changelog](CHANGELOG.md) | for contributors |

Hook, skill, plugin and settings formats were taken from the official Claude Code documentation.

## Licence

[MIT](LICENSE)
