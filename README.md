# CatKit

**Careful, repeatable AI-assisted development with Claude Code**, for web, Python, Unity and Android projects: one kit that
gives every project the same safeguards, the same helpers and the same way of working, and gets better in one place.

> **Status: early (version 0.10.1).** Built, tested on macOS, Linux and Windows in CI, and tried in short real sessions.
> **No real project has used it for real work yet**, so no results are claimed here.

## Quick start

Inside Claude Code:

```
/plugin marketplace add Rekt-Cat/CatKit
/plugin install catkit@catkit
```

Restart, then in a project: `/catkit:setup-project`. Full steps, including the secret scanner the hooks need:
[macOS and Linux](docs/guides/01-NEW-COMPUTER-MAC-LINUX.md), [Windows](docs/guides/02-NEW-COMPUTER-WINDOWS.md). All guides:
[start here](docs/guides/00-START-HERE.md).

![CatKit is installed once on your computer; /catkit:setup-project then adds the project files to each project.](docs/images/overview.svg)

## What you get

| Area | In short | Details |
| ---- | -------- | ------- |
| A pipeline with stops | `/catkit:feature` plans, builds, tests, reviews, checks and writes the commit message. It **asks before** using the full run, where **you approve the plan** first. It never commits | [skills](docs/SKILLS.md) |
| Seven helpers | stronger models for full and risky runs, cheaper ones for routine work, each limited in what it may write | [models](docs/MODELS.md) |
| Safety hooks | Claude cannot read secret files, push, force-delete or deploy | [hooks](docs/HOOKS.md) |
| Project setup | CLAUDE.md, secret scan, Git hooks, CI and documents added without overwriting anything | [new](docs/guides/03-NEW-PROJECT.md), [existing](docs/guides/04-EXISTING-PROJECT.md) |
| No lost context | warnings when a chat grows large or is compacted, and a checked handoff note shown at the next start | [daily work](docs/guides/06-DAILY-WORKFLOW.md) |
| Upkeep and cost | docs index, freshness check, quiet test output that never hides a failure | [upkeep](docs/UPKEEP.md) |

<!-- commands:start (made by scripts/build-docs.mjs; do not edit) -->
<details>
<summary><strong>All commands (19)</strong> and helpers (7)</summary>

| Command | What it does | Starts when |
| --- | --- | --- |
| `/catkit:close-session [full]` | Closes a work session so the next one does not start blind. Use when the owner signs off ("done for today", "thanks, see you tomorrow", "let's wrap up") or asks for a handoff. Not when the message also asks for more work. It first only looks, and writes nothing without the owner's yes. | you, or Claude when it fits |
| `/catkit:commit [a note about the change]` | Commits the current change after your yes. Checks it, picks its files, writes the title and body, shows both and asks. Never pushes. | you type it |
| `/catkit:cost-limits-review` | Walks the spending checklist for each outside service and for Claude usage: what is free, what happens beyond it, and whether a cap exists. | you type it |
| `/catkit:decision-log [decision]` | Adds a dated entry to the project's decision log: what was chosen, what was rejected and why. Use when a non-obvious choice has just been made. | you, or Claude when it fits |
| `/catkit:deps-secrets-audit` | Checks dependencies for known problems and the history for leaked secrets, and reports without changing anything. | you type it |
| `/catkit:explain <topic>` | Explains a tool, concept or piece of this project in full, in plain words. | you type it |
| `/catkit:feature [full\|fix\|refactor] <what you want>` | Takes a change from request to commit message (plan, branch, code, tests, review, quality gate). Quick by default and asks before going full, which adds the architect and your approval of its plan. Variants full, fix and refactor. Never commits. | you type it |
| `/catkit:grill <design or idea>` | A deeper interview for a big, risky or vague design, as a tree of decisions asked in the right order. Changes no code. | you type it |
| `/catkit:install-user` | Adds the kit's personal baseline (deny and ask rules, working style, private-words file) to this computer's user settings, after showing the plan. | you type it |
| `/catkit:kit-check` | Compares a project with the kit's templates, or with "freshness" lists documents that may be out of date. | you type it |
| `/catkit:pr [who will read it, or what to stress]` | Writes the title and description of a pull request for this branch from what it really adds to the default branch, ready to paste. Never pushes or opens it. | you type it |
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

## How a feature goes

`/catkit:feature <task>` is **quick** by default:

1. You describe it. The kit reads the code and writes a detailed plan: the changes file by file, edge cases and tests.
2. It checks the risk. For something risky or big (data, permissions, sign-in, secrets, uploads, money, deployment and the
   like) it **asks you** whether to go full.
3. The change is built; a tester adds tests including the cases that must be refused.
4. A reviewer on Sonnet checks it with a code quality list; a quality gate refuses silenced checkers and skipped tests.
5. **You get the commit message and try it.** You commit, push, and merge when CI is green.

