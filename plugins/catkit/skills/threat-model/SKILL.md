---
name: threat-model
description: Writes a plain-words threat model for a new feature or outside service.
disable-model-invocation: true
argument-hint: "<feature or service>"
---

Threat model for: $ARGUMENTS

Read the code and documents involved, then fill the template `${CLAUDE_PLUGIN_ROOT}/templates/audit/THREAT-MODEL.md`. Keep it short and
concrete: who, how, what happens, what stops it today, what is missing. Show it before writing. In a public repository the
document holds no unfixed weakness: those rows go into a `*.local.md` file.
