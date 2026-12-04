# Benchmark: plain Claude Code against CatKit

Does the kit change the result, and what does it cost? Each task is run in several arms, each in a fresh throwaway project:

| Arm | Project | Prompt | Spending cap per session |
| --- | --- | --- | --- |
| `plain` | as it is, no plugin | the task | $1.50 |
| `setup` | set up with `setup-project`, plugin loaded | the task | $1.50 |
| `quick` | set up with `setup-project`, plugin loaded | `/catkit:feature` and the task (`fix` or `refactor` where the task is one); an offer of the full run is **refused** | $3 |
| `full-allowed` | the same | the same, but an offer of the full run is **accepted**. Feature tasks only: `fix` and `refactor` make no offer | $6 |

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

## Beside the result

Two measures are recorded and never decide whether a run passed:

- **Later cases** (`tasks/<task>/later/`): differences found by reading the first runs, among them one judgement the task does
  not state (a removed member must not return through an older invitation). For the runs of 2026-12-04 they were written after
  the results were known; they are independent only for runs made after that.
- **Planted bugs** (`tasks/<task>/mutants.json`): each is one change to the reference solution. It counts as caught when a test
  the run left behind passes on the solution and fails on the change. A test that expects other behaviour than the solution
  cannot count, so a run with such tests gets a lower bound.

`node benchmark/rescore.mjs benchmark/.runs/<folder>` applies today's tests and bugs to the saved projects of an earlier run.

## Fairness

- Same model, same sandbox, same permissions for every arm; web tools off; no user settings, MCP servers or memory.
- The task text is identical. Every session gets a fixed reply after Claude's first answer ("approved, continue; take the
  option you recommend; do not commit"), and again while its work is unfinished, at most six turns. So a question is
  answered whether or not code was already written. The two pipeline arms get one extra sentence: no, or yes, to the full run.
- Every arm is scored twice: **before the reply** (what you get by accepting the first answer) and after it. The reply may
  lead Claude to fix things a person would have let pass; the two scores show how much that matters.
- Each result marks when the full run was offered (`askedFull`: call, cost and time so far, whether code existed) and when
  the architect started (`fullFrom`). The offer is recognised from the wording of the answer, so check the kept answers
  (`answers`) when it matters; the architect's start is read from the transcript. Helpers and requested models are listed.
- If quick never offers the full run, the two pipeline arms did the same thing and their difference is only chance.
- Each session's transcript, diff and final project (with the pipeline's plan and reports in `.catkit/runs/`) are kept.
- The hidden tests are copied in only after the session ends, and the sandbox cannot read this repository.
- A run that loaded the wrong plugins, or ended on a usage limit or an outage, is marked invalid and not counted.

## Running it

```
node benchmark/run.mjs --task invites --runs 1                 # shows the plan and the caps, runs nothing
node benchmark/run.mjs --task invites --runs 1 --go            # one task, every arm
node benchmark/run.mjs --arm plain,quick --go                  # two arms, all tasks, 3 runs
node benchmark/run.mjs --go                                    # everything, 3 runs
node benchmark/run.mjs --resume benchmark/.runs/<folder> --go  # after a stop: runs what is missing or invalid
```

Needs a Claude Code version that has `--plugin-dir` and the sandbox (`--claude <path>` picks one). Runs use your plan or
API budget; the script stops when paid extra usage starts or a usage window is 90% used. Raw results go to
`benchmark/.runs/` (ignored by Git: transcripts hold machine paths).

## Limits

Small JavaScript projects only; three runs per cell is weak evidence; the same people who made the kit wrote the tasks;
costs are figured at API list prices, also on a subscription.
