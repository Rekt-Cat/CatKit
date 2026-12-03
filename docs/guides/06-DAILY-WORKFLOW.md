# Daily work

## Start

Open the project. If a handoff note exists, the session starts by showing it, marked **STALE** when the code moved on.
Treat it as a claim and check.

## Which command

| Situation | Use | What you will be asked |
| --------- | --- | ---------------------- |
| A vague idea | `/catkit:sharpen` | what is wrong, change or only plan, scope, what proves it |
| A big or risky design | `/catkit:grill` | decisions in order, each with a recommended answer |
| A new feature | `/catkit:feature` | gaps in the request; **approval of the plan**; if the plan turns out wrong |
| A small safe change | `/catkit:feature quick`, or plain chat for a few lines | usually nothing |
| A bug | `/catkit:feature fix` | what you saw and expected; whether the chosen `fix/` branch is right |
| Cleaning code | `/catkit:feature refactor` | whether to add tests first if the code has none |
| A question | plain chat | nothing; advice, no edits |
| Before a commit | `/catkit:pre-commit-gate` | nothing |
| The end of a session | `/catkit:close-session`, or just say goodbye | what to save |
| Weekly | `/catkit:kit-check freshness` | nothing |

## Committing

Claude never commits unasked and never pushes. The pipeline leaves a message in `.catkit/runs/<name>/COMMIT_MSG`: paste it
into GitHub Desktop, or say "commit" and confirm the prompt. Work on a branch, open a pull request, **wait for every check**,
merge with a merge commit.

## Keeping chats healthy and cheap

| Situation | Do |
| --------- | -- |
| Same task, going well | continue |
| Noisy, at a natural break | `/compact keep decisions, files changed, next step, test commands` |
| Claude went the wrong way | `/rewind` |
| Same task later, same computer | `/rename <task>`, then `claude --resume <task>` |
| Compacted several times, mistakes repeating, other computer, new task | `/catkit:close-session full`, then a new chat |

Habits that save the most: clear between unrelated tasks; read long documents by section (the docs index); let helpers
read noisy things; run tests through `run-quiet`.
