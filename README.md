# A2UI spot check

A tool for spot-checking agent-generated UI while a design is being iterated on. A spot check is a
quick, blind comparison of two [A2UI](https://a2ui.org/) screens for the same user request. A pair
can vary one designed attribute (pre-filled versus asked), or show the same scenario before and
after a change to the prompt or catalog.

**Status:** early. The rendering pipeline and the first six pairs exist. The hosted review screen,
where people pick between the two screens, is not built yet.

## What is here

| Path | What it is |
| --- | --- |
| `pairs/` | Frozen pairs. Each file holds two complete A2UI 1.0 message lists, `a` and `b`. |
| `scripts/make-pairs.mjs` | Source of the pairs. Edit this, then run `npm run pairs`. |
| `scripts/check-pairs.mjs` | Checks each screen: accepted by the A2UI processor, components exist in the catalog, references and data bindings resolve. |
| `scripts/capture.mjs` | Renders every screen with the real A2UI React renderer and saves an image to `shots/`. |
| `scripts/contact-sheet.py` | Joins the images into `shots/overview.png`. |
| `src/main.jsx`, `public/index.html` | The minimal page that renders one screen of one pair. |
| `docs/spike-notes.md` | Findings from the rendering spike, including the working version combination. |

## Run it

    npm install
    npx playwright install chromium   # once, for capture
    npm run all                       # pairs -> check -> build -> capture
    python3 scripts/contact-sheet.py  # optional overview image (needs Pillow)

To look at one screen in a browser, serve `dist/` and open `/?pair=m02-prefill&v=a&theme=1`.

## The first six pairs

| Pair | Type | What differs |
| --- | --- | --- |
| `m01-prefill` | Attribute: pre-fill | Report a leak, known details filled in versus asked |
| `m02-prefill` | Attribute: pre-fill | Schedule a repair, known details filled in versus asked |
| `m06-prefill` | Attribute: pre-fill | Reschedule a visit, known details filled in versus asked |
| `m02-slot-limit` | Before and after | Six time slots versus at most three |
| `m07-cancel-summary` | Before and after | Bare confirmation versus a summary with a way to keep the request |
| `m08-clarify-first` | Before and after | Full report form versus one clarifying question first |

All twelve screens were written by hand. In the before-and-after pairs, `a` is before and `b` is
after the prompt rule named in the pair's `change` field; no agent has produced them yet.

## Versions

Pinned, because the renderer has had breaking changes in recent minor releases:
`@a2ui/react` 0.17.0, `@a2ui/web_core` 0.17.0, `@a2ui/markdown-it` 0.2.5, A2UI protocol 1.0.
