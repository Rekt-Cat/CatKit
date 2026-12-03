# Spending caps

An **alert** tells you; only a **cap** stops spending. The facts below were checked in the providers' documents in December
2026: check them again before relying on them.

| Service | What exists | What to do |
| ------- | ----------- | ---------- |
| Vercel, free plan | no spend management (paid plan only); over the free limit the account is paused | accept the pause, or watch usage |
| Render | no general account cap found; only a limit on build minutes | stay on free instances; no preview environments |
| Neon, free plan | no overage bills; limits instead. Paid plans: alerts; hard stop through project quotas | check the dashboard numbers |
| Backblaze B2 | daily caps on storage, downloads and requests, with alerts | set small caps |
| GitHub | keep paid budgets at zero | check Billing |
| Claude | a monthly usage-credit limit in the account settings; `--max-budget-usd` for scripted runs | set the limit; look at `/usage` weekly |

For any other service answer: what is free, what happens beyond it, is there a hard cap, is a card saved. Also limit sizes,
counts and rates **in your code**. `/catkit:cost-limits-review` walks through this. Note whether a cap is actually set only
in a `*.local.md` file.
