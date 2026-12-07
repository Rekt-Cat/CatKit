# Outside plugins

The marketplace offers a few outside skills. They are **optional**: nothing outside is installed with CatKit. Each is fixed to
one commit that was read before it was listed. `scripts/check-kit.mjs` fails if a pin is missing here.

| Name | Repository | Licence | Pinned commit | Reviewed | What it is | Look out for |
| ---- | ---------- | ------- | ------------- | -------- | ---------- | ------------ |
| diagram-design | cathrynlavery/diagram-design | MIT | `8a6398c954b61fd98e0a7cfbd4f384ec10e1b7d6` | 2026-12-02 | Diagrams as self-contained HTML and SVG | A long description is loaded every session; generated pages load web fonts |
| security-audit | cloudflare/security-audit-skill | MIT | `c1c8a8c1471069fb0e188eeaff69b8e8db6564a8` | 2026-12-02 | A defensive, source-first security audit | A full audit starts several helpers: costly; only when asked |
| unslop | heydamir/unslop | CC-BY-4.0 | `620163eedb3529d9cd23a3994ed8d287d06f760d` | 2026-12-02 | Fixes generic-looking web interfaces | Keep the credit; its values belong in your own constants |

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
