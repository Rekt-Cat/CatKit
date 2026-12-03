# Why the kit is built this way

| Decision | Why | Rejected |
| -------- | --- | -------- |
| A plugin marketplace | one install command, versioned, works on every system | submodules and symlinks (break on Windows and fresh clones); templates only (no updates) |
| Plain Node scripts and `sh` hooks, no dependencies | runs on macOS, Linux and Windows; nothing to audit but our own code | `jq` and bash scripts (missing on Windows); husky everywhere (needs Node projects) |
| Strong models only where mistakes are expensive | architect, reviewer and auditor on Opus; the rest on Sonnet | one model for everything; the strongest by default (may cost extra) |
| One command runs the pipeline, with stops | you decide when to spend | helpers started automatically |
| Guards judge the command, not the text | fewer false blocks | searching the whole line for words |
| Safety guards fail closed; helpers never block | a broken guard must not silently allow | all hooks fail open |
| `run-quiet` is a command | rewriting commands upsets permission prompts | a hook that edits commands |
| Setup never overwrites | existing projects keep their files | forcing the templates |
| Handoff is a checked file, read at start | a new chat does not begin blind | writing it automatically when a session ends (no time to do it well, no questions) |
| Outside skills are optional and pinned to a commit | they run with your rights | installing them with the kit; community registries |

Ideas taken from other projects: [CREDITS.md](CREDITS.md). Outside plugins: [THIRD-PARTY.md](THIRD-PARTY.md).
