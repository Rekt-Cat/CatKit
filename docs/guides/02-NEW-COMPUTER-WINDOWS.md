# Set up a computer: Windows

Do this once per computer. The Git hooks are shell scripts; on Windows they run through the shell that comes with
**Git for Windows**. Items marked _not tested_ were not tried on a Windows computer yet: check them and report what you find.

## 1. Install the tools

1. **Git for Windows** (it includes Git Bash and the `sh` the hooks use), **GitHub Desktop 3.5.5 or newer** if you use it
   (older versions do not run hooks the same way), and **Node 22 or newer** (the installer from nodejs.org, or fnm).
2. In GitHub Desktop, make sure Git hooks are switched on (Settings, Git, Hooks). _Not tested: whether this is on by default._
3. **gitleaks**, the secret scanner:
   1. Download `gitleaks_8.30.1_windows_x64.zip` from the
      [gitleaks releases page](https://github.com/gitleaks/gitleaks/releases/tag/v8.30.1).
   2. Check the download in PowerShell. The result must equal the checksum in the project's published
      `gitleaks_8.30.1_checksums.txt` (for this file: `d29144deff3a68aa93ced33dddf84b7fdc26070add4aa0f4513094c8332afc4e`):
      ```
      (Get-FileHash .\gitleaks_8.30.1_windows_x64.zip -Algorithm SHA256).Hash
      ```
   3. Unzip `gitleaks.exe` into a folder of its own (for example `C:\Tools\gitleaks`) and add that folder to your `PATH`
      (Settings, System, About, Advanced system settings, Environment Variables).
   4. Open a new terminal and run `gitleaks version`. It must print `8.30.1`, the same version CI uses.
4. **Claude Code**. There is no sandbox for Claude Code on native Windows, so the deny rules and hooks are the protection
   there.

## 2. Install the kit as a Claude Code plugin

Inside Claude Code:

```
/plugin marketplace add Rekt-Cat/CatKit
/plugin install catkit@catkit
```

_Not tested on Windows: whether the plugin's hook scripts find `node` when Claude Code starts them._

## 3. Work on the kit itself (only if you change it)

In Git Bash or PowerShell:

```
git clone https://github.com/Rekt-Cat/CatKit.git
cd CatKit
node scripts/setup-hooks.mjs
npm test
npm run check
```

`.gitattributes` keeps the hook files on Unix line endings. If a hook fails with `\r: command not found`, run
`git add --renormalize .` and check that `.gitattributes` is in the repository.

## 4. Your private words (optional, recommended)

Your private-words list goes in `%USERPROFILE%\.config\catkit\private-words.toml`, a gitleaks config with one rule per word
(the hooks read it from `~/.config/catkit/` in Git Bash, which is the same folder). Never put it in a repository.

## 5. Test the scanner

Make a branch, add a file containing a fake key such as `ghp_` followed by 36 random letters and digits, and try to commit
it. The commit must be refused. Delete the file afterwards.

If a hook cannot find `node` or `gitleaks` when you commit from GitHub Desktop, the commit is blocked with a message that
says which one. Desktop's "Commit anyway" skips the hooks, but the secret scan in CI and GitHub's push protection still
catch a leak after the push. _Not tested: whether Desktop finds Node and gitleaks through `PATH` on Windows._
