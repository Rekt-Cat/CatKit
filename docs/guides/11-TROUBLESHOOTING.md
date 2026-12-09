# When something goes wrong

| Symptom | Likely cause | Do |
| ------- | ------------ | -- |
| Every tool call is refused with "CatKit guard failed" | `node` is not found by Claude Code, or a bug in a guard | check `node --version` in a new terminal; `/plugin disable catkit@catkit` to continue; report the message |
| A guard refuses something legitimate | a rule is too wide | read the reason; run it yourself; report it so a test and a fix can be added |
| The new commands do not appear | the installed version did not change, or no restart | `/catkit:update` (or `/plugin marketplace update catkit`), restart; check the version in `/plugin` |
| A commit is refused: "gitleaks is not installed" | the secret scanner is missing | install it ([macOS and Linux](01-NEW-COMPUTER-MAC-LINUX.md), [Windows](02-NEW-COMPUTER-WINDOWS.md)) |
| Hooks do nothing after cloning | Git does not switch hooks on | `node scripts/setup-hooks.mjs` |
| `\r: command not found` in a hook | Windows line endings | check `.gitattributes`, then `git add --renormalize .` |
| GitHub Desktop commits skip or cannot find tools | hooks off, or Desktop does not see your `PATH` | Settings, Git, Hooks; reinstall the tool for all users |
| CI `dependency-review` says Forbidden | the dependency graph is off | [GitHub settings](05-GITHUB-SETTINGS.md), step 1 |
| A pull request can be merged while checks run | the rule has no required check | add `ci-required` to the rule and save |
| An older terminal `claude` lets a crashed guard pass | blocking on failure needs 2.1.295 or newer | update Claude Code |
