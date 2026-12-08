# Developer guide

Who does what, how to change models, and which command fits which situation. `<...>` is your own wording. The short
version is in the [README](../README.md).

- [Who does what, and on which model](#who-does-what-and-on-which-model)
- [How the helpers are built](#how-the-helpers-are-built)
- [Change models and effort](#change-models-and-effort)
- [Set up (once)](#set-up-once)
- [Scenarios](#scenarios)
- [Get the most out of it](#get-the-most-out-of-it)
- [What stays yours](#what-stays-yours)

## Who does what, and on which model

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

**Risky** means [one of these areas](SKILLS.md#which-runs-count-as-risky): stored data, permissions, sign-in, secrets,
uploads, retries, money, deployment, a new package, a design change, or a folder in your `risk-paths`.

## How the helpers are built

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
| architect | Opus | high | 200 | documents |
| reviewer | Opus (Sonnet in most pipeline runs, see above) | high | 200 | nothing |
| auditor | Opus | high | 200 | nothing |
| tester | Sonnet | medium | 200 | tests |
| debugger | Sonnet | high | 200 | code and tests |
| refactorer | Sonnet | high | 200 | code, not tests |
| docs-keeper | Sonnet | medium | 200 | documents |

- A helper starts with **no memory of your chat**. The main chat gives it the files to read and says what to return.
- Helpers **cannot start other helpers**.
- A pipeline has **no cap on helper runs**; a failing helper is retried at `high` effort before a stronger model.
- Each run's brief and reports are kept in `.catkit/runs/<name>/`.
- The "may change" limits cover file edits. Shell commands are limited only by instructions and the general safety hooks.

## Change models and effort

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

## Set up (once)

**A new computer:** install the plugin ([Quick start](../README.md#quick-start)), then run `/catkit:install-user`. It shows the personal
safety settings first and applies them only after your yes. They affect every project on that computer.

**A project, new or existing:** `/catkit:setup-project`. It shows the plan and never overwrites your files. Then check the
"Project facts" in `CLAUDE.md`, above all your type check, lint and test commands: the other commands rely on them. For
existing code, follow [this guide](guides/04-EXISTING-PROJECT.md).

**Tip:** list your sensitive folders so they always count as risky: `- risk-paths: src/auth/, src/billing/`

## Scenarios

**"I have an idea but can't describe it well."**
`/catkit:sharpen make the dashboard feel faster`<br>
It reads the project, asks only what it can't find out, and writes a detailed brief. Use the brief as your task for
`/catkit:feature`. After you confirm it, it offers to save the brief as `.catkit/briefs/<name>.md`, so the next commands can
read it by name.

**"I'm adding a normal feature."**
`/catkit:feature add a CSV export button to the reports page`<br>
You get a detailed plan, a branch, code, tests, a review and a commit message. If it turns out risky, it asks before
going full.

**"I'm changing sign-in, payments, uploads or stored data."**

1. `/catkit:grill <your design>` to settle the decisions.
2. `/catkit:sharpen <idea>`, to save the brief.
3. `/catkit:feature full <name>`: it makes the plan, then a threat model of the plan (who could misuse it, what stops them,
   what is missing), turns each "what is missing" row into a requirement and asks you to approve both. Read the plan and its edge cases carefully before you approve.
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
project's copied files differ from the new templates ([updating](guides/10-UPDATING-THE-KIT.md)).

## Get the most out of it

- **Say what "done" looks like.** "Rejects files over 5 MB with a message" beats "improve uploads".
- **Keep one task per chat and per branch.**
- **Spend where mistakes are expensive.** Quick for everyday work, full for risky work.
- **Check the risk yourself.** Quick's risk check is the model's judgement. If you know a change is sensitive, start with
  `full`.
- **Read the last message.** It lists what is not verified and what to try by hand.
- **Mind long chats.** Use `/compact` at a natural break and `/rewind` after a wrong turn. When mistakes start repeating, run
  `/catkit:close-session full` and start a new chat.

## What stays yours

CatKit never commits unasked and never pushes. You push, open the pull request, wait for CI and merge.
