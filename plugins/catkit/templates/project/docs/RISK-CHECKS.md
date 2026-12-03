# Risk checks

Answer the sections that match a change, and all of them before a deployment. Open security findings go in
`OPEN-RISKS.local.md` (ignored by Git), never in a tracked file.

## 1. Cost, limits and runaway work

Is there a limit on size, count and rate, enforced on the server? Does every retry wait longer, have a ceiling and stop on
errors that will not go away? For each outside service: what is free, what happens beyond it, is there a hard cap?

## 2. Stored data

Does the client talk to a database or bucket directly? Is deleted data really gone, and can nobody take over its id?

## 3. Permissions

Does the server check who asks and what they may do on every request? When access is removed, is the old access refused at
once? Is the refused case tested?

## 4. Accessibility

Keyboard use, dialog focus and Escape, names for controls and images, text contrast.

## 5. Messages to people

Consent first, a way to stop, a limit on how many can be sent.

## 6. Secrets, confidential data and supply chain

Nothing private written anywhere public. Secrets only in ignored files or the host's store. A new dependency, action, hook or
skill runs with your rights: who maintains it, what does it run or send?
