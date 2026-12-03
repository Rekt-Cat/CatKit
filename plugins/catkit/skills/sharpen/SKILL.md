---
name: sharpen
description: Turns a vague request into a short, clear brief by reading the project first and asking only the few questions that cannot be answered from it. Changes nothing.
disable-model-invocation: true
argument-hint: "[rough idea]"
---

Sharpen this request into a brief. Do not change any file and do not start the work.

Request: $ARGUMENTS

(If that is empty, ask what the owner wants to do.)

## 1. Look first

Read what the request is about: the code, the documents, "Project facts" in `CLAUDE.md`, recent Git history, open plans.
Never ask something a file or a command could answer.

## 2. Check what is missing

Goal (what changes for the person using it) and why. Action: change code, or only advise or plan? Scope: in and out.
Success: what proves it is done, with commands. Constraints: stack, security, performance, deadline. Risk: data,
permissions, money, deployment, many users. Anything off limits.

**If nothing important is missing, do not ask anything.** Write the brief. Asking too much is as bad as guessing.

## 3. Ask, only if needed

- At most 5 questions in one round, and at most 2 rounds. Use the question tool with choices.
- Every question has a recommended answer, listed first, so accepting it is one click.
- A question belongs in a round only if it does not depend on another open question in that round.
- Facts are yours to find; decisions are the owner's to make.
- Ask first about: change or advise, scope, what proves success, anything destructive or hard to undo.

After the second round, continue with the recommended answers and list them as assumptions.

## 4. Think before you write the brief

Read the sections of `${CLAUDE_PLUGIN_ROOT}/references/lenses.md` that apply to this request.

Go through `${CLAUDE_PLUGIN_ROOT}/references/edge-cases.md`: a case whose expected behaviour is a decision is a question or a
stated assumption.

Name the layers touched (interface, state, API, logic, data, sign-in and permissions, background work, hosting, monitoring),
the existing code that can be reused, the main risks, the simplest design that works and how it will be tested. Say what would
fail first in production.

## 5. The brief (under 40 lines)

**Goal**, **Why**, **Scope** (in / out), **Action**, **Success** (with commands), **Edge cases** (case and expected behaviour), **Constraints**, **Risks**, **Assumptions**,
**Open questions**, then one sentence restating the request, followed by "Is this right?". Stop there and wait.

Plain words. No secrets or personal details in anything you write.
