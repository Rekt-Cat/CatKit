# Changelog

All notable changes to CatKit. The plugin version is in `plugins/catkit/.claude-plugin/plugin.json`; every release gets an
entry here (`scripts/check-kit.mjs` checks that they match). Read the entry before updating a project.

## 0.1.0 (unreleased)

- First skeleton: marketplace and plugin manifests, repository checks (`scripts/check-kit.mjs`), the Git rules check,
  Git hooks with a secret scan, and CI on macOS, Linux and Windows.
- Claude Code safety hooks: `guard-secrets`, `guard-commands`, `guard-large-read`, `session-info`, and the `run-quiet`
  command (see docs/HOOKS.md).
- Seven helpers: architect, reviewer, tester, debugger, refactorer, docs-keeper and auditor, each with its own model, turn
  limit and tools (docs/MODELS.md), and `guard-agent-scope`, which keeps each one's file edits to its job. No skills yet.
