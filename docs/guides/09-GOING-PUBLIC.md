# Before making a private repository public

- [ ] Scan the whole history: `gitleaks git --no-banner --redact=100`, and again with your private-words file as the config.
- [ ] Look at author names and emails: `git log --format='%an %ae' | sort -u`.
- [ ] Read issues, pull requests, releases, the wiki, tags, and the logs and artifacts of past CI runs.
- [ ] Look at screenshots and example files for visible data.
- [ ] Switch on push protection first ([GitHub settings](05-GITHUB-SETTINGS.md)).
- [ ] If the history is not clean, publish a new repository from one clean snapshot instead of rewriting.
