# Daily work

## Start

Open the project. If a handoff note exists, the session starts by showing it, marked **STALE** when the code moved on.
Treat it as a claim and check.

## Which command

| Situation | Use | What you will be asked |
| --------- | --- | ---------------------- |
| A vague idea | `/catkit:sharpen` | what is wrong, change or only plan, scope, what proves it |
| A big or risky design | `/catkit:grill` | decisions in order, each with a recommended answer |
| A new feature | `/catkit:feature` (quick) | usually nothing; **whether to go full** if it is risky or big |
| A risky or big feature | `/catkit:feature full` | gaps in the request; **approval of the plan**; if the plan turns out wrong |
| A few lines, no risk | plain chat | nothing |
| A bug | `/catkit:feature fix` | what you saw and expected; whether the chosen `fix/` branch is right |
| Cleaning code | `/catkit:feature refactor` | whether to add tests first if the code has none |
| A question | plain chat | nothing; advice, no edits |
| Committing | `/catkit:commit` | **yes or no** to the files and message |
| Checking without committing | `/catkit:pre-commit-gate` | nothing |
| A pull request | `/catkit:pr`, then paste its text into GitHub | nothing |
| The end of a session | `/catkit:close-session`, or just say goodbye | what to save |
| Weekly | `/catkit:kit-check freshness` | nothing |

## Committing

Claude never commits unasked and never pushes. Type `/catkit:commit`: it shows the files and the message and commits after
your yes. You can also paste the pipeline's message (`.catkit/runs/<name>/COMMIT_MSG`) into GitHub Desktop. Push, run
`/catkit:pr` for the pull request's title and description, **wait for every check**, merge with a merge commit.

## Keeping chats healthy and cheap

| Situation | Do |
| --------- | -- |
| Same task, going well | continue |
| Noisy, at a natural break | `/compact keep decisions, files changed, next step, test commands` |
| Claude went the wrong way | `/rewind` |
| Same task later, same computer | `/rename <task>`, then `claude --resume <task>` |
| Compacted several times, mistakes repeating, other computer, new task | `/catkit:close-session full`, then a new chat |

The kit warns you by itself when a chat grows large or has been compacted ([what is automatic](../HOOKS.md#context-health-what-is-automatic)).
It never starts a new chat or writes a note without you.

## Structure and edge cases

Plans list the edge cases with what each should do: correct them at the first stop, that is where your knowledge counts most.
The quality gate fails a new import cycle, a broken layer rule, a new file over 300 lines, a new function that is too complex
(needs ESLint or Ruff in the project) and, with a `coverage-report` fact, new lines the tests never run. It warns about
repeated blocks. The limits are "Project facts" you can change. Whether a design is good stays your judgement and the
reviewer's.

Habits that save the most: clear between unrelated tasks; read long documents by section (the docs index); let helpers
read noisy things; run tests through `run-quiet`.
