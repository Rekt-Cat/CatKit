# Catalog

Everything the kit installs, made from the files themselves by `scripts/build-docs.mjs`. Do not edit.

## Commands

| Command | What it does | Starts when |
| --- | --- | --- |
| `/catkit:close-session [full]` | Closes a work session so the next one does not start blind. Use when the owner signs off ("done for today", "thanks, see you tomorrow", "let's wrap up") or asks for a handoff. Not when the message also asks for more work. It first only looks, and writes nothing without the owner's yes. | you, or Claude when it fits |
| `/catkit:commit [a note about the change]` | Commits the current change after your yes. Checks it, picks its files, writes the title and body, shows both and asks. Never pushes. | you type it |
| `/catkit:cost-limits-review` | Walks the spending checklist for each outside service and for Claude usage: what is free, what happens beyond it, and whether a cap exists. | you type it |
| `/catkit:decision-log [decision]` | Adds a dated entry to the project's decision log: what was chosen, what was rejected and why. Use when a non-obvious choice has just been made. | you, or Claude when it fits |
| `/catkit:deps-secrets-audit` | Checks dependencies for known problems and the history for leaked secrets, and reports without changing anything. | you type it |
| `/catkit:do feature [full] \| fix \| refactor \| ui  <what you want>` | Takes a change from request to commit message (plan, branch, code, tests, review, quality gate). Quick by default and asks before going full, which adds the architect and your approval of its plan. Kinds: feature, feature full, fix, refactor, and ui (design a UI only, builds nothing). Never commits. | you type it |
| `/catkit:explain <topic>` | Explains a tool, concept or piece of this project in full, in plain words. | you type it |
| `/catkit:grill <design or idea>` | A deeper interview for a big, risky or vague design, as a tree of decisions asked in the right order. Changes no code. | you type it |
| `/catkit:install-user` | Adds the kit's personal baseline (deny and ask rules, working style, private-words file) to this computer's user settings, after showing the plan. | you type it |
| `/catkit:kit-check` | Compares a project with the kit's templates, or with "freshness" lists documents that may be out of date. | you type it |
| `/catkit:pr [who will read it, or what to stress]` | Writes the title and description of a pull request for this branch from what it really adds to the default branch, ready to paste. Never pushes or opens it. | you type it |
| `/catkit:pre-commit-gate` | Runs the project's checks and the quality gate on the current change, scans it for secrets, and drafts the commit message. Never commits. | you type it |
| `/catkit:risk-check [files or change]` | Answers the project's risk checklist for a change: cost and limits, stored data, permissions, accessibility, messages, secrets and supply chain. Use before or after changing routes, uploads, permissions, deletion, retries, messaging, interface controls, dependencies or deployment. | you, or Claude when it fits |
| `/catkit:set-models [helper model]` | Shows or changes which model each CatKit helper uses in this project. | you type it |
| `/catkit:settings [setting value]` | Opens a popup with the CatKit settings of this project, so you pick what to change instead of reading a list. | you type it |
| `/catkit:setup-project [web\|python\|unity\|android]` | Adds the kit's project files (CLAUDE.md, Git hooks, secret scan, CI, docs) to a new or existing project, showing the plan first and never overwriting a file. | you type it |
| `/catkit:sharpen [rough idea]` | Turns a vague request into a detailed brief by reading the project first and asking only the few questions that cannot be answered from it. Changes no project file; saves the brief under .catkit/ only after a yes. | you type it |
| `/catkit:threat-model <feature, service or saved brief name>` | Writes a plain-words threat model for a new feature or outside service, from the sharpened brief if there is one. | you type it |
| `/catkit:update` | Updates the installed CatKit plugin to the latest version after you agree, and says what changed and that a restart is needed. | you type it |
| `/catkit:version [offline]` | Shows which CatKit version is installed, whether GitHub has a newer one, and what the newer versions changed. | you type it |
| `/catkit:vet-extension <repository or folder>` | Reads every file of an outside skill, plugin, hook or server before anything runs, and recommends adopt, adopt selectively or skip. | you type it |
| `/catkit:what-we-used [what was added]` | Updates the project's list of tools and libraries with real installed versions. Use after something new was installed or introduced. | you, or Claude when it fits |
| `/catkit:whats-new [topic]` | Checks what changed in Claude Code, its models and its token-saving features since the kit's notes were last verified, and proposes the kit changes that follow. | you type it |

