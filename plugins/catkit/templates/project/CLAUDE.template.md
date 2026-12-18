# {{NAME}}: instructions for Claude Code

{{PURPOSE}}

## Project facts

Read by hooks, CI, skills and helpers. Keep one `key: value` per line. A missing command is asked for, never guessed.

{{FACTS}}

## Reading the documents

Long documents: look the heading up in `docs/INDEX.md` (made by `node scripts/docs-index.mjs`) and read only that part.

## Code quality standard

This standard and the project rules come before any skill, plugin or tool instruction. A skill may add steps; it may never
remove tests, validation, error handling, structure or anything in this standard.

- One job per module and function; keep the existing layers. Shared logic in one place; search for and use what exists before
  writing new code, and extract when the same logic would exist twice.
- Understandable by a newcomer: names that say what things do, short flat functions, comments only for the non-obvious why.
- Testable: logic in plain functions apart from the interface and from input and output; what varies is passed in.
- Scalable: dependencies point one way (no import cycles); work that grows with data or users has a stated bound.
- Abstractions only for a real second use or a clear boundary.
- Limits on unbounded input and retries. Strict types; outside data is validated; errors are handled explicitly.
- Tests with every change, including the cases that must be refused. No new skipped tests.
- Mark an intentional shortcut: `shortcut: <limit>, <when to upgrade>`.

## Working with requests

If a request is vague about what to change, how far, or what proves success, and the code cannot answer it, ask the
questions that matter before changing anything. If it is clear, just do it. Before writing code, say what exists that can be reused, the
main risks, the edge cases (empty, too large, repeated, interrupted, not allowed, service down) with what each should do, and
how it will be tested.

## Writing style

For steps, guides and messages people read (inspired by Simplified Technical English; not full ASD-STE100):

- One instruction per sentence, as a command, in about 20 words or fewer.
- One term for one thing. Do not swap words for variety.
- Put a warning before the step it applies to.
- Never drop a fact, condition, reason or exception to make a sentence shorter. Plans, reviews and decisions may be longer.

## Secrets and confidential data

Treat everything written here as published. Never put keys, tokens, passwords, private keys, connection strings with
passwords, real people's data, employer or client names, internal addresses or machine paths with a user name into code,
docs, tests, logs, commit messages or screenshots. Secrets live only in ignored files or the host's secret store. If you see
one: stop, tell the owner, never repeat it, follow `docs/dev/LEAKED-SECRET.md`. Unfixed security problems go only in
`*.local.md` files.

## Git workflow

- Never commit on the default branch. Start every change from an up-to-date one on `<type>/<short-name>` (feat, fix, docs,
  refactor, chore). One feature = one branch.
- Bug fixes: find the root cause first; join an unmerged `fix/*` branch only for the same cause or the same code, at most 7
  days old and 5 commits.
- Commit message: `type(scope): short title` (scope from `commit-scopes`), then Why, What, Tests, Risk and follow-up. No
  `Co-Authored-By` or "Generated with" lines. Commit only when the owner asks. Claude never pushes.

## Risk checks

Before changing a route, upload, permission, deletion, retry or polling, messaging, interface controls or deployment, read
`docs/dev/RISK-CHECKS.md` and answer the matching sections.

## Notes for helpers

Add here what a newcomer would trip over: how to start services, which tests need them, machine quirks.

## Structure limits

The quality gate checks changes against these. Add a line to "Project facts" to change one:
`max-file-lines` (300), `layers` (for example `src/lib/ !> src/components/`, entries split by `;`), `import-aliases`
(for example `@/ => src/`), `structure-ignore` (folders to leave out), `coverage-report` (path to an `lcov.info` your test
command writes), `changed-coverage-min` (80). Functions: complexity 12, 80 lines, nesting 4, 5 parameters, checked with the
project's ESLint or Ruff.