`/catkit:feature full <task>` adds the architect, which plans the layers touched, risks, tests, must-haves and a branch name.
**You approve, change or stop** before any code, and the reviewer runs on Opus and checks each must-have.

## Developer guide

Find your situation, then type the command. `<...>` is your own wording.

### Pick a command in 10 seconds

| You want to... | Use |
| -------------- | --- |
| Change a few lines, no risk | plain chat, then `/catkit:commit` |
| Build a normal feature | `/catkit:feature <task>` |
| Build something risky or big | `/catkit:feature full <task>` |
| Fix a bug | `/catkit:feature fix <bug>` |
| Clean up code | `/catkit:feature refactor <target>` |
| Turn a vague idea into a clear task | `/catkit:sharpen <idea>` |
| Stop for the day | `/catkit:close-session` |

### Who does what, and on which model

Your **main chat** runs every pipeline. It calls **helpers** (subagents) for particular jobs. The main chat uses whatever
model and effort your session is set to.

| Run | Writes the code | Helpers it calls (model, effort) |
| --- | --------------- | -------------------------------- |
| **Quick** (`/catkit:feature`) | main chat | tester (Sonnet, medium), reviewer (**Sonnet**, high), docs-keeper if needed (Sonnet, medium) |
| **Full** (`/catkit:feature full`) | main chat | architect (**Opus**, high), tester (Sonnet, medium), reviewer (**Opus**, high), docs-keeper if needed (Sonnet, medium) |
| **Fix** (`/catkit:feature fix`) | main chat | reviewer (Sonnet, high; **Opus** if risky); debugger only if the cause stays unclear or 2 attempts fail (Sonnet, high; then **Opus**) |
| **Refactor** (`/catkit:feature refactor`) | refactorer | refactorer (Sonnet, high), reviewer (Sonnet, high; **Opus** if risky); a tester first, if you agree to add missing tests |
| **Review on request** (`use the catkit:reviewer agent`) | nobody | reviewer (**Opus**, high) |
| **Project audit** (`use the catkit:auditor agent`) | nobody | auditor (**Opus**, high) |

