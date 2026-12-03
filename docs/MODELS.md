# Helpers and their models

One table of the defaults. `scripts/check-kit.mjs` fails when it differs from the agent files in
[plugins/catkit/agents/](../plugins/catkit/agents). The rule behind it: the more a mistake costs, the stronger the model.

| Helper | Model | Effort | Turn limit | May write |
| ------ | ----- | ------ | ---------- | --------- |
| architect | opus | high | 80 | documents |
| reviewer | opus | high | 60 | nothing |
| auditor | opus | high | 100 | nothing |
| tester | sonnet | medium | 80 | tests |
| debugger | sonnet | high | 60 | code and tests |
| refactorer | sonnet | high | 80 | code, not tests |
| docs-keeper | sonnet | medium | 40 | documents |

Call one by name ("use the catkit:reviewer agent") or pick it with `@` in the chat. They run only when you ask, and none of
them can start more helpers. Each run starts with no memory of your chat and uses extra usage.

The strongest model, `fable`, is not a default: it may need paid usage credits. To use another model for one run, say so when
you ask. Changing the defaults per project is planned with the `set-models` skill.

The turn limits are first guesses. "May write" is enforced for file edits by `guard-agent-scope`; a shell command can still
write, so the helpers' instructions say the same.
