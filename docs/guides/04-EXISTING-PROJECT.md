# Add the kit to a project that already has code

Everything happens on a branch and reaches `main` through a pull request, so you can throw it away.

1. **Commit or set aside your current work**, then `git switch -c chore/adopt-catkit` from an up-to-date `main`.
2. **Scan the whole history for secrets first:** `gitleaks git --no-banner --redact=100`. If something looks real, rotate it
   before anything else (the steps are in the `docs/dev/LEAKED-SECRET.md` that setup adds).
3. **Run `/catkit:setup-project`.** It only adds what is missing. For a file you already have it writes
   `<name>.catkit-proposed` next to it; your file is not touched. Ignore files only gain missing lines.
4. **Merge the proposals one by one:**

   | File | What to do |
   | ---- | ---------- |
   | `CLAUDE.md` | Keep your sections. Add "Project facts", "Code quality standard", "Secrets and confidential data", "Git workflow" |
   | CI workflow | Keep your jobs and commands. Add `secrets`, `pr-checks`, `dependency-review` and `ci-required`, and pin actions |
   | `.claude/settings.json` | Add the deny and ask rules; keep your own hooks until the kit's are proven |
   | Hooks (husky projects) | Keep husky and add the checks to `.husky/`; do not run `setup-hooks` |
   | Your own agents or skills | Try them next to the kit's on one small task, then delete the copy you do not need |

   Delete each `.catkit-proposed` file when you are done with it.
5. **Prove it works:** your checks pass; a commit message `update stuff` is refused; a fake key added on purpose is refused,
   then removed.
6. **Open the pull request**, wait for CI to be green, merge, then switch on the [GitHub settings](05-GITHUB-SETTINGS.md).
   Turn the branch rule on **after** the first green run, or you can lock yourself out.

Old commits keep their old messages: only commits after `commit-format-from` are checked. If anything goes wrong, close the
pull request and delete the branch.

**Notes by kind of project:** with no tests, add one small test before the branch rule. Unity and Android: remove keystores
and `google-services.json` from Git first; their CI templates have not been tried on real projects yet.
