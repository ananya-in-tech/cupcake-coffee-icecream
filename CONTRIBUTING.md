# Contributing

Thanks for helping improve Cupcake Coffee Icecream. Please read the [Code of Conduct](CODE_OF_CONDUCT.md) first, and report security problems privately as described in [SECURITY.md](SECURITY.md).

## Ways to help

- **Report a bug or suggest a feature** with the issue templates.
- **Fix a topic list:** a wrong link, a missing problem, or a better learning order (see [Editing topic lists](#editing-topic-lists)).
- **Improve the code:** pick an open issue, or open one first for anything larger than a small fix, so we can agree on the approach.

## Set up

You need Node.js 20 and npm.

```bash
npm install
npm run dev
```

Then open <http://127.0.0.1:5173>. Use `127.0.0.1`, not `localhost`: Spotify sign-in rejects `localhost`.

Firebase and Spotify are optional. Copy `.env.example` to `.env.local` and fill it in only if you're working on sync or the Spotify connection. Never commit `.env.local`.

Read [ARCHITECTURE.md](ARCHITECTURE.md) for how the pieces fit together.

## Before you open a pull request

```bash
npm test          # routing and other unit tests (node:test)
npm run build     # type-check + production build
```

Both must pass: CI runs the same commands before every deploy. Also:

- [ ] Check the change in the browser, in **light and dark** themes, at desktop and phone width (≈375 px). The page must not scroll sideways.
- [ ] Keep the pixel style: Press Start 2P for titles, Pixelify Sans for text, 2px pixel edges, and the colour tokens in `src/styles.css` (no hard-coded colours).
- [ ] Respect `prefers-reduced-motion`.
- [ ] Use `url("route")` from `src/paths.ts` for internal links. Never use `#/` or hard-coded paths.
- [ ] If you change the shape of `State`, update `normalize()` so old backups and synced copies still load. Then check that a restored backup still works.
- [ ] Add or update tests for pure logic (routing, merging, stats).
- [ ] Update the README, ARCHITECTURE.md or the diagrams in `docs/diagrams/` if behaviour changes.

## Code style

- TypeScript + React function components. Match the surrounding code's naming, comment density and idiom.
- Comments explain *why*, briefly. Doc comments (`/** … */`) for exported functions and components.
- Small, focused modules. Pure logic stays free of browser APIs, so it can be tested with `node:test`.
- No new runtime dependencies without discussion. The app ships only `react`, `react-dom` and `firebase`.
- User-facing text is plain, friendly and short.

## Editing topic lists

Topic outlines live in `src/data/sheets/`:

- A line starting with `#` is a topic. It can take `| lc=<leetcode-list-slug>`.
- A line starting with `##` is a sub-topic.
- Every other line is an item: `Title | E/M/H | sources | link`. Sources are `s` (takeUforward), `g` (GeeksforGeeks) or `sg` (both). Leave out the difficulty for a concept.

Renaming or removing an item changes its id. Teach `migrateItemId()` the old id so people's progress carries over (`normalize()` calls it on every load).

## Commits and pull requests

- Work on a branch, not `main`. Pushing to `main` deploys the site.
- Commit messages: short imperative subject (`Add mini timer pop-out`), with a body explaining why when it isn't obvious.
- Fill in the pull request template, with screenshots for visual changes.
- One logical change per pull request.

## Editing the diagrams

`docs/diagrams/*.drawio` are draw.io files. Edit them at [app.diagrams.net](https://app.diagrams.net) or with the VS Code *Draw.io Integration* extension, and save them back in the same uncompressed format.
