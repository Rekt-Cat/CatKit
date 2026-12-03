# Changelog

All notable changes to CatKit. The plugin version is in `plugins/catkit/.claude-plugin/plugin.json`; every release gets an
entry here (`scripts/check-kit.mjs` checks that they match). Read the entry before updating a project.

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
