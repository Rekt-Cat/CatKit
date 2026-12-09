# Set up a computer: macOS or Linux

Do this once per computer. About 10 minutes.

## 1. Install the tools

- **Git** and **Node 22 or newer** (Node 24 recommended). On macOS: `brew install git node`, or `brew install fnm` and then
  `fnm install 24`.
- **gitleaks**, the secret scanner. The Git hooks refuse to run without it, because a skipped scan is not a pass.
  On macOS: `brew install gitleaks`. On Linux, download the ready-made program for your system from the
  [gitleaks releases page](https://github.com/gitleaks/gitleaks/releases/tag/v8.30.1), check it against the checksum in
  `gitleaks_8.30.1_checksums.txt` (`sha256sum -c`), and put it in a folder on your `PATH`.
  Check: `gitleaks version` must print `8.30.1`, the same version CI uses.
- **Claude Code** (the `claude` command or the editor extension).

## 2. Install the kit as a Claude Code plugin

Inside Claude Code:

```
/plugin marketplace add Rekt-Cat/CatKit
/plugin install catkit@catkit
```

Update later, after reading the [changelog](../../CHANGELOG.md), with `/catkit:update` (it asks first), then restart.

## 3. Work on the kit itself (only if you change it)

```
git clone https://github.com/Rekt-Cat/CatKit.git
cd CatKit
node scripts/setup-hooks.mjs   # switches on the Git hooks; Git does not do this on clone
npm test                       # the kit's tests
npm run check                  # the kit's own file checks
```

## 4. Your private words (optional, recommended)

A list of words that must never reach a public repository (your employer, clients, your name), kept **only on this
computer**. Create `~/.config/catkit/private-words.toml` as a gitleaks config with one rule per word; the hooks read it
when it exists. Never put this file in a repository.

## 5. Test the scanner

Make a branch, add a file containing a fake key such as `ghp_` followed by 36 random letters and digits, and try to commit
it. The commit must be refused. Delete the file afterwards.

## If something fails

- `gitleaks is not installed`: step 1.
- A hook says `node` was not found: open a new terminal, or install Node (step 1). GitHub Desktop does not load your shell
  profile, so the hooks look in the usual Homebrew and fnm places first.
