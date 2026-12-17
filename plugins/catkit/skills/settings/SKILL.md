---
name: settings
description: Opens a popup with the CatKit settings of this project, so you pick what to change instead of reading a list.
disable-model-invocation: true
argument-hint: "[setting value]"
---

Request: $ARGUMENTS

The settings come from `node "${CLAUDE_PLUGIN_ROOT}/scripts/settings.mjs"`; never invent one or edit the files by hand.

**Do not print a table or a list of settings.** The owner chooses in a popup. Your first action, before any text, is to load
the question tool with ToolSearch (`select:AskUserQuestion`) if it is not already available.

With a request naming a setting and a value: run `set <key> <value>` without `--apply`, say in a line what changes and
where, and after a yes run it with `--apply`. Otherwise:

1. Run `settings.mjs menu` and call the question tool with the `questions` it printed, **unchanged**. The answer names a
   group.
2. Run `settings.mjs menu "<group>" 1` and call the question tool with its `questions`, unchanged. For each question, in
   order, run `settings.mjs answer <key> "<the answer>"` with the matching entry of `keys` (the answer may be a typed
   value). Choosing in the popup is the yes. Say each result in one line. If it fails, show its reason and go on.
3. If the printed `page` says there are more (`1 of 2`), repeat step 2 for the next page, then go back to step 1. Stop when
   the owner closes the popup.

Say where a change lives: a setting that is a fact goes into `CLAUDE.md`, which the whole team gets once committed (you
never commit); session notes stay on this computer. If saving notes as local reports files that are already committed, ask
separately before running the `git rm --cached` command it prints. `fable` may need paid usage credits.

If the question tool is missing or the run is not interactive, run `settings.mjs` without arguments, show that list and stop.
