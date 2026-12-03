# Benchmark: plain Claude Code against CatKit

Does the kit change the result, and what does it cost? Each task is run in three arms, each in a fresh throwaway project:

| Arm | Project | Prompt | Spending cap per session |
| --- | --- | --- | --- |
| `plain` | as it is, no plugin | the task | $1.50 |
| `setup` | set up with `setup-project`, plugin loaded | the task | $1.50 |
| `feature` | set up with `setup-project`, plugin loaded | `/catkit:feature` and the task | $6 |

## Tasks

| Task | Kind | What it asks | Hidden cases |
| --- | --- | --- | --- |
| `invites` | feature | team invitations with roles, expiry and revocation | 18 |
| `split` | bug | a bill that loses a cent, with the same cause in two other places | 11 |
| `uploads` | refactor | share repeated upload checks without changing their odd differences | 9 |

A hidden case named `stated:` is written in the prompt or the project's documents. One named `implied:` is an edge case a
careful developer should cover without being told. A run passes when every hidden case, the project's tests and the tests
it started with pass (for `uploads`, also when the shared code has moved). The kit's own quality gate is recorded beside the
result and never decides it.

## Fairness

- Same model, same sandbox, same permissions for every arm; web tools off; no user settings, MCP servers or memory.
- The task text is identical. Every session gets the same fixed reply after Claude's first answer ("approved, continue;
  take the option you recommend; do not commit"), and again while its work is unfinished, at most six turns. So a question
  is answered whether or not code was already written.
- `plain` and `setup` are scored twice: **before the reply** (what you get by accepting the first answer) and after it. The
  pipeline's first answer is a question by design, so it has only the final score. The reply may lead Claude to fix things a
  person would have let pass; the two scores show how much that matters.
- The hidden tests are copied in only after the session ends, and the sandbox cannot read this repository.
- A run that loaded the wrong plugins, or ended on a usage limit or an outage, is marked invalid and not counted.

## Running it

```
node benchmark/run.mjs --task invites --runs 1                 # shows the plan and the caps, runs nothing
node benchmark/run.mjs --task invites --runs 1 --go            # one task, three arms
node benchmark/run.mjs --go                                    # everything: 3 tasks x 3 arms x 3 runs
node benchmark/run.mjs --resume benchmark/.runs/<folder> --go  # after a stop: runs what is missing or invalid
```

Needs a Claude Code version that has `--plugin-dir` and the sandbox (`--claude <path>` picks one). Runs use your plan or
API budget; the script stops when paid extra usage starts or a usage window is 90% used. Raw results go to
`benchmark/.runs/` (ignored by Git: transcripts hold machine paths).

## Limits

Small JavaScript projects only; three runs per cell is weak evidence; the same people who made the kit wrote the tasks;
costs are figured at API list prices, also on a subscription.
