# CatKit

**Careful, repeatable AI-assisted development with Claude Code**, for web, Python, Unity and Android projects: one kit that
gives every project the same safeguards, the same helpers and the same way of working, and gets better in one place.

> **Status: early (version 0.8.0).** Built, tested on macOS, Linux and Windows in CI, and tried in short real sessions.
> **No real project has used it for real work yet**, so no results are claimed here.

```mermaid
flowchart LR
  Kit["CatKit<br/>(this repository)"] -->|install once| PC["Your computer<br/>commands, helpers, safety hooks"]
  PC -->|/catkit:setup-project| P["Each project<br/>CLAUDE.md, Git hooks, CI, documents"]
```

## What you get

| Area | In short | Details |
| ---- | -------- | ------- |
| A pipeline with stops | `/catkit:feature` plans, **waits for your approval**, builds, tests, reviews, checks, and writes the commit message. It never commits | [skills](docs/SKILLS.md) |
| Seven helpers | planning and review on stronger models, routine work on cheaper ones, each limited in what it may write | [models](docs/MODELS.md) |
| Safety hooks | Claude cannot read secret files, push, force-delete or deploy | [hooks](docs/HOOKS.md) |
| Project setup | CLAUDE.md, secret scan, Git hooks, CI and documents added without overwriting anything | [new](docs/guides/03-NEW-PROJECT.md), [existing](docs/guides/04-EXISTING-PROJECT.md) |
| No lost context | warnings when a chat grows large or is compacted, and a checked handoff note shown at the next start | [daily work](docs/guides/06-DAILY-WORKFLOW.md) |
| Upkeep and cost | docs index, freshness check, quiet test output that never hides a failure | [upkeep](docs/UPKEEP.md) |

<!-- commands:start (made by scripts/build-docs.mjs; do not edit) -->
<details>
<summary><strong>All commands (17)</strong> and helpers (7)</summary>

| Command | What it does | Starts when |
| --- | --- | --- |
| `/catkit:close-session [full]` | Closes a work session so the next one does not start blind. Use when the owner signs off ("done for today", "thanks, see you tomorrow", "let's wrap up") or asks for a handoff. Not when the message also asks for more work. It first only looks, and writes nothing without the owner's yes. | you, or Claude when it fits |
| `/catkit:cost-limits-review` | Walks the spending checklist for each outside service and for Claude usage: what is free, what happens beyond it, and whether a cap exists. | you type it |
| `/catkit:decision-log [decision]` | Adds a dated entry to the project's decision log: what was chosen, what was rejected and why. Use when a non-obvious choice has just been made. | you, or Claude when it fits |
| `/catkit:deps-secrets-audit` | Checks dependencies for known problems and the history for leaked secrets, and reports without changing anything. | you type it |
| `/catkit:explain <topic>` | Explains a tool, concept or piece of this project in full, in plain words. | you type it |
| `/catkit:feature [quick\|fix\|refactor] <what you want>` | Runs a change through the whole pipeline with stop points for the owner (brief, plan, approval, branch, code, tests, review, quality gate, commit message). Variants quick, fix and refactor. Never commits. | you type it |
| `/catkit:grill <design or idea>` | A deeper interview for a big, risky or vague design, as a tree of decisions asked in the right order. Changes no code. | you type it |
| `/catkit:install-user` | Adds the kit's personal baseline (deny and ask rules, working style, private-words file) to this computer's user settings, after showing the plan. | you type it |
| `/catkit:kit-check` | Compares a project with the kit's templates, or with "freshness" lists documents that may be out of date. | you type it |
| `/catkit:pre-commit-gate` | Runs the project's checks and the quality gate on the current change, scans it for secrets, and drafts the commit message. Never commits. | you type it |
| `/catkit:risk-check [files or change]` | Answers the project's risk checklist for a change: cost and limits, stored data, permissions, accessibility, messages, secrets and supply chain. Use before or after changing routes, uploads, permissions, deletion, retries, messaging, interface controls, dependencies or deployment. | you, or Claude when it fits |
| `/catkit:set-models [helper model]` | Shows or changes which model each CatKit helper uses in this project. | you type it |
| `/catkit:setup-project [web\|python\|unity\|android]` | Adds the kit's project files (CLAUDE.md, Git hooks, secret scan, CI, docs) to a new or existing project, showing the plan first and never overwriting a file. | you type it |
| `/catkit:sharpen [rough idea]` | Turns a vague request into a short, clear brief by reading the project first and asking only the few questions that cannot be answered from it. Changes nothing. | you type it |
| `/catkit:threat-model <feature or service>` | Writes a plain-words threat model for a new feature or outside service. | you type it |
| `/catkit:vet-extension <repository or folder>` | Reads every file of an outside skill, plugin, hook or server before anything runs, and recommends adopt, adopt selectively or skip. | you type it |
| `/catkit:what-we-used [what was added]` | Updates the project's list of tools and libraries with real installed versions. Use after something new was installed or introduced. | you, or Claude when it fits |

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

