# Cupcake Coffee Icecream

A daily tracker for software engineering interview prep. It tracks skills, not platforms: one DSA track organised by topic, the core CS subjects (OS, DBMS, Computer Networks, OOP) and system design. It is built around a daily problem goal and a weekly contest goal.

Built with React 18, TypeScript and Vite. It has no backend: everything is stored in your browser, with optional Google sign-in to sync it.

## Features

- **A living pixel valley**: every page is set in the same hand-drawn pixel-art landscape: a hanging rope bridge between two cliffs, a tall spire with a temple, a village of lit windows, waterfalls, a blossom tree and a warrior with a red scarf. It is drawn in code on a canvas, with no image files, and it changes with the time of day (see below). It moves by itself: clouds and mist drift, waterfalls pour, the water glitters, fish swim and leap, birds cross the sky, blossom falls, lanterns flicker and the warrior runs across the bridge and back. Nothing reacts to the mouse, and it holds still if your device asks for reduced motion.
- **Dashboard**: problems solved today against your daily goal, contests this week against your weekly goal, goal streak, revisions due, focus time, a 4-week chart, a year heatmap, coverage per area, and a projected finish date for the DSA problems.
- **DSA track**: one checklist of 680 problems and 52 concepts across 24 topics (arrays, binary search, graphs, DP and so on), in learning order. It merges the takeUforward A2Z sheet and the GeeksforGeeks DSA path:
  - A problem covered by both sources appears once, with links to both.
  - A problem covered by only one source sits under the topic and sub-topic it belongs to.
  - Each topic has links to learn it: takeUforward lectures, the GfG tutorial and the LeetCode problem list.
  - Each problem links to takeUforward, GfG and LeetCode, wherever it is covered.
  - Items without a difficulty are concepts. They count as topics learned, not problems solved.
- **CS subjects and system design**: 281 CS topics and 116 system design topics, grouped as in the source tutorials. Every list has search, filters (status, difficulty, starred), per-section progress, notes and your own links.
- **Focus timer**: start, pause and stop a timer tagged with an area, a list and a topic (for example *DSA › Binary search*). You can also start it from any topic's ⏱ Focus button.
  - Saved sessions add to that topic's total, your daily time and the journal.
  - The Focus page splits your time by area and by topic for the last 7 days, the last 30 days or all time.
  - You can add sessions you forgot to track afterwards.
  - The running timer shows in the sidebar and the browser tab, and survives a page reload.
- **Focus music**: a Spotify player embedded in the Focus page. Pick Deep Focus, lofi beats, Peaceful Piano or Brain Food, paste any playlist, album or track link, or connect your Spotify account to pick from your own playlists. If you leave the Focus page while music plays, it keeps playing in a small player in the corner. Log in to Spotify in the same browser for full songs instead of 30-second previews.
- **Revision queue (spaced repetition)**: when you finish something, rate it *Needed help*, *Shaky* or *Clean*. *Needed help* items come back after 2, 7 and 21 days, *Shaky* ones after 7 and 21 days, and *Clean* ones never.
- **Contests**: log contests with solved/total, rank and rating. Shows a rating chart per platform, a 12-week goal tracker and upsolve tracking.
- **Journal**: tracked and untracked time per area, notes for each day, and problems you solved outside the lists (LeetCode daily, Codeforces, GfG POTD), which also count toward the daily goal.
- **Time of day**: the valley follows your device's clock through eight scenes: before dawn (03:00), dawn (06:00), morning (07:00), afternoon (11:00), before dusk (15:00), dusk (16:00), evening (18:00) and night (19:00 to 03:00). Under **Settings → Background & Appearance** you can follow the clock or pick any scene and keep it. The choice is saved with your other settings, so it is included in backups and syncs across devices. The schedule lives in one place, `src/background/scenes.ts`.
- **Footer**: the same footer, with links to every page, appears at the bottom of every page.
- **Settings**: background, daily and weekly goals, target date, theme, and JSON backup/restore.
- **Typography**: Press Start 2P for headings, navigation and buttons, and VT323 for text, numbers and the focus timer.

## Run it

```bash
npm install
npm run dev
```

Then open http://127.0.0.1:5173. The dev server uses 127.0.0.1 instead of localhost because Spotify sign-in doesn't accept localhost.

```bash
npm test        # schedule, controller, routing, scene geometry and saved-settings tests
npm run build   # type-checks, then builds into dist/
```

The tests use Node's built-in test runner, so they add no dependencies. Add `127.0.0.1` to **Firebase → Authentication → Settings → Authorized domains** so Google sign-in works there too.

## Deploy

Pushing to `main` runs the tests, builds the app and publishes it to GitHub Pages through `.github/workflows/deploy.yml`. Turn Pages on once under **Settings → Pages → Source: GitHub Actions**.

### Page addresses

Addresses are plain paths with no `#`: `/welcome`, `/dashboard`, `/focus`, `/revise`, `/contests`, `/journal`, `/settings` and `/sheet/dsa` (also `os`, `dbms`, `cn`, `oop`, `sd`).

- The site root goes to `/welcome` the first time you visit and to `/dashboard` once you have started. An address that doesn't exist goes to `/welcome`, or to `/dashboard` for a topic list that doesn't exist.
- The site is served from `/<repository name>/` on GitHub Pages. The workflow passes that to the build as `VITE_BASE`, and every link and asset is built from it. In development the base is `/`.
- GitHub Pages has no server-side routing, so opening a page directly (for example `/<repo>/sheet/dsa`) is served `404.html`, which the build generates. It hands the address back to the app, which restores the clean URL.
- If you build locally with a base path in Git Bash on Windows, set `MSYS_NO_PATHCONV=1` first, or Git Bash rewrites the value.

