# Why the kit is built this way

| Decision | Why | Rejected |
| -------- | --- | -------- |
| A plugin marketplace | one install command, versioned, works on every system | submodules and symlinks (break on Windows and fresh clones); templates only (no updates) |
| Plain Node scripts and `sh` hooks, no dependencies | runs on macOS, Linux and Windows; nothing to audit but our own code | `jq` and bash scripts (missing on Windows); husky everywhere (needs Node projects) |
| Strong models only where mistakes are expensive | architect, auditor and the reviewer of full or risky runs on Opus; the rest on Sonnet | one model for everything; the strongest by default (may cost extra) |
| `/catkit:do feature` is quick by default; full is asked for (0.9.0) | the full pipeline cost about 10 times plain chat in a small trial of our own | full by default; switching to full without asking; moving to a stronger reviewer when full is declined |
| `fix` is done by the main chat with one reviewer (0.10.0) | in a trial run the helpers' fresh starts made it slow: 9 minutes, much of it handing work over and reviewing | debugger and tester on every bug; dropping the Opus review of risky bugs, which caught a real problem |
| `fix` repairs broken edge cases in the functions it changes, tests calculations on generated inputs and rechecks every serious finding (0.10.0) | trial runs noticed a crash case and a precision bug but only listed them; speed must not cost correctness | listing everything outside the reported bug; no second review for small fixes; fixing problems anywhere in the project |
| Committing is its own command that asks first; the pipeline still never commits (0.10.1) | the owner asked to stop copying messages by hand, and a commit should still be a choice about shown files and text | the pipeline committing by itself; a command that pushes or opens the pull request (the guard blocks pushes) |
| Big changes are built in slices, with a failure table in the plan, a self-check before review, documents after the fixes, narrow rechecks and a choice about minor findings (0.17.0) | one run reviewed 76 files and about 14k added lines at once: the serious findings were failure paths nobody had planned, and rounds had no end | a hard cap on rounds (removed in 0.10.3); fixing every finding before handover; minor findings written down and never raised again |
| Session notes are local by default, asked once per clone, and every setting is in `/catkit:settings` (0.18.0) | in a shared repository personal notes were about to be committed with the team's code; settings were spread over facts, commands and variables | tracked by default; storing the choice in the committed `CLAUDE.md`; editing user-level settings for the variables |
| Engineering rules are one file by role, each rule with its reason, breakable with a stated reason (0.19.0) | the kit named modularity and reuse only in the review, so duplicates were found late; helpers are a team, but new helpers would cost runs | a new helper per role; rules as fixed steps (would cap stronger models); rules without reasons |
| UI rules are one file of guidelines with reasons, breakable with a stated reason; a direction is chosen by the owner before the mock-up when the project has no design (0.20.0) | research found no controlled proof that skills make UI less generic, only that render-and-critique loops help; bans just move the model to another default | a ban list as the main tool; installing outside design skills that run hooks; a design script before we know the rules help |
| `/catkit:do ui` designs only, and the handoff message starts with the command, with a plain form and a switchable hint (0.20.0) | a pasted plain message never started the pipeline, because only a typed command does; a design should be possible without building | making the pipeline start by itself; a hint that cannot be turned off; building a mock-up for every direction |
| One command runs the pipeline, with stops | you decide when to spend | helpers started automatically |
| Guards judge the command, not the text | fewer false blocks | searching the whole line for words |
| Safety guards fail closed; helpers never block | a broken guard must not silently allow | all hooks fail open |
| `run-quiet` is a command | rewriting commands upsets permission prompts | a hook that edits commands |
| Structure checks judge the change, not the whole project | old code does not block new work | whole-project limits |
| Function limits run through the project's own ESLint or Ruff with extra rules on the command line | real parsers, no config edits, no packages added by the kit | writing our own parser; editing project configs |
| Context health warns and re-supplies facts, never acts | only you know whether a break is a good one | blocking compaction; automatic new chats or notes |
| Templates are proven by building throwaway projects in CI | what is copied into projects is what gets tested | committed example projects that drift from the templates |
| The canary judges with hidden tests | Claude cannot write to a test it has not seen | trusting the run's own report |
| A few writing rules of our own | clearer steps without losing facts | full ASD-STE100; installing an outside writing plugin |
| Setup never overwrites | existing projects keep their files | forcing the templates |
| Handoff is a checked file, read at start | a new chat does not begin blind | writing it automatically when a session ends (no time to do it well, no questions) |
| Outside skills are optional and pinned to a commit | they run with your rights | installing them with the kit; community registries |

Ideas taken from other projects: [CREDITS.md](CREDITS.md). Outside plugins: [THIRD-PARTY.md](THIRD-PARTY.md).
