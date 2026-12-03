# GitHub settings (by hand; only you can do these)

For each repository. GitHub changes its menus; these names were correct when written.

## 1. Security switches

Repository, **Settings** (the tab, not "Security and quality"), sidebar **Advanced Security**:

1. **Dependency graph**: enable. The CI job `dependency-review` fails with "Forbidden" without it.
2. **Dependabot alerts**: enable.
3. **Secret Protection**: enable, then **Push protection** inside it.

## 2. Branch rule

Do this **after the first CI run is green**. **Settings, Rules, Rulesets, New ruleset, New branch ruleset**:

1. Name it, set **Enforcement status** to **Active** (a disabled rule does nothing).
2. **Target branches**: the default branch.
3. Tick **Restrict deletions** and **Block force pushes**.
4. Tick **Require a pull request before merging**, with **0** approvals (you cannot approve your own).
5. Tick **Require status checks to pass**, press **Add checks**, and add **`ci-required`**. Make sure it appears in the list:
   with an empty list nothing is required.
6. Leave **Require linear history** off if you use merge commits.
7. **Create** (or **Save changes**: easy to miss).

## 3. Merging

Wait for every check to finish before merging, and pick **Create a merge commit**.

## 4. Money

For each outside service (hosting, database, files, payments) and for Claude usage: what is free, what happens beyond it,
and whether there is a hard cap or only an alert. An alert does not stop spending.
