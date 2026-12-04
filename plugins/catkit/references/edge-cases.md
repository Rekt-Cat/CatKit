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

## Calculations

Hand-picked examples miss wrong results. When the code calculates (money, shares, rounding, totals, dates, sizes,
parsing), also keep one test that runs many generated inputs and checks the written rules for each result:

- include zero, nothing, one, very large values, and negatives and decimals where they are accepted;
- check exactly (whole numbers, `BigInt` or an equivalent): a check done in floating point can share the code's mistake;
- generate from a fixed seed or a plain loop so a failure repeats, print the failing input, and add no package for it.
