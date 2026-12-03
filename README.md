# CatKit

A Claude Code kit: helpers (subagents), skills, safety hooks and project templates, kept in one place so every project starts
with the same careful setup and can improve it later. For web, Unity, Android and Python projects.

> **Status: early (version 0.6.0).** The structure, the checks, the safety hooks, the helpers, seventeen skills, the project
> templates and the optional outside skills below exist. **No real project has used it yet**: nothing in this README claims
> otherwise, and results are filled in only when they have been measured.

## What exists today

| Part | What it does | Where |
| ---- | ------------ | ----- |
| Plugin and marketplace | The files Claude Code reads to install the kit (validated with `claude plugin validate`) | [marketplace.json](.claude-plugin/marketplace.json), [plugin.json](plugins/catkit/.claude-plugin/plugin.json) |
| Kit checks | Checks the manifests, every agent and skill file, hook files, links, and that nothing personal (machine paths, emails, your private words) is in a public repository | [check-kit.mjs](scripts/check-kit.mjs) |
| Git rules | Branch names and commit messages: `type(scope): title`, a body for features and fixes, no attribution lines | [git-rules.mjs](scripts/git-rules.mjs) |
| Git hooks | Scan commits, commit messages and pushes for secrets (gitleaks), refuse commits on `main` | [.githooks/](.githooks) |
| Skills | `/catkit:sharpen` (vague request to clear brief), `/catkit:feature` (plan, your approval, build, test, review, quality gate; never commits) and `/catkit:close-session` (a handoff note so the next chat does not start blind) | [docs/SKILLS.md](docs/SKILLS.md) |
| Project setup | `/catkit:setup-project` adds the safety and workflow files to a new or existing project, never overwriting | [new project](docs/guides/03-NEW-PROJECT.md), [existing project](docs/guides/04-EXISTING-PROJECT.md) |
| Records, audits and upkeep | `grill`, `risk-check`, `threat-model`, `deps-secrets-audit`, `cost-limits-review`, `decision-log`, `what-we-used`, `explain`, `vet-extension`, `pre-commit-gate`, `set-models`, `kit-check`, `install-user` | [docs/SKILLS.md](docs/SKILLS.md) |
| Outside skills (optional) | diagram-design, Cloudflare security-audit, unslop, each pinned to a reviewed commit | [docs/THIRD-PARTY.md](docs/THIRD-PARTY.md) |
| Upkeep | Docs index (read one section, not a whole file), weekly freshness check, documents that must change with code | [docs/UPKEEP.md](docs/UPKEEP.md) |
| Seven helpers | architect, reviewer, tester, debugger, refactorer, docs-keeper, auditor: each with a model chosen for the job and limits on what it may write. They run only when you ask | [docs/MODELS.md](docs/MODELS.md) |
| Safety hooks | Stop Claude reading secret files, pushing, force-deleting or deploying; ask for part of a very large file; warn at session start | [docs/HOOKS.md](docs/HOOKS.md) |
| `run-quiet` | Short test and build output that never hides a failure, with the full log kept | [run-quiet.mjs](plugins/catkit/scripts/run-quiet.mjs) |
| CI | Tests and checks on macOS, Linux and Windows; secret scan of the whole history; one required check | [kit-ci.yml](.github/workflows/kit-ci.yml) |
| Setup guides | Setting up a computer, step by step | [docs/guides/](docs/guides/00-START-HERE.md) |

## Install

Inside Claude Code:

```
/plugin marketplace add Rekt-Cat/CatKit
/plugin install catkit@catkit
```

Full steps, including the secret scanner the hooks need: [macOS and Linux](docs/guides/01-NEW-COMPUTER-MAC-LINUX.md),
[Windows](docs/guides/02-NEW-COMPUTER-WINDOWS.md). Update after reading the [changelog](CHANGELOG.md).

## Planned, not built yet

A set of command
reference tables generated from the skills themselves.

## Honest limits

- A kit cannot add knowledge to a model. It makes the model follow a careful process and checks the result.
- Git hooks can be skipped (GitHub Desktop's "Commit anyway", `--no-verify`), so CI and GitHub's push protection are the
  backstop.
- The safety hooks judge the command Claude is about to run; a script or another language can get around them.
- Not tested yet: any of the hooks on Windows.

## Results

_Coming after the first projects use it. Planned measurements: tokens and cost per task with and without the kit, tests
passing first time, problems caught by the gates, secrets blocked. Each result will list its method, date and raw data._

## Contributing and licence

[MIT](LICENSE). Ideas taken from other projects are credited in [docs/CREDITS.md](docs/CREDITS.md). Rules for working on the
kit are in [CLAUDE.md](CLAUDE.md).
