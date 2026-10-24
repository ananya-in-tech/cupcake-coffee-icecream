# Cupcake Coffee Icecream

A daily tracker for software engineering interview prep. It tracks skills, not platforms: one DSA track organised by topic, the core CS subjects (OS, DBMS, Computer Networks, OOP) and system design. It is built around a daily problem goal and a weekly contest goal.

Built with React 18, TypeScript and Vite. It has no backend: everything is stored in your browser.

## Features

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
  - While a session runs, a mini timer floats in the corner of every page with pause, save, reset and a link back to Focus. In Chrome and Edge it can pop out into a small always-on-top window (turn that on in Settings, or use its ⧉ button).
- **Focus music**: a Spotify player embedded in the Focus page. Pick Deep Focus, lofi beats, Peaceful Piano or Brain Food, paste any playlist, album or track link, or connect your Spotify account to pick from your own playlists. If you leave the Focus page while music plays, it keeps playing in a small player in the corner. Log in to Spotify in the same browser for full songs instead of 30-second previews.
- **Revision queue (spaced repetition)**: when you finish something, rate it *Needed help*, *Shaky* or *Clean*. *Needed help* items come back after 2, 7 and 21 days, *Shaky* ones after 7 and 21 days, and *Clean* ones never.
- **Contests**: log contests with solved/total, rank and rating. Shows a rating chart per platform, a 12-week goal tracker and upsolve tracking.
- **Journal**: tracked and untracked time per area, notes for each day, and problems you solved outside the lists (LeetCode daily, Codeforces, GfG POTD), which also count toward the daily goal.
- **Settings**: daily and weekly goals, target date, theme, the mini timer, and JSON backup/restore. The light/dark switch is also in the header of every page.
- **Addresses without `#`**: every page has a real address such as `/dashboard` or `/sheet/dsa`. The site root opens the landing page (`/welcome`) for new visitors and the dashboard once you've started; unknown addresses go to the landing page.

## Run it

```bash
npm install
npm run dev
```

Run the tests with `npm test`.

Then open http://127.0.0.1:5173. The dev server uses 127.0.0.1 instead of localhost because Spotify sign-in doesn't accept localhost. Add `127.0.0.1` to **Firebase → Authentication → Settings → Authorized domains** so Google sign-in works there too.

## Deploy

Pushing to `main` builds the app and publishes it to GitHub Pages through `.github/workflows/deploy.yml`. Turn Pages on once under **Settings → Pages → Source: GitHub Actions**. The workflow runs the tests first and builds with `VITE_BASE=/<repository name>/`. It also writes a `404.html` so that opening a deep link like `/sheet/dsa` directly still loads the app.

### Connect Spotify (optional)

Without this, the player still works with the preset playlists and any link you paste. Connecting only adds a list of your own playlists on the Focus page.

