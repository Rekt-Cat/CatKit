# CatKit: instructions for Claude Code

CatKit is a public Claude Code kit: a plugin marketplace holding helpers (subagents), skills, hooks and templates that other
projects install. It has **no runtime dependencies**: the scripts are plain Node (`.mjs`) and the Git hooks are plain `sh`,
so they run on macOS, Linux and Windows (Git Bash).

## Layout

- `.claude-plugin/marketplace.json`: the catalog (name `catkit`); `plugins/catkit/`: the one plugin (`agents/`, `skills/`,
  `hooks/hooks.json`, `scripts/`, `templates/`, `references/` are added step by step).
- `plugins/catkit/hooks/hooks.json` connects the hook scripts in `plugins/catkit/scripts/` (explained in `docs/HOOKS.md`);
  `plugins/catkit/bin/` holds commands that are on Claude's PATH while the plugin is enabled. Tests: `tests/hooks/`.
- `plugins/catkit/skills/<name>/SKILL.md`: the commands (explained in `docs/SKILLS.md`); they call programs with
  `${CLAUDE_PLUGIN_ROOT}`. Raise `version` in `plugin.json` (and add a changelog entry) for every release, or installed copies
  never update.
- `plugins/catkit/templates/project/`: what `setup-project` copies into other projects; some are copies of files here
  (`check-kit` keeps them equal). Never name a template so that Git ignores it.
- `plugins/catkit/references/`: text skills load on demand; `templates/user/`: what `install-user` adds to a computer.
- After changing a skill, agent or hook run `node scripts/build-docs.mjs` (README command list and `docs/CATALOG.md`).
- `scripts/`: `check-kit.mjs` (checks the kit's own files), `git-rules.mjs` (branch and commit message rules),
  `setup-hooks.mjs`; each has a `*.test.mjs` next to it. `run-report.mjs <project> <branch>` prints what a feature cost, from
  Claude Code's local session records (for judging kit changes; not part of the plugin).
- `.githooks/`: the Git hooks (secret scan, commit message check). `docs/guides/`: the setup guides.

## Commands

- `npm test`: the tests (Node's built-in runner). `npm run check`: `scripts/check-kit.mjs`.
- `node scripts/setup-hooks.mjs`: switch on the Git hooks in a fresh clone.
- Validate the manifests with `claude plugin validate .` and `claude plugin validate plugins/catkit` (Claude Code 2.1.3xx or
  newer has the command).

## Rules

- **This repository is public.** Never put in it: secrets or tokens, real `.env` values, a person's name, email address or
  machine path, an employer's or client's name, anything private. `scripts/check-kit.mjs` fails on machine paths, emails and
  the words in the git-ignored `private-words.local.txt`.
- Every agent description contains "Only when the owner asks" and every agent blocks the `Agent` tool (a helper must not start
  more helpers); a skill's folder name equals its `name`. `check-kit` enforces both.
- Plain words in documents; a Unity comparison only when asked. Say what is verified and what is not, and link the source.
- A guard needs a test for what it refuses **and** for what it must let through. Handle its own failure on purpose: safety
  guards fail closed, helpers do not block.
- Write a test with every script. Handle errors explicitly. No `any`-style shortcuts: small, named, reusable functions.
- Do not copy code from a project whose licence forbids it; credit ideas taken from others in `docs/CREDITS.md`.
- Commit only when the owner asks. No `Co-Authored-By` or "Generated with" lines. Claude never pushes.

## Project facts

- default-branch: main
- structure-ignore: plugins/catkit/templates, plugins/catkit/canary
- layers: plugins/catkit/scripts/lib/ !> plugins/catkit/scripts/quality-gate.mjs, plugins/catkit/scripts/context-health.mjs
- commit-scopes: plugin, agents, skills, hooks, templates, guides, docs, scripts, tests, ci, deps, release, kit

## Git workflow

- Never commit on `main`. Branch names: `<type>/<short-name>` with type `feat`, `fix`, `docs`, `refactor` or `chore`.
- Commit message: `type(scope): short title` (types: feat, fix, docs, refactor, test, perf, build, ci, chore, revert; scope from
  `commit-scopes` above; imperative, lowercase, at most 72 characters), then a body with Why, What, Tests, Risk and follow-up
  (required for feat, fix, refactor, perf and revert). Checked by `scripts/git-rules.mjs` in the hooks and in CI.
- Merge pull requests with merge commits; the owner pushes and merges.
