# The safety hooks

A hook is a small program Claude Code runs at a fixed moment, for example just before it uses a tool. CatKit's hooks are in
[hooks.json](../plugins/catkit/hooks/hooks.json); the scripts are plain Node, so they work on macOS, Linux and Windows.

| Hook | When | What it does |
| ---- | ---- | ------------ |
| `guard-secrets` | before Read, Edit, Write, NotebookEdit, Grep, Bash, PowerShell | refuses to read, search, copy or write secret files (`.env`, keys, keystores, `~/.ssh`, `~/.aws`, the private-words list); refuses printing the environment or a token; refuses writing text shaped like a real key. `.env.example` is fine |
| `guard-commands` | before Bash, PowerShell | refuses `git push`, `reset --hard`, `clean -f`, `branch -D`, `rebase`, `stash drop`, history rewrites, `commit --no-verify`, attribution lines; `sudo`, deleting the project or home folder, piping a download into a shell, publishing, deploying, remote database migrations |
| `guard-large-read` | before Read | asks for a part of a text file over 64 KB instead of the whole file. Reading in parts is always allowed |
| `guard-agent-scope` | before Edit, Write, NotebookEdit | limits what CatKit's own helpers may change (see [MODELS.md](MODELS.md)); the main chat and other agents are not affected |
| `format-file` | after Write, Edit | formats the file with the project's own Prettier (or `ruff` for Python); never blocks |
| `warn-large-write` | after Write | tells Claude when it wrote a very large file or into a built or downloaded folder |
| `session-info` | when a session starts or after `/clear` | warns about tracked `.env` files, Git hooks that are off and a missing secret scanner; prints `docs/dev/HANDOFF.md` and says when it is STALE; open deltas; a reminder when the weekly freshness check is overdue |

And one command, on Claude's PATH while the plugin is on: **`run-quiet <command>`**. It runs a test or build and keeps the
output short **without hiding failures**: the exit code is kept, a failing run shows its first error and its last lines, and
the whole log is saved to a file whose path is printed.

## Rules that depend on the project

Refusing commits on the default branch and checking branch names happen only in projects whose `CLAUDE.md` has a
`## Project facts` section with `default-branch:`. Other projects are not affected. The very first commit of a new
repository is allowed.

## If a hook gets in your way

- The refusal says why. If it is wrong, report it: a guard that blocks normal work needs a fix and a new test.
- Switch the kit off with `/plugin disable catkit@catkit`.
- The guards (`guard-secrets`, `guard-commands`, `guard-agent-scope`) **fail closed**: if they cannot run (for example `node` is not found), the tool call is blocked. This needs
  Claude Code 2.1.295 or newer; older versions let the call through when a hook fails.

## What these hooks cannot do

They read the command Claude is about to run. A script, another language (`python -c`, `node -e`) or an unusual shell trick
can get around them. They are one layer: permission deny rules, the Git hooks, the secret scan in CI and GitHub's push
protection are the others.

## Settings

| Setting | Where | Default | What it does |
| ------- | ----- | ------- | ------------ |
| `CATKIT_LARGE_READ_KB` | environment variable | 64 | size above which a whole-file read is refused |
| `STALE_AFTER_DAYS` | [session-info.mjs](../plugins/catkit/scripts/session-info.mjs) | 3 | age at which the handoff note is called STALE |
| `CATKIT_CONTEXT_WARN_TOKENS` | environment variable | 150000 | chat size at which [context-health](../plugins/catkit/scripts/context-health.mjs) first warns (our choice, not a limit of the model) |
| `WARN_AGAIN_EVERY` | [context-health.mjs](../plugins/catkit/scripts/context-health.mjs) | 100000 tokens | growth before it warns again |
| `NEW_CHAT_AFTER_COMPACTIONS` | [context-health.mjs](../plugins/catkit/scripts/context-health.mjs) | 2 | compactions after which it advises a new chat |
| `SHOW_ALL_UP_TO` | [run-quiet.mjs](../plugins/catkit/scripts/run-quiet.mjs) | 120 lines | shorter output is shown whole |

## Context health: what is automatic

| Sign | Caught how | What happens | You do |
| ---- | ---------- | ------------ | ------ |
| The chat grew large | before each prompt, from the session transcript | a warning to you and to Claude | close the session and start a new chat when convenient |
| The chat was compacted | Claude Code's `compact` session event | Claude is told to re-read and re-check, and gets branch, changed files and last commits read from Git | after the second time, start a new chat |
| The handoff note is old | at session start | it is marked STALE | check before relying on it |
| Documents are old | weekly reminder | listed by `/catkit:kit-check freshness` | approve the updates |

**Not caught:** a wrong statement by the model. No hook can tell that something Claude says is made up. What lowers the risk:
reading files before claiming, tests and the quality gate, a reviewer that starts without the chat's history, and "not
verified" for anything unchecked. The size warning reads a transcript format that Claude Code does not document, so an
update could silence it; the compaction event is documented.

## How they are tested

[tests/hooks/](../tests/hooks) runs each script the way Claude Code does, with calls that must be refused and calls that must
get through. Checked once in a real Claude Code 2.1.334 session on macOS: the plugin loaded, a normal read worked, reading
`.env` and `git push` were refused, and `run-quiet` ran as a command. In a second session all seven helpers loaded; the docs keeper (running on Sonnet) could create a document and was refused when it tried to create a code file. In a third session (a throwaway folder, warning size lowered) the large-chat warning reached both the user and Claude, and after `/compact` Claude received the context-health message. **Not yet tried in a real session:** the other helpers' limits, a second compaction. **Not tested:** a real Claude session on Windows, the PowerShell tool in a real session, and the
large-read hook and the start-of-session note inside a real session.