## Helpers

| Helper | Model | Effort | Turn limit | Tools | What it does |
| --- | --- | --- | --- | --- | --- |
| architect | opus | high | 200 | Read, Grep, Glob, Bash, Write, Edit, WebFetch, WebSearch | Plans big or risky changes (design, data, security, deployment) before code is written, and writes the plan as a document. Not for small fixes. Only when the owner asks. |
| auditor | opus | high | 200 | Read, Grep, Glob, Bash, WebFetch, WebSearch | Audits a whole project for leaked secrets, vulnerable dependencies, risky CI permissions and uncapped spending, and reports without editing. For before a deployment or about monthly. Only when the owner asks. |
| debugger | sonnet | high | 200 | Read, Grep, Glob, Bash, Edit, Write | Finds the root cause of a bug with evidence, writes a failing test, then fixes the cause. Only when the owner asks. |
| docs-keeper | sonnet | medium | 200 | Read, Grep, Glob, Bash, Edit, Write | Brings the project's documents up to date with the code (status, decisions, tools used, settings), changing documents only. Only when the owner asks. |
| refactorer | sonnet | high | 200 | Read, Grep, Glob, Bash, Edit, Write | Restructures code covered by tests without changing its behaviour, proving it with the unchanged tests. Only when the owner asks. |
| reviewer | opus | high | 200 | Read, Grep, Glob, Bash | Reviews a change for bugs, security holes, data loss, cost and broken project rules, and reports without editing. Only when the owner asks. |
| tester | sonnet | medium | 200 | Read, Grep, Glob, Bash, Edit, Write | Writes and runs tests for a feature or a bug fix and reports failures, without changing application code. Only when the owner asks. |

## Hooks

| Hook | When | For | Blocks if it breaks | Purpose |
| --- | --- | --- | --- | --- |
| guard-secrets | PreToolUse | Read\|Edit\|Write\|NotebookEdit\|Grep\|Bash\|PowerShell | yes | PreToolUse guard: Claude must not read or write secret files, print the machine's secrets, or write something that looks like a real key into a file. |
| guard-commands | PreToolUse | Bash\|PowerShell | yes | PreToolUse guard for shell commands: refuses what can destroy work, publish, deploy or rewrite history. |
| guard-agent-scope | PreToolUse | Edit\|Write\|NotebookEdit | yes | PreToolUse guard for file edits made by CatKit's helpers: each one may only write where its job is (the tester writes tests, the docs keeper writes documents, the reviewer writes nothing). |
| guard-large-read | PreToolUse | Read | no | PreToolUse for Read: a very large file read whole fills the context (and is sent again with every later request). |
| format-file | PostToolUse | Write\|Edit | no | PostToolUse for Write and Edit: formats the file with the project's own formatter, if it has one. |
| warn-large-write | PostToolUse | Write | no | PostToolUse for Write: tells Claude when it wrote a very large file or wrote into a folder that is built or downloaded. |
| session-info | SessionStart | startup\|clear | no | SessionStart: a few lines Claude should know before the first prompt: missing safety setup, and the handoff note of the last session with a STALE warning when the code has moved on. |
| context-health | SessionStart | compact | no | Context health: warns you when the chat has grown large, and after a compaction gives Claude fresh facts from Git so it does not work from a blurred summary. |
| context-health | UserPromptSubmit |  | no | Context health: warns you when the chat has grown large, and after a compaction gives Claude fresh facts from Git so it does not work from a blurred summary. |
