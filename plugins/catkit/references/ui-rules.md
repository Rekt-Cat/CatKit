# UI rules

How a good designer and engineer would build an interface together. Read when a change has UI: the "Direction" and "Tokens"
parts before the mock-up, all of it before the build, the "Review" part when you review. The project's own design and the
owner's words come first; the engineering rules (`references/engineering-rules.md`) still apply.

**A floor, not a ceiling.** These are the minimum a good interface needs. Go further wherever the product calls for it;
nothing here limits what you notice or how you design.

**Judge each rule by its reason.** Each rule says why it exists. If following it would make this interface worse, choose what
serves the reason better and say so in one line (`impl-notes.md`, or your report). A rule broken for a sound reason is good
design; a default taken without choosing is what these rules guard against. The reviewer judges the reasoning.

## Direction (before pixels)
- The project's own look wins: read its components, styles and tokens first and reuse them, so the product looks like one thing.
- With no design to follow, offer 3 or 4 distinct directions (background, accent, typeface, one line of reason) and build only the one the owner picks (or an idea of their own, or a mix), because a ban on a default only moves the model to another default.
- When the request is vague or has no UI in it, ask before designing: never guess a purpose or invent features, so the interface answers a real need.
- Say in one sentence what the product is like and the one detail someone will remember. If the screen would fit any similar product, push the direction harder, because a generic screen is the answer to any brief.
- Use real content. No invented numbers, names, quotes or logos; mark a gap visibly, so nobody mistakes a guess for a fact.

## Tokens
- One set of colours, type sizes, spacings, radii, shadows and motion, defined once; components use their names only, so nothing is invented screen by screen.
- Spacing from a fixed scale, a small set of type sizes, one family of radii, and a few colours with roles (neutral, one accent, status), so the screen looks consistent.

## Hierarchy and layout
- One primary action per view, and an order the eye can follow made with size, weight and space rather than more colour or boxes, so people know where to look first.
- Related things sit closer together than unrelated ones, and edges line up, so grouping is visible without lines.
- Density fits the task: an editor can be dense, a landing page airy. Do not wrap everything in cards, because boxes inside boxes hide the hierarchy.
- Text lines stay at a comfortable length (about 45 to 75 characters is common practice, not a sourced rule), so they stay easy to read.

## Colour and contrast
- Text contrast at least 4.5:1 (3:1 for large text, icons, borders and focus rings), and meaning is never carried by colour alone, so people with low vision or colour blindness can use it (WCAG 2.2).

## States
- Every view has its empty, loading, error, long-content and not-allowed states, and every control its hover, focus, disabled and active ones, because people meet all of them.
- An error says what went wrong and how to fix it, next to what caused it.

## Input and accessibility
- Everything works by keyboard in a sensible order with a visible focus mark, and labels are real labels, not placeholders, so no one is locked out.
- Touch targets are at least 24 by 24 CSS px (44 by 44 for primary touch actions). Anything done by dragging also has a single-click way (WCAG 2.2).
- Motion explains a change (enter, leave, feedback), animates transform and opacity, uses ease-out for entrances, stays short and honours the reduced-motion setting, so it helps without distracting or harming.

## Responsive
- No sideways scrolling at 320 px wide, or at the project's stated minimum with the reason written down for tools that need more, because a layout that breaks on a small screen is unusable there.

## Copy
- Specific labels ("Save changes", not "Submit"), one name for one thing, sentence case and no hype words, so people know what will happen before they click.

## Tells: signs that nothing was chosen
Default purple or indigo gradients, a font nobody picked, a centred hero over three identical cards, bordered cards
everywhere, emoji as icons, blur and glass everywhere, fake badges or pulsing dots, hype copy, text meant for developers
showing in the interface. A tell is a prompt to ask "did we choose this?" If the product's identity truly calls for it, keep it
on purpose and say why.

## Review
- The owner's feedback becomes numbered requirements that name the element and the property. The reviewer answers pass or fail for each, with what it saw and what was expected, never "feels off".
- The reviewer checks the floor items by script where one exists, reports everything it finds before filtering by severity, and lists what it could not check.
- A rule broken for a stated, sound reason is accepted. A rule followed into a worse interface is a finding.
