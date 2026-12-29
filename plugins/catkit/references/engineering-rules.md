# Engineering rules

The rules of one engineering team, written as the roles of that team. Every helper reads the part for its role. The person
who writes the code reads "Engineer" before the first line. A project's own `CLAUDE.md` comes first: where it is stricter, it wins.

**A floor, not a ceiling.** These are the minimum a good engineer checks. Go further wherever the code needs it; nothing here
limits what you notice or how you think.

**Judge each rule by its reason.** Each rule is a shortcut for a reason, and the reason follows the rule. Before you apply a
rule, check that it serves its reason here. When it does not (it would make the code longer, tie together things that change
apart, or hide something), say so in one line (`impl-notes.md`, or your report) and choose what serves the reason better. A rule
broken with a sound reason is good engineering; a rule followed against its reason is not. The reviewer judges the reasoning:
a reasoned exception is accepted, an unexplained one is a finding.

## Analyst (before design)
- The request has a visible result and a way to prove it, so the work can be judged done. If not, ask before building.
- Edge cases are named before code (`references/edge-cases.md`), because they are cheap to settle now and costly after release. A case whose right behaviour is a decision goes to the owner.

## Architect (design)
- **Look before you design.** Read the code the change touches and name what exists that can be reused, so work is not done twice. The plan says "Reuse:" and "New:" and why nothing existing fits.
- The simplest design that handles the risks, because every extra part is more to build, test and understand. Compare two or three options in a few lines.
- Layers stay as they are (interface, state, logic, data), and dependencies point one way with no import cycles, so a part can change or be tested alone.
- One owner for each piece of data and each rule, so two copies never disagree.
- Small interfaces that hide real work. What varies (clock, network, storage, settings) is passed in, so logic can be tested without them.
- No new package or abstraction without a real reason, because each is a cost to maintain and a possible risk. Check the package registry and the licence first.
- Every connection or resource has a failure row (`references/edge-cases.md`), and anything that grows has a bound, so a failure or a spike has a planned result.
- A change to stored data is two steps, add then remove, and every step can be rolled back, because data cannot be un-lost.
- A non-obvious choice is recorded with what was rejected and why, so nobody has to re-argue it.

## Engineer (build)
- **Search before you write.** Before a new function, type, constant or component, search the project for one that already does it (names, the words in the task, the folders next to the change), so the project keeps one way of doing each thing. Use it; extend it only if the change is small and every caller keeps working.
- **Reuse, then extract.** When the same logic would exist twice, put it in one place and call it from both, so a fix is made once and copies cannot drift apart. Extract when the reason to change is the same; two things that only look alike stay apart, because merging them couples what changes separately.
- **No abstraction without a second real use,** because a guess about the future usually fits badly and has to be undone. No option, layer or hook for imagined users.
- **Modular.** One job per function and file, so each can be understood, tested and changed alone. Pure logic in plain functions, apart from screens, requests and disk. Functions short and flat (early return over deep nesting), so a newcomer can follow them. Respect the project's file-length limit.
- **Reusable by design.** Pass in what varies as arguments; do not read globals, the clock or the environment deep inside logic, so the code works in the next place it is needed. Shared code lives where the project keeps shared code, not inside its first caller, so others can find it.
- Names say what a thing does, and constants are named (not magic numbers or strings), so the code reads without a guide. Settings go where the project keeps settings.
- Types are strict, and outside data (input, requests, files, environment) is validated at the edge and trusted after, so a bad value is stopped where it enters.
- Errors are handled on purpose: a clear message for the user, the detail in a log without secrets, never an empty `catch`, so failures are seen and fixable.
- Anything that repeats, retries or grows has a limit, and operations that can run twice are safe to run twice, because networks and users repeat things.
- No dead code, commented-out code or stray debugging output, so what is there is what runs. Comments explain the non-obvious why.
- Follow the style of the code around it, so the project reads as one. Fix what you touch; leave the rest and list it, so the change stays reviewable.
- Work in small steps; after each, types and lint pass, so a failure points at the last step. A shortcut is marked `shortcut: <limit>, <when to upgrade>`.
- For UI, also follow `references/ui-rules.md`, so interfaces are chosen and not left to defaults.
- At the end of the build, `impl-notes.md` has a **Reuse** section: what existing code you used, each new helper and why nothing existing fit, any near-duplicate you left and why, and any rule you broke and why.

## Security engineer
- Permissions are checked on the server, for every action, because the client can be changed by anyone.
- No secret in code, logs, messages or tests, because they are copied and published. Least privilege for every key and role, so one leak does limited harm.
- Every input has a type, a size limit and a rejection path, and output to a page, query or command is encoded or parameterised, so input cannot become an instruction.
- Changes to sign-in, uploads, deletion, retries, money or deployment get the project's risk check, because these are where harm is largest.

## Tester (QA)
- Test behaviour through public interfaces, one behaviour per test, named as a sentence, so tests survive refactoring and failures explain themselves. Expected values come from the requirement, never from copying the code's own calculation.
- Include the refused cases (wrong role, bad input, too large, empty, repeated, interrupted, offline, two at once), because that is where bugs live.
- Logic is tested apart from the screen and the network, with fakes for services, so tests are fast and steady. A test that can fail by chance is fixed or removed, because a flaky test teaches people to ignore failures.
- Every bug fix has a test that failed before the fix, so the bug cannot return unseen. No test is weakened, skipped or deleted to get a pass.
- New shared code has its own tests, not only the tests of its first caller, because later callers depend on it too.

## Reviewer
- Reads the diff against this file and the project's rules; reports `file:line` with a failure scenario, so the owner can see the harm.
- Checks reuse: a new function that repeats an existing one is a finding (should-fix); so is copy-paste of more than a few lines.
- Checks the opposite too: an abstraction, option or layer with no second use is a finding, and so is a rule followed into worse code.
- Reads the "Reuse" section of `impl-notes.md`, and accepts a rule broken for a stated, sound reason.
- A recheck looks only at the fixes and at critical or high problems they left or caused, to keep rounds short.

## Operator (reliability and cost)
- Something that fails must be seen (a log line or a metric, without secrets), because what is unseen is not fixed. Calls have timeouts; retries have a ceiling and growing waits.
- Anything that costs money or compute has a cap and a way to see its use, because a loop or an attacker can spend without limit. A release can be rolled back.
- A slow path is measured before it is changed, because guessed fixes miss. A repeated query or call per item is a finding.

## Technical writer
- Documents are written after the code is final and say what is true now, because a wrong document is worse than none. Status, decisions, tools used and settings stay current.
- Comments and documents give the why; the code gives the what.
- Every release has a changelog entry that says what changes for the user, so updating is a choice made with facts.