1. Open the [Spotify developer dashboard](https://developer.spotify.com/dashboard), choose **Create app** and pick **Web API**.
2. Add these redirect URIs: `http://127.0.0.1:5173/` and your GitHub Pages URL, for example `https://<your-username>.github.io/cupcake-coffee-icecream/`.
3. Copy the **Client ID** into `.env.local` as `VITE_SPOTIFY_CLIENT_ID`. For the deployed site, also add it as a repository variable with the same name. Then restart `npm run dev`.

Spotify's current rules for developer apps: the app owner needs Spotify Premium, at most 5 accounts can use the app, and each one must be added under the app's **User Management**. Liked Songs can't be embedded, so add those songs to a playlist to play them here.

## Say hello

Every footer (the landing page and the tracker pages) has a small **Send a hello** box. The **Meet the developer** page (`/developer`, in every menu and behind the person icon in the landing header) and **Settings → Contact** have a fuller form with a topic (hello, feedback, bug report, topic suggestion). The site has no server, so these open the visitor's own email app with the message ready to send to ananya.in.tech.19@gmail.com. Nothing is sent until they press send there, and no progress data is ever attached.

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
6. For the deployed site, add the same four values as repository **variables** under **Settings → Secrets and variables → Actions → Variables**, with the same names as in `.env.example`. Then add `<your-username>.github.io` under **Firebase → Authentication → Settings → Authorized domains**. `localhost` is allowed by default.

The Firebase web config isn't a secret; the Firestore rules are what protect your data. To make sure only you can sign in and write, change the rule to `request.auth.token.email == "you@gmail.com"`.

## Project layout

```
src/
  data/              topic outlines (DSA and each subject) and the outline parser
  store/             state, actions, persistence, focus sessions, date helpers and derived stats
  sync/              Firebase setup, Google sign-in, cloud sync and the first-sign-in merge
  components/        charts, heatmap, progress ring, toast, footer, mini timer, theme switch, focus tag picker
  pixel/             the pixel-art scene engine and the four seasonal scenes
  routing.ts         address rules (pure, tested); router.ts and paths.ts apply them in the browser
  pages/             Dashboard, SheetView, Focus, Revision, Contests, Journal, Settings
```

To add or change a list, edit its outline in `src/data/sheets/`:

- Lines starting with `#` are topics. They can take `| lc=<leetcode-list-slug>`.
- Lines starting with `##` are sub-topics.
- Every other line is an item: `Title | E/M/H | sources | link`. Sources is `s` (takeUforward), `g` (GeeksforGeeks) or `sg` (both). Leave out the difficulty for a concept.

## Icon and SEO

- The master icon is [`favicon-icon/CCI-favicon.png`](favicon-icon/CCI-favicon.png). `npm run brand` crops it and scales it into every favicon (`.ico`, 16, 32 and 96 px), the Apple touch icon, the 192/512 and maskable app icons, the in-app logo (`src/brand/logo-128.png`) and the 1200 × 630 link-preview image (`public/og-image.png`). To change the icon, replace that file (8-bit RGBA PNG) and run the command again.
- Each page sets its own title, description, canonical address and robots rule (`src/seo.ts`). The landing page and the topic lists are indexable; personal pages (dashboard, journal, settings…) are `noindex`.
- The build writes `sitemap.xml` and `robots.txt`, and fills absolute URLs in `index.html` from `SITE_URL`, which the deploy workflow sets to `https://<owner>.github.io/<repo>/`.
- Search engines only read `robots.txt` at a domain's root, so on a project site, submit `…/sitemap.xml` in [Google Search Console](https://search.google.com/search-console) instead.

## Documentation

- [ARCHITECTURE.md](ARCHITECTURE.md): how the app is built (system context, components, routing, data and sync, focus timer, deploy)
- [SECURITY.md](SECURITY.md): the security model, what's stored where, known gaps, and how to report a vulnerability
- [CONTRIBUTING.md](CONTRIBUTING.md): setup, checks before a pull request, code style
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)
- [`docs/diagrams/`](docs/diagrams): detailed draw.io diagrams (`architecture.drawio`, `security.drawio`). Open them at [app.diagrams.net](https://app.diagrams.net) or with the VS Code *Draw.io Integration* extension.

## Sources

- [takeUforward A2Z DSA sheet](https://takeuforward.org/prep-hub/strivers-a2z-dsa-sheet?page=sheet)
- [GeeksforGeeks DSA tutorial](https://www.geeksforgeeks.org/dsa/dsa-tutorial-learn-data-structures-and-algorithms/)
- [GeeksforGeeks System Design tutorial](https://www.geeksforgeeks.org/system-design/system-design-tutorial/)
- [GeeksforGeeks OOP in C++](https://www.geeksforgeeks.org/cpp/object-oriented-programming-in-cpp/)
- [GeeksforGeeks Computer Networks](https://www.geeksforgeeks.org/computer-networks/computer-network-tutorials/)
- [GeeksforGeeks DBMS](https://www.geeksforgeeks.org/dbms/dbms/)
- [GeeksforGeeks Operating Systems](https://www.geeksforgeeks.org/operating-systems/operating-systems/)
