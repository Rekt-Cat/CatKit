# Start a new project

Before this, set up the computer: [macOS or Linux](01-NEW-COMPUTER-MAC-LINUX.md) or [Windows](02-NEW-COMPUTER-WINDOWS.md).

1. Make the project folder and run `git init -b main` in it. Create your stack's starting files (for example `package.json`)
   so the stack and its commands can be detected.
2. Open the folder in Claude Code and type `/catkit:setup-project` (add `web`, `python`, `unity` or `android` to choose).
   It shows the plan, asks a few questions and writes the files only after your yes.
3. Run `node scripts/setup-hooks.mjs` (Claude asks first). Git does not switch hooks on by itself, so do this on every new
   clone.
4. Check the "Project facts" in `CLAUDE.md`. Add any missing command; never invent one.
5. Make the first commit (message like `chore: set up the project`), create the repository on GitHub and push `main`.
6. Wait for CI to be green. A web project without a test script fails on purpose: write one small test first.
7. Switch on the [GitHub settings](05-GITHUB-SETTINGS.md).
8. From now on work on branches: `/catkit:do feature <task>`.

You can run the program without Claude, from the project folder:
`node <kit>/plugins/catkit/scripts/setup-project.mjs --stack web` shows the plan; add `--apply` to write.
