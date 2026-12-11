# A2UI spot check

A tool for spot-checking agent-generated UI while a design is being iterated on. A spot check is a
quick, blind comparison of two [A2UI](https://a2ui.org/) screens for the same user request. A pair
can vary one designed attribute (pre-filled versus asked), or show the same scenario before and
after a change to the prompt or catalog.

**Status:** live. The rendering pipeline, the first six pairs, the review screen and the tally are
built and hosted.

- Review links: <https://a2ui-spot-check.vercel.app/?tag=designer>,
  <https://a2ui-spot-check.vercel.app/?tag=renter>, <https://a2ui-spot-check.vercel.app/?tag=author>
- Tally: <https://a2ui-spot-check.vercel.app/tally.html>

## What is here

| Path | What it is |
| --- | --- |
| `pairs/` | Frozen pairs. Each file holds two complete A2UI 1.0 message lists, `a` and `b`. |
| `scripts/make-pairs.mjs` | Source of the pairs. Edit this, then run `npm run pairs`. |
| `scripts/check-pairs.mjs` | Checks each screen: accepted by the A2UI processor, components exist in the catalog, references and data bindings resolve. |
| `scripts/capture.mjs` | Renders every screen with the real A2UI React renderer and saves an image to `shots/`. |
| `scripts/contact-sheet.py` | Joins the images into `shots/overview.png`. |
| `src/main.jsx`, `public/index.html` | The minimal page that renders one screen of one pair. |
| `review/` | The review page people use to pick between two screens, and the tally page. Plain HTML, CSS and JavaScript. |
| `scripts/build-site.mjs` | Builds `site/` from `review/`, the pairs and the captured images, and writes `supabase/seed.sql`. |
| `scripts/dev-server.mjs` | Serves `site/` locally and stands in for the database. |
| `scripts/e2e.mjs` | End-to-end test of the review flow on desktop and phone sizes. |
| `supabase/schema.sql`, `supabase/seed.sql` | Tables for picks, and the mapping from the page's opaque codes to pairs and screens. |
| `docs/spike-notes.md` | Findings from the rendering spike, including the working version combination. |

## Run it

    npm install
    npx playwright install chromium   # once, for capture
    npm run all                       # pairs -> check -> build -> capture -> site
    python3 scripts/contact-sheet.py  # optional overview image (needs Pillow)

To look at one screen in a browser, serve `dist/` and open `/?pair=m02-prefill&v=a&theme=1`.

## Review a set of pairs

    npm run dev     # builds site/, then serves it with an in-memory stand-in for the database
    npm test        # runs whole review sessions in a headless browser and checks the tally

Open the review page with a tag that says who is picking: `/?tag=author`, `/?tag=designer` or
`/?tag=renter`. Anything else is counted as a guest. The tally is at `/tally.html`.

How the review page keeps picks comparable:

- Everyone sees the same frozen images, in a random order, with the two screens in random positions.
- The page never names the variants. Pairs and screens have opaque codes, images are named by a
  hash of their contents, and only the database can map a code back to "a" or "b". This repository
  is public, so that protects against a glance, not against someone who reads the source.
- Every pick carries the tag from the link. The author knows which screen is which, so author picks
  are reported on their own row.
- Reviewers can add picks and nothing else. They cannot read, change or delete rows; the tally is
  available only as counts.

## Hosting

Picks are stored in a Supabase project and the site is served by Vercel.

To set it up from scratch:

1. Create a Supabase project. Run `supabase/schema.sql`, then `supabase/seed.sql`, in its SQL editor.
2. Put the project's URL and publishable key in `review/config.js`. The key ships in the page by
   design: it can add picks and read the tally counts, and nothing else.
3. Deploy the repository to Vercel. `vercel.json` builds `site/` with no dependencies to install.
4. Check the live site: `BASE_URL=https://your-site npm test` runs one session tagged `test`,
   which the tally leaves out. Delete those rows afterwards.

The current Vercel project is not linked to this repository, because the Vercel GitHub integration
is not installed. It was deployed from a small wrapper that downloads this repository at a pinned
commit and runs `node scripts/build-site.mjs`. Pushing here does not redeploy. Installing the
integration and linking the repository in the Vercel project's Git settings makes every push deploy.

After changing pairs, run `npm run all`, rerun `supabase/seed.sql`, and redeploy.

Known limit: anyone with a review link can add picks, including junk. The database refuses
malformed picks but cannot tell a reviewer from a script.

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
