# Edge cases

Go through this before writing code and list only the cases that can really happen to this change. For each, write the
**expected behaviour** and **the test that proves it**. When the expected behaviour is a product decision (what should the
person see?), ask the owner; never invent it. A case that is left unhandled on purpose is listed with the reason.

| Kind | Ask |
| ---- | --- |
| Nothing there | empty list, empty text, missing field, null, first ever use, deleted meanwhile? |
| Too much | very large input, very long text, thousands of items, deep nesting, quota reached? |
| Boundaries | zero, one, many; exactly the limit and one past it; negative; rounding? |
| Wrong shape | wrong type, broken file, unknown value, old stored data, unexpected characters and languages? |
| Time | time zones, month and year ends, expiry during the action, clocks that differ? |
| Twice or at once | double click, repeated request, two people, two tabs, an older reply arriving last? |
| Interrupted | offline, timeout, reload or app closed halfway, partial write, retry after success? |
| Not allowed | signed out, wrong role, access removed during the action, someone else's id? |
| Dependencies | service down, slow, rate limited, returns an error or something unexpected? |
| Place | small screen, keyboard only, old browser or device, low memory, another operating system? |

## Failure table

Serious bugs hide in the paths the plan never walked. For each connection or resource the change opens or uses (a socket,
request, database, file, device such as a microphone, timer, subscription, outside service), write one row for each case
below: expected behaviour and the test. A case that cannot happen says why. A change that uses none says so in a line.

| Case | Ask |
| ---- | --- |
| Repeat | the same open, join or send arrives again: is it ignored, limited, or does it cost again or leak the first one? |
| Disconnect | it drops halfway: what is closed and freed, and what does the person see? |
| Retry | who retries, how often, when does it give up, and is the other side still there to answer? |
| Refusal | not allowed, rate limited or rejected: is everything already started stopped again? |
| Service down | the other side is slow or gone: is there a timeout, and can the rest keep working? |

## Calculations

Hand-picked examples miss wrong results. When the code calculates (money, shares, rounding, totals, dates, sizes,
parsing), also keep one test that runs many generated inputs and checks the written rules for each result:

- include zero, nothing, one, very large values, and negatives and decimals where they are accepted;
- check exactly (whole numbers, `BigInt` or an equivalent): a check done in floating point can share the code's mistake;
- generate from a fixed seed or a plain loop so a failure repeats, print the failing input, and add no package for it.