## Quick start

Inside Claude Code:

```
/plugin marketplace add Rekt-Cat/CatKit
/plugin install catkit@catkit
```

Restart, then in a project: `/catkit:setup-project`. Full steps, including the secret scanner the hooks need:
[macOS and Linux](docs/guides/01-NEW-COMPUTER-MAC-LINUX.md), [Windows](docs/guides/02-NEW-COMPUTER-WINDOWS.md). All guides:
[start here](docs/guides/00-START-HERE.md).

## How a feature goes

1. You describe it, even vaguely. The kit reads the project first and asks only what it cannot find out.
2. The architect writes a plan: the layers touched, risks, tests, must-haves and a branch name.
3. **You approve, change or stop.**
4. The change is built in small steps; a tester adds tests including the cases that must be refused.
5. A reviewer checks each must-have and a code quality list; a quality gate refuses silenced checkers and skipped tests.
6. **You get the commit message and try it.** You commit, push, and merge when CI is green.

## Built to prevent mistakes

| Risk | What stands in the way |
| ---- | ---------------------- |
| A leaked secret | rules in CLAUDE.md, ignore files, [a guard](plugins/catkit/scripts/guard-secrets.mjs), a secret scan on commit, message and push, CI over the whole history, GitHub push protection (you switch it on) |
| A broken `main` | branches only, pull requests, [one required check](.github/workflows/kit-ci.yml), message and branch rules |
| Destroyed work or a surprise deploy | [a command guard](plugins/catkit/scripts/guard-commands.mjs): no pushes, force operations, deploys or remote migrations |
| Quality slipping | a [quality standard](plugins/catkit/templates/project/CLAUDE.template.md) that outranks any skill, the reviewer, and the [quality gate](plugins/catkit/scripts/quality-gate.mjs) with [structure checks](plugins/catkit/scripts/lib/structure) |
| Forgotten edge cases | a [checklist](plugins/catkit/references/edge-cases.md) filled in before code, tested, and hunted for in review |
| A surprise bill | helpers run only when asked, turn limits, [spending checklist](docs/guides/07-SPENDING-CAPS.md) |
| The kit itself breaking | [tests](tests) on three systems, a [self-check](scripts/check-kit.mjs) of every file, link, command name and generated list, and a [trial of the project templates](scripts/try-templates.mjs) |
| Outside code | optional, [pinned to a reviewed commit](docs/THIRD-PARTY.md), with a [quality canary](docs/UPKEEP.md#before-adopting-an-outside-plugin) to compare results with and without it |

## How it was designed

Each choice and its rejected alternative is in [docs/DECISIONS.md](docs/DECISIONS.md). Hook, skill, plugin and settings
formats were taken from the official Claude Code documentation. A set of popular outside skills and tools was read before
deciding what to adopt, what to learn from and what to leave out ([THIRD-PARTY.md](docs/THIRD-PARTY.md),
[CREDITS.md](docs/CREDITS.md)). The complete list of what is installed is generated into [docs/CATALOG.md](docs/CATALOG.md).

## Honest limits

- A kit cannot add knowledge to a model. It makes the model follow a careful process and checks the result.
- The guards read the command Claude is about to run; a script or another language can get around them. Git hooks can be
  skipped. CI and GitHub's own protections are the backstop.
- Not yet tried in real use: most skill conversations, the generated CI on a real project, the Unity and Android templates,
  and a Claude session on Windows.
- Helper write limits cover file edits, not shell commands.
- Edge cases and good design rest on the model's judgement and yours; the checks catch only what can be measured.

## Results

_Empty on purpose until real projects exist._ Planned measurements, each to be listed with method, date and raw data:
tokens and cost per task with and without the kit; tests passing the first time; problems caught by the gates; secrets
blocked; time to set up a new project.

## Licence and credits

[MIT](LICENSE). Ideas taken from other projects are credited in [docs/CREDITS.md](docs/CREDITS.md). Rules for working on the
kit: [CLAUDE.md](CLAUDE.md). Changes: [CHANGELOG.md](CHANGELOG.md).
