# Start here

CatKit is a Claude Code kit: helpers (subagents), skills, safety hooks and project templates, kept in one place so every
project can use the same safe setup and improve it later.

**Status: skeleton.** Today the repository holds the plugin and marketplace files, the checks that keep the kit healthy, the
Git rules and hooks, and CI. The helpers, skills and hooks are added step by step; the [README](../../README.md) lists what exists.

Three places matter, and the guides keep them apart:

| Place | What lives there | How it gets there |
| ----- | ---------------- | ----------------- |
| **The kit** (this repository) | the plugin, templates, checks | you clone it to change the kit |
| **A computer** | the installed plugin, your personal rules, the secret scanner | the setup guide for your system |
| **A project** | its own CLAUDE.md, CI, hooks | copied from the kit's templates when you start the project |

Read next:

1. Setting up a computer: [macOS or Linux](01-NEW-COMPUTER-MAC-LINUX.md) or [Windows](02-NEW-COMPUTER-WINDOWS.md).
2. More guides (new project, existing project, GitHub settings, daily workflow) are added as those parts are built.