### Connect Spotify (optional)

Without this, the player still works with the preset playlists and any link you paste. Connecting only adds a list of your own playlists on the Focus page.

1. Open the [Spotify developer dashboard](https://developer.spotify.com/dashboard), choose **Create app** and pick **Web API**.
2. Add these redirect URIs: `http://127.0.0.1:5173/` and your GitHub Pages URL, for example `https://<your-username>.github.io/cupcake-coffee-icecream/` (use your site's real address, with the trailing slash).
3. Copy the **Client ID** into `.env.local` as `VITE_SPOTIFY_CLIENT_ID`. For the deployed site, also add it as a repository variable with the same name. Then restart `npm run dev`.

Spotify's current rules for developer apps: the app owner needs Spotify Premium, at most 5 accounts can use the app, and each one must be added under the app's **User Management**. Liked Songs can't be embedded, so add those songs to a playlist to play them here.

## Your data

Progress always lives in `localStorage` under `prep-ledger:v1`, so the app works offline. Use **Settings → Download backup** for a copy you keep yourself.

### Sync with Google sign-in (optional)

When Firebase is configured, **Sign in with Google** saves your progress to Firestore at `users/{your uid}` and keeps your devices in sync:

- On the first sign-in on a device, the cloud copy and this browser's copy are merged, so nothing is lost.
- After that, changes save within about 2 seconds and appear live on your other devices.
- Signing out keeps the data in the browser.

Setup:

1. Create a project at [console.firebase.google.com](https://console.firebase.google.com). You can turn off Google Analytics; it isn't needed.
2. **Build → Authentication → Get started → Sign-in method → Google → Enable**, then save.
3. **Build → Firestore Database → Create database**. Pick a location near you and start in **production mode**. Then open **Rules**, paste in [`firestore.rules`](firestore.rules) and **Publish**.
4. Go to **Project settings → General → Your apps → Web (</>)** and register an app (no hosting needed). Copy `apiKey`, `authDomain`, `projectId` and `appId` from the config it shows.
5. Copy `.env.example` to `.env.local`, fill in the four values and restart `npm run dev`.
6. For the deployed site, add the same four values as repository **variables** under **Settings → Secrets and variables → Actions → Variables**, with the same names as in `.env.example`. Then add your site's domain (for example `ananya-in-tech.me`, or `<your-username>.github.io`) under **Firebase → Authentication → Settings → Authorized domains**. `localhost` is allowed by default; add `127.0.0.1` too, since that is the development address.

The Firebase web config isn't a secret; the Firestore rules are what protect your data. To make sure only you can sign in and write, change the rule to `request.auth.token.email == "you@gmail.com"`.

## Project layout

```
src/
  routing.ts, router.ts, paths.ts   page addresses, redirects, links without a #
  background/        the eight times of day, the schedule, saved preference and the clock-driven controller
  pixel/engine.ts    the pixel-art toolkit: layers, dithering, noise, clouds, foliage, rock, birds
  pixel/world/       the valley: palettes per time of day, geometry, painting, and everything that moves
  data/              topic outlines (DSA and each subject) and the outline parser
  store/             state, actions, persistence, focus sessions, date helpers and derived stats
  sync/              Firebase setup, Google sign-in, cloud sync and the first-sign-in merge
  components/        charts, scene canvas, footer, Background settings, focus tag picker, music player
  pages/             Landing, Dashboard, SheetView, Focus, Revision, Contests, Journal, Settings
tests/               node:test files: schedule, controller, routing, valley geometry, saved settings
```

To add or change a list, edit its outline in `src/data/sheets/`:

- Lines starting with `#` are topics. They can take `| lc=<leetcode-list-slug>`.
- Lines starting with `##` are sub-topics.
- Every other line is an item: `Title | E/M/H | sources | link`. Sources is `s` (takeUforward), `g` (GeeksforGeeks) or `sg` (both). Leave out the difficulty for a concept.

### How the valley is built

The scene is laid out on a fixed 480 × 270 grid (16:9) and scaled up a whole number of times, so every pixel stays square at any screen size. `src/pixel/world/palettes.ts` holds the colours for each time of day, `geometry.ts` the shape of the land and the bridge, `paint.ts` draws the still layers once per time of day, and `animate.ts` draws everything that moves as a plain function of the frame number. Every canvas on the site (the landing hero, the bands, each page heading, the footer) shows a different part of the same scene at the same moment.

## Sources

- [takeUforward A2Z DSA sheet](https://takeuforward.org/prep-hub/strivers-a2z-dsa-sheet?page=sheet)
- [GeeksforGeeks DSA tutorial](https://www.geeksforgeeks.org/dsa/dsa-tutorial-learn-data-structures-and-algorithms/)
- [GeeksforGeeks System Design tutorial](https://www.geeksforgeeks.org/system-design/system-design-tutorial/)
- [GeeksforGeeks OOP in C++](https://www.geeksforgeeks.org/cpp/object-oriented-programming-in-cpp/)
- [GeeksforGeeks Computer Networks](https://www.geeksforgeeks.org/computer-networks/computer-network-tutorials/)
- [GeeksforGeeks DBMS](https://www.geeksforgeeks.org/dbms/dbms/)
- [GeeksforGeeks Operating Systems](https://www.geeksforgeeks.org/operating-systems/operating-systems/)
