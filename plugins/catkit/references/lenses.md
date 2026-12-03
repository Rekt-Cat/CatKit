# Engineering lenses

Read only the sections that apply to the change. Each lists questions an experienced engineer would ask before writing code.
Answering them does not add knowledge; it makes sure the knowledge is used.

## Interface and experience
Who owns this state? What shows while loading, when empty, when failing? Keyboard, focus, names, contrast? Small screens?

## Backend and APIs
What is validated at the boundary? Safe to retry? What does an error look like? Pagination, size and rate limits, versions?

## Data
How are things related and who owns them? Migration in two steps (add, then remove)? Indexes, transactions, delete, backups?

## Security
Who may do this, and is it checked on the server? What can an old or removed account still do? Injection, uploads, secrets,
least privilege, abuse?

## Concurrency and sync
Two at once? Order? Offline and reconnect? Retries with growing waits, a ceiling and a stop?

## Performance and scale
What grows without limit? Repeated queries, memory, caching, the slowest path at ten times the load?

## Reliability and cost
What fails, and how would we know? Timeouts, logs without secrets, rollback. What does it cost, and what caps it?

## Testing
What proves it? Which cases must be refused? Real services or fakes? What would make the test flaky?

## Mobile, games and AR
Lifecycle and interruption, battery, permissions, device range, frame budget, build size, keys inside a shipped build.

## AI features
Context size and cost per use, what untrusted text can make the model do, how answers are checked.
