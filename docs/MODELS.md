# Helpers and their models

One table of the defaults. `scripts/check-kit.mjs` fails when it differs from the agent files in
[plugins/catkit/agents/](../plugins/catkit/agents). The rule behind it: the more a mistake costs, the stronger the model.

| Helper | Model | Effort | Turn limit | May write |
| ------ | ----- | ------ | ---------- | --------- |
| architect | opus | high | 200 | documents |
| reviewer | opus | high | 200 | nothing |
| auditor | opus | high | 200 | nothing |
| tester | sonnet | medium | 200 | tests |
| debugger | sonnet | high | 200 | code and tests |
| refactorer | sonnet | high | 200 | code, not tests |
| docs-keeper | sonnet | medium | 200 | documents |

Call one by name ("use the catkit:reviewer agent") or pick it with `@` in the chat. They run only when you ask, and none of
them can start more helpers. Each run starts with no memory of your chat and uses extra usage.

The table shows each helper's own file, used when you call it yourself. `/catkit:do feature` chooses for the reviewer:

| Run | Reviewer |
| --- | --- |
| quick (the default), also when you decline full | sonnet |
| full | opus (the architect too) |
| fix and refactor | sonnet; opus when the bug or code is risky |

A model you set with `/catkit:set-models` wins in every run. In `fix` the debugger is called only when the main chat cannot show
the cause or has failed twice. Looking for the cause it changes no tracked file and gets one more try on Opus; fixing, it
moves to Opus after two failed attempts of its own.

The strongest model, `fable`, is not a default: it may need paid usage credits. To use another model for one run, say so when
you ask. `/catkit:set-models` changes a helper's model for one project.

The names `opus` and `sonnet` in the helper files are aliases, so the kit follows Claude Code: since Claude Code 2.1.354 they mean Opus 5.6 and Sonnet 5.6, and effort starts at medium on those models. Every helper sets its own effort, so none of them depends on that default. To stay on Opus 5.5, set `ANTHROPIC_DEFAULT_OPUS_MODEL`.

The turn limits are high so a helper is not cut off mid-thought. When a helper fails, it is retried at `high` effort before a
stronger model is used. The turn limits are first guesses. "May write" is enforced for file edits by `guard-agent-scope`; a shell command can still
write, so the helpers' instructions say the same.
