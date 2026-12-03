---
name: kit-check
description: Compares a project with the kit's current templates and reports what is missing or different.
disable-model-invocation: true
---

Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/kit-check.mjs"` (add `--stack <web|python|unity|android>` if asked or not detected).

Explain the result in a few lines: what is worth taking over and why, what is probably different on purpose. To take
something over, read both versions (templates are in `${CLAUDE_PLUGIN_ROOT}/templates/project/`), show the exact change and apply it only after
a yes. Never replace a whole file the project customised.
