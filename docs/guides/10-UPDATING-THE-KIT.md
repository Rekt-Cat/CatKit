# Updating the kit

## Using a new version

1. Read the [changelog](../../CHANGELOG.md).
2. `/plugin marketplace update catkit`, then restart Claude Code.
3. In a project, `/catkit:kit-check` shows which copied files differ from the new templates; take over what you want.
   Files copied into a project never change by themselves.

## Releasing a change to the kit

1. Branch, make the change with tests.
2. Try it before releasing: `claude --plugin-dir ./plugins/catkit` in a throwaway project.
3. Raise `version` in `plugins/catkit/.claude-plugin/plugin.json` and add a changelog entry. **Without a new version,
   installed copies never update.**
4. `node scripts/build-docs.mjs`, `npm test`, `npm run check`; pull request; wait for all three systems; merge.

## Undoing

`/plugin disable catkit@catkit` switches everything off. To go back to an older version, revert the change in the kit,
raise the version and update again.

## Outside plugins

They stay at their pinned commit until you move the pin; see [THIRD-PARTY.md](../THIRD-PARTY.md).
