---
name: settings
description: Shows every CatKit setting of this project in one place and changes the ones you pick.
disable-model-invocation: true
argument-hint: "[setting value]"
---

Request: $ARGUMENTS

All settings come from `node "${CLAUDE_PLUGIN_ROOT}/scripts/settings.mjs"`; never invent one or edit the files by hand.

1. With a request naming a setting and a value, go to step 4.
2. Run the program without arguments and show its table.
3. Let the owner choose with the question tool (load it with ToolSearch if deferred; it takes at most 4 options, and the
   owner can always type another answer): first the group, or "Done"; then the setting (with more than 4, offer the most
   used and name the rest in the question); then the value, listing the recommended one first. For a command or a path, offer
   what you find in the project and let them type it. In a non-interactive run, show the table and stop.
4. Run `set <key> <value>` without `--apply` and say in a line what will change and where: a fact goes into `CLAUDE.md`,
   which the whole team gets once committed; `session-notes` stays on this computer. Never move the reviewer, architect or
   auditor to a weaker model without saying that it lowers the quality of checks; `fable` may need paid usage credits.
5. After a yes (choosing the value in the dialogue counts), run it again with `--apply`. If it says notes are already
   committed, ask separately before running the `git rm --cached` command it prints, and never commit.
6. Offer to change something else.
