# Cupcake Coffee Icecream

A daily tracker for software engineering interview prep. It tracks skills, not platforms: one DSA track organised by topic, the core CS subjects (OS, DBMS, Computer Networks, OOP) and system design. It is built around a daily problem goal and a weekly contest goal.

Built with React 18, TypeScript and Vite. It has no backend of its own: everything is stored in your browser, and it installs as an app that works fully offline.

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
- **Notes**: a [Tiptap](https://tiptap.dev) editor built for interview prep, on a `/notes` page and in a panel that slides out from every problem row.
  - Headings, lists, checklists, tables, images (paste, drag or upload, then resize), links, highlighter and text colour. Markdown shortcuts and smart typing (`->` becomes →, `!=` becomes ≠).
  - Type `/` for any block, select text for formatting, or use the plus button on an empty line.
  - Code blocks with syntax highlighting, a language menu, line numbers, a file name, a copy button, Tab to indent and auto-closing brackets.
  - Callouts (💡 Insight, ⚠️ Edge case, 🐞 Mistake, ⏱ Complexity, 📌 Pattern), toggles, KaTeX math (`$O(n \log n)$`) and Mermaid diagrams with a live preview.
  - Templates for DSA problems, patterns, core subjects, system design and contest upsolves.
  - `@` links a problem with a chip showing its difficulty and status. `[[` links another note, and backlinks appear at the bottom.
  - Folders, tags, pinned and recent notes, and search across everything, including the text inside code blocks.
  - Autosave, word count, version history, find and replace (Ctrl+F), a table of contents, drag handles, and a full-screen focus mode that can start a timer.
- **Revision (spaced repetition)**: SM-2 scheduling. Type the approach in one line, reveal your notes, say whether you got it right, then rate it *Again*, *Hard*, *Good* or *Easy*, which sets the next due date. Flashcards made from your notes' toggles and callouts join the same queue. Label mistakes on any problem (off-by-one, missed edge case, wrong pattern, too slow) to see your top 3.
- **Analytics**: a readiness score, a countdown to your interview with daily targets worked out from what's left, a pattern heatmap showing how much you've solved and how well you remember it, suggestions for what to do next, and an activity heatmap with streaks across sheets, notes and revisions.
- **Contests**: automatic rating charts for Codeforces, LeetCode and AtCoder, a calendar of upcoming contests, an upsolve queue with an upsolve note for each problem, and a log with solved/total, rank and a 12-week goal tracker.
- **Journal**: energy and mood for each day, compared with what you got done, and a weekly review that fills itself in with problems solved, wins, weak spots and top mistakes. Also tracked and untracked time, daily notes, and problems you solved outside the lists (LeetCode daily, Codeforces, GfG POTD), which count toward the daily goal.
- **Keyboard**: Ctrl+K opens the command palette for pages, notes and problems. Ctrl+Shift+N (Alt+N in a browser tab) makes a note, `g` then a letter jumps between pages, and Ctrl+/ lists every shortcut.
- **Installable and offline**: installs on desktop and Android and works with no connection. Reminders for revisions, contests and your streak appear when the app opens.
- **Settings**: daily and weekly goals, target date, theme, the mini timer, contest handles, reminders, JSON backup/restore, Markdown export and backup to a GitHub repository. The light/dark switch is also in the header of every page.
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

Messages go to **cci@ananya-in-tech.me**. The **Meet the developer** page (`/developer`, in every menu and behind the person icon in the landing header) and **Settings → Contact** have a form with four required fields: name, email, what it's about (hello, feedback, bug report, topic suggestion) and the message. **Send** delivers it straight from the website or the Android app through the contact Worker below, with the visitor's email as Reply-To. The small **Send a hello** box in every footer carries what's typed into that form. Only what's typed in the form is sent, never progress data.

### The contact Worker (optional, free)

[`worker/contact`](worker/contact) sends form messages through Cloudflare Email Routing to your own inbox. Emails to a verified Email Routing destination are free. It runs at `https://cci-contact.ananya19.workers.dev`.

1. In Cloudflare → **Email → Email Routing → Destination addresses**, check the inbox you want messages in is verified.
2. Deploy it: `npx wrangler deploy --config worker/contact/wrangler.jsonc`.
3. Store the inboxes as a secret, so they never appear in this public repository: `npx wrangler secret put CONTACT_INBOX --config worker/contact/wrangler.jsonc`, entering one or more verified addresses separated by commas (no spaces). Every message's Reply-To is the visitor's email, so pressing Reply answers them.
4. The app sends to `https://cci-contact.ananya19.workers.dev` by default. To use another copy, put its address in `VITE_CONTACT_URL` in `.env.local` and as a repository variable (**Settings → Secrets and variables → Actions → Variables**), then rebuild.

To see why a message failed, run `npx wrangler tail --config worker/contact/wrangler.jsonc` and send one.

It accepts only the listed sites, limits each address to one message a minute, and drops messages from bots that fill a hidden field.

## Install it

**Windows 11:** open the site in Edge or Chrome and choose **Install** from the address bar (or the browser menu → Apps → Install). It gets its own window and a Start menu entry, works offline, and signs in with Google as usual.

**Android:** the `android/` folder is a [Capacitor](https://capacitorjs.com) app around the same code, for installing yourself (no Play Store).

1. Fill in `.env.local` as below, including `VITE_GOOGLE_WEB_CLIENT_ID`.
2. Build the app: `npm run android:apk`. The file is `android/app/build/outputs/apk/debug/app-debug.apk`.
3. Copy it to your phone and open it (allow installing from that source when asked), or with the phone plugged in run `adb install -r android/app/build/outputs/apk/debug/app-debug.apk`.

Keep building on the same computer: Android only installs an update signed with the same key, and the debug key lives in your user folder (`.android/debug.keystore`).

In the app, everything works offline, reminders come from the phone on time even when the app is closed, and backups and exports open the share sheet so you can save them to Files or Drive.

### Google sign-in in the Android app

Google doesn't allow its sign-in page inside apps, so the app opens it in the browser and the browser hands you back:

1. Google Cloud console → **APIs & Services → Credentials** → **Web client (auto created by Google Service)**.
2. Under **Authorized redirect URIs**, add `https://<your-username>.github.io/<repo>/app-login.html` and save.
3. Copy that client's **Client ID** into `VITE_GOOGLE_WEB_CLIENT_ID` in `.env.local`. If your site has a different address, set `VITE_APP_LOGIN_URL` to its `app-login.html`.
4. Push to `main` so the site (with `app-login.html`) is live, then rebuild the app.

Tapping **Sign in** opens Google in a browser tab. After you pick your account, tap **Open the app** if Android doesn't switch back by itself.

## Your data

Progress lives in `localStorage` under `prep-ledger:v1`, and notes, their images and version history live in IndexedDB (`cci-notes`), so the app works offline. **Settings → Download backup** saves all of it to one JSON file. **Download notes as .md** gives you a zip of Markdown files, and a single note has a `.md` button of its own.

### Back up to GitHub (optional)

**Settings → GitHub backup** commits a JSON backup and every note as Markdown to a repository of yours.

1. Create a **private** repository. The app refuses public ones, because your notes and journal are personal.
2. Create a [fine-grained token](https://github.com/settings/personal-access-tokens/new) limited to that one repository, with **Contents: Read and write**.
3. Paste both into Settings. The token stays on that device only: it isn't synced or included in backups.

### Contest ratings and Spotify search

Add your handles under **Settings → Contests**. Ratings come only from the sites themselves: Codeforces' official API, and AtCoder's own rating-history file and contests page (AtCoder publishes no API, so a change to its site can break this). LeetCode has no official API, so log LeetCode contests by hand; the calendar shows its usual slots, marked as not confirmed.

The Android app reads both sites directly. On the website, AtCoder and Spotify search go through a small helper in [`worker/`](worker), free on Cloudflare Workers:

```bash
npx wrangler deploy --config worker/wrangler.jsonc
npx wrangler secret put SPOTIFY_CLIENT_ID --config worker/wrangler.jsonc
npx wrangler secret put SPOTIFY_CLIENT_SECRET --config worker/wrangler.jsonc
```

Check `ALLOWED_ORIGINS` in [`worker/wrangler.jsonc`](worker/wrangler.jsonc) first, then paste the Worker's address into **Settings → Contests → Helper address**.

**Spotify search** finds songs, albums and playlists without signing in, using your Spotify app's ID and secret on the helper. Spotify's developer mode needs the app owner to have Premium and returns at most 10 results per type. Without the helper, the search box opens Spotify's own search. In the Android app the player plays 30-second previews; **Open in Spotify** plays the full song in the Spotify app. Connecting your Spotify account to list your playlists stays on the website only.

### Sync with Google sign-in (optional)

When Firebase is configured, **Sign in with Google** saves your progress to Firestore at `users/{your uid}` and keeps your devices in sync:

- On the first sign-in on a device, the cloud copy and this browser's copy are merged, so nothing is lost.
- After that, changes to your progress save within about 2 seconds and appear live on your other devices.
- Everything uses Firebase's free Spark plan. Notes and their images are stored in Firestore, not Firebase Storage, so no paid plan is needed.
- Notes sync separately, because each one gets its own document under `users/{your uid}/notes`: when the app opens, every 24 hours while it stays open, when you come back online, and when you press **Sync now**. The newest edit of a note wins, and the copy it replaces is kept in version history on that device.
- In Chrome and Edge, an installed app also wakes about once a day to trigger a sync if a window is open, and to show reminders if not. Changes made offline upload the next time the app opens.
- Signing out keeps the data in the browser.

Setup:

1. Create a project at [console.firebase.google.com](https://console.firebase.google.com). You can turn off Google Analytics; it isn't needed.
2. **Build → Authentication → Get started → Sign-in method → Google → Enable**, then save.
3. **Build → Firestore Database → Create database**. Pick a location near you and start in **production mode**. Then open **Rules**, paste in [`firestore.rules`](firestore.rules) and **Publish**.
4. Go to **Project settings → General → Your apps → Web (</>)** and register an app (no hosting needed). Copy `apiKey`, `authDomain`, `projectId` and `appId` from the config it shows.
5. Copy `.env.example` to `.env.local`, fill in the four values and restart `npm run dev`.
6. For the deployed site, add the same four values as repository **variables** under **Settings → Secrets and variables → Actions → Variables**, with the same names as in `.env.example`. Then add `<your-username>.github.io` under **Firebase → Authentication → Settings → Authorized domains**. `localhost` is allowed by default.

**If you set this up before notes existed, publish [`firestore.rules`](firestore.rules) again**: notes need the new rules, and until then syncing them fails with a permissions error.

The Firebase web config isn't a secret; the Firestore rules are what protect your data. To make sure only you can sign in and write, change the rule to `request.auth.token.email == "you@gmail.com"`.

## Project layout

```
src/
  data/              topic outlines (DSA and each subject) and the outline parser
  store/             state, actions, persistence, SM-2 (srs.ts), analytics, focus sessions, backups and derived stats
  notes/             IndexedDB storage, search, Markdown, flashcards, templates, and the editor in notes/editor/
  contests/          ratings and the contest calendar
  sync/              Firebase setup, Google sign-in, cloud sync, notes sync, the first-sign-in merge and GitHub backup
  sw.ts, pwa.ts      the service worker, installing, updates and background sync
  components/        charts, heatmap, progress ring, toast, footer, mini timer, theme switch, focus tag picker
  pixel/             the pixel-art scene engine and the four seasonal scenes
  routing.ts         address rules (pure, tested); router.ts and paths.ts apply them in the browser
  pages/             Dashboard, Notes, Analytics, SheetView, Focus, Revision, Contests, Journal, Settings
worker/              the optional contest proxy for Cloudflare Workers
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
