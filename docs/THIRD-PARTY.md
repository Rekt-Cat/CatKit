# Outside plugins

The marketplace offers a few outside skills. They are **optional**: nothing outside is installed with CatKit. Each is fixed to
one commit that was read before it was listed. `scripts/check-kit.mjs` fails if a pin is missing here.

| Name | Repository | Licence | Pinned commit | Reviewed | What it is | Look out for |
| ---- | ---------- | ------- | ------------- | -------- | ---------- | ------------ |
| diagram-design | cathrynlavery/diagram-design | MIT | `70eafe3b5ab4637a3a6fb6a18b5dc1d4f961c3bc` | 2026-12-22 | Diagrams as self-contained HTML and SVG | A long description is loaded every session; generated pages load web fonts; the repository holds an MCP server file that its manifest does not register |
| security-audit | cloudflare/security-audit-skill | MIT | `c1c8a8c1471069fb0e188eeaff69b8e8db6564a8` | 2026-12-02 | A defensive, source-first security audit | A full audit starts several helpers: costly; only when asked |
| unslop | heydamir/unslop | CC-BY-4.0 | `7b01aa91a3f0074dadc00d6d4b3d098ab12dcbfd` | 2026-12-22 | Fixes generic-looking web interfaces | Keep the credit; its values belong in your own constants; it asks before paid image generation; the story video needs Playwright and ffmpeg |

security-audit stays at its 2026-12-02 pin. On 2026-12-22 the repository was 88 commits ahead, with about 20 new scripts (dependency lookups over the network, agent processes, an outside `opencode` command). It asks before each, but the code was not read line by line: read it all with `/catkit:vet-extension` before moving that pin.

## Installing one

One command per computer, from the CatKit marketplace, for example `/plugin install security-audit@catkit`. Nothing is downloaded
by hand. Use `security-audit` for a whole-codebase security audit; `/catkit:threat-model` covers one feature, and
`/catkit:whats-new` tells you when a pinned commit is behind the repository.

## Before moving a pin

Run `/catkit:vet-extension` on the new commit, read the difference, check that nothing new runs by itself or lowers code
quality, then change the commit here and in `.claude-plugin/marketplace.json` together.

## Looked at and not listed

Read and rejected or kept as ideas only: superpowers, Matt Pocock's skills (ideas, credited in [CREDITS.md](CREDITS.md)),
ponytail, graphify, impeccable, taste-skill, hallmark, get-shit-done, context-mode, grill-me.