**Risky** means [one of these areas](docs/SKILLS.md#which-runs-count-as-risky): stored data, permissions, sign-in, secrets,
uploads, retries, money, deployment, a new package, a design change, or a folder in your `risk-paths`.

### How the helpers are built

```
You
 └── Main chat (your model): plans quick runs, writes features and fixes, saves reports
      ├── architect     plans big or risky changes
      ├── tester        writes and runs tests
      ├── reviewer      finds problems, never fixes them
      ├── debugger      takes over a bug the main chat cannot solve
      ├── refactorer    restructures code, keeps behaviour
      ├── docs-keeper   updates documents
      └── auditor       checks the whole project (only when you ask)
```

| Helper | Default model | Effort | Turn limit | May change |
| ------ | ------------- | ------ | ---------- | ---------- |
| architect | Opus | high | 80 | documents |
| reviewer | Opus (Sonnet in most pipeline runs, see above) | high | 60 | nothing |
| auditor | Opus | high | 100 | nothing |
| tester | Sonnet | medium | 80 | tests |
| debugger | Sonnet | high | 60 | code and tests |
| refactorer | Sonnet | high | 80 | code, not tests |
| docs-keeper | Sonnet | medium | 40 | documents |

- A helper starts with **no memory of your chat**. The main chat gives it the files to read and says what to return.
- Helpers **cannot start other helpers**.
- A pipeline **asks before its 8th helper run**.
- Each run's brief and reports are kept in `.catkit/runs/<name>/`.
- The "may change" limits cover file edits. Shell commands are limited only by instructions and the general safety hooks.

### Change models and effort

**Main chat:** `/model` changes the model, `/effort` changes how hard it thinks. `/effort` does **not** change CatKit's
helpers, because each has its own effort setting.

**A helper's model:**

| You want | Do this |
| -------- | ------- |
| See the current choices | `/catkit:set-models` |
| Change one for this project | `/catkit:set-models reviewer opus` |
| Go back to CatKit's choice | `/catkit:set-models reviewer default` |
| Change it for one run | say it with the task: "use Opus for the reviewer in this run" |

The choices are `opus`, `sonnet`, `haiku`, `fable` and `default`. `fable` may need paid usage credits. A project choice
wins in **every** run, so `reviewer opus` also puts quick runs on Opus.

**A helper's effort:** levels are `low`, `medium`, `high`, `xhigh` and `max`; which ones work depends on the model. CatKit
has **no per-project effort setting**.

| You want | Do this |
| -------- | ------- |
| Change it for one run | ask: "run the reviewer at medium effort" (Claude Code 2.1.292 or newer) |
| Force one level everywhere | set the `CLAUDE_CODE_EFFORT_LEVEL` environment variable; it affects the main chat and every helper |

Stronger models and higher effort use more of your plan. Changing a model or effort in the middle of a CatKit pipeline has
not been tried yet. More: Claude Code's documentation on [subagents](https://code.claude.com/docs/en/sub-agents) and
[model settings](https://code.claude.com/docs/en/model-config).

### Set up (once)

**A new computer:** install the plugin ([Quick start](#quick-start)), then run `/catkit:install-user`. It shows the personal
safety settings first and applies them only after your yes. They affect every project on that computer.

**A project, new or existing:** `/catkit:setup-project`. It shows the plan and never overwrites your files. Then check the
"Project facts" in `CLAUDE.md`, above all your type check, lint and test commands: the other commands rely on them. For
existing code, follow [this guide](docs/guides/04-EXISTING-PROJECT.md).

**Tip:** list your sensitive folders so they always count as risky: `- risk-paths: src/auth/, src/billing/`

### Scenarios

**"I have an idea but can't describe it well."**
`/catkit:sharpen make the dashboard feel faster`<br>
It reads the project, asks only what it can't find out, and writes a short brief. Use the brief as your task for
`/catkit:feature`.

**"I'm adding a normal feature."**
`/catkit:feature add a CSV export button to the reports page`<br>
You get a detailed plan, a branch, code, tests, a review and a commit message. If it turns out risky, it asks before
going full.

**"I'm changing sign-in, payments, uploads or stored data."**

1. `/catkit:grill <your design>` to settle the decisions.
2. `/catkit:threat-model <feature>` to see who could misuse it.
3. `/catkit:feature full <task>`: read the plan and its edge cases carefully before you approve.
4. `/catkit:risk-check` on the finished change.

**"Something is broken."**
`/catkit:feature fix uploads over 5 MB fail silently; expected an error message`<br>
Say what you saw, what you expected and how to reproduce it. It finds the cause and writes a failing test before fixing.
It also fixes anything broken in the functions it changes; problems elsewhere are listed for you, not fixed.

**"This code is a mess."**
`/catkit:feature refactor the order pricing module`<br>
It needs tests that cover the code. Without them it offers to add tests of today's behaviour first.

**"I edited by hand or in plain chat and want to commit."**
`/catkit:commit` checks the change, shows the files and the message, and commits after your yes. To only check and draft,
use `/catkit:pre-commit-gate`.

**"My branch is ready for a pull request."**
`/catkit:pr` writes the title and description to paste into GitHub. You push and open it.

**"I'm adding a library or outside service."**

- `/catkit:vet-extension <repository>` before installing an outside Claude skill, plugin or hook.
- `/catkit:deps-secrets-audit` for known problems in dependencies and leaked secrets.
- `/catkit:cost-limits-review` for what it can cost and whether a cap exists.
- `/catkit:what-we-used` and `/catkit:decision-log` to record what you chose and why.

**"I'm about to deploy."**
Ask `use the catkit:auditor agent to audit this project`, then run `/catkit:cost-limits-review`. CatKit never deploys for
you.

**"I don't understand this part."**
`/catkit:explain how our session handling works`

**"I'm done for today."**
`/catkit:close-session`, or just say goodbye. It reports what is unfinished or unproven and asks before saving a handoff
note. The next session shows that note at the start.

**"It's been a while."**
`/catkit:kit-check freshness` lists stale documents. After updating the plugin, `/catkit:kit-check` shows where your
project's copied files differ from the new templates ([updating](docs/guides/10-UPDATING-THE-KIT.md)).

### Get the most out of it

- **Say what "done" looks like.** "Rejects files over 5 MB with a message" beats "improve uploads".
- **Keep one task per chat and per branch.**
- **Spend where mistakes are expensive.** Quick for everyday work, full for risky work.
- **Check the risk yourself.** Quick's risk check is the model's judgement. If you know a change is sensitive, start with
  `full`.
- **Read the last message.** It lists what is not verified and what to try by hand.
- **Mind long chats.** Use `/compact` at a natural break and `/rewind` after a wrong turn. When mistakes start repeating, run
  `/catkit:close-session full` and start a new chat.

### What stays yours

CatKit never commits unasked and never pushes. You push, open the pull request, wait for CI and merge.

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
- Edge cases, good design and whether a change is risky rest on the model's judgement and yours; the checks catch only what
  can be measured.

## Results

_Empty on purpose until real projects exist._ Planned measurements, each to be listed with method, date and raw data:
tokens and cost per task with and without the kit; tests passing the first time; problems caught by the gates; secrets
blocked; time to set up a new project.

## Licence and credits

[MIT](LICENSE). Ideas taken from other projects are credited in [docs/CREDITS.md](docs/CREDITS.md). Rules for working on the
kit: [CLAUDE.md](CLAUDE.md). Changes: [CHANGELOG.md](CHANGELOG.md).
