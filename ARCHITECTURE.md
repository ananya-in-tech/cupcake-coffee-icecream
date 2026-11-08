# Architecture

Cupcake Coffee Icecream is a static single-page app and an installable PWA. Everything runs in your browser: there is no backend of its own. GitHub Pages serves the files. Google (Firebase) is optional, for sign-in and sync; Spotify is optional, for focus music; and a small Cloudflare Worker is optional, for LeetCode and AtCoder contest data.

> **Full diagrams:** [`docs/diagrams/architecture.drawio`](docs/diagrams/architecture.drawio) has six tabs: system context, components, routing, data and sync, focus timer, and build and deploy. Open it at [app.diagrams.net](https://app.diagrams.net) (**File → Open from → Device**) or with the *Draw.io Integration* extension in VS Code. The Mermaid diagrams below are simplified versions that GitHub renders inline.

## Contents

1. [System context](#1-system-context)
2. [Code layout and React tree](#2-code-layout-and-react-tree)
3. [Routing](#3-routing)
4. [State, persistence and sync](#4-state-persistence-and-sync)
5. [Focus timer, mini timer and music](#5-focus-timer-mini-timer-and-music)
6. [Pixel scenes and theming](#6-pixel-scenes-and-theming)
7. [Build, test and deploy](#7-build-test-and-deploy)
8. [Design decisions](#8-design-decisions)

## 1. System context

```mermaid
flowchart LR
  subgraph GH[GitHub]
    Repo[Repository main] -->|push| Actions[Actions: test + build]
    Actions -->|deploy| Pages[GitHub Pages<br/>dist/ + 404.html]
  end
  subgraph Browser[Your browser]
    App[React app]
    LS[(localStorage<br/>prep-ledger:v1)]
    SS[(sessionStorage<br/>PKCE)]
    IDB[(IndexedDB<br/>Firebase session)]
    PiP[Always-on-top<br/>mini timer]
    Embed[Spotify embed iframe]
    App --> LS
    App --> SS
    App --> IDB
    App --> PiP
  end
  subgraph Google
    Auth[Firebase Auth]
    FS[(Firestore users/uid)]
    Fonts[Google Fonts]
  end
  subgraph Spotify
    Acc[Accounts PKCE]
    API[Web API]
    IFR[iFrame API]
  end
  Pages -->|HTML, JS, CSS| App
  App -->|sign in| Auth
  App <-->|setDoc / onSnapshot| FS
  App --> Fonts
  App -->|connect| Acc
  App -->|playlists| API
  App --> IFR --> Embed
```

| Piece | Role | Required? |
| --- | --- | --- |
| GitHub Pages | Serves the built static files over HTTPS | Yes (or any static host) |
| `localStorage` | The working copy of your progress, journal and flashcards | Yes |
| IndexedDB (`cci-notes`) | Notes, their images and version history | Yes |
| Service worker | Keeps the whole app available offline, and wakes daily where the browser allows it | No: the app works online without it |
| Helper (`worker/`) | Reads AtCoder for the website and searches Spotify without signing in | No: Codeforces works directly, the Android app reads AtCoder itself, and search falls back to Spotify's own page |
| Android app (`android/`) | A Capacitor wrapper around the same build, installed by hand | No |
| Firebase Auth + Firestore | Google sign-in, plus one document per user to sync devices | No: without `VITE_FIREBASE_*` the app is local-only |
| Spotify Accounts + Web API | Lists your own playlists | No: needs `VITE_SPOTIFY_CLIENT_ID` |
| Spotify iFrame API | The embedded player on the Focus page | No: only loads when music is used |
| Google Fonts | Pixelify Sans and Press Start 2P | Falls back to system fonts |

## 2. Code layout and React tree

```
src/
  main.tsx            start-up: restore deep link, intercept links, finish Spotify redirect, render <App/>
  App.tsx             providers + Shell (sidebar, small-screen header, page switch, footer) + RunningPill
  routing.ts          pure address rules (tested): urlFor, routeFromPath, resolveRoute, decodeDeepLink
  router.ts           navigate(), useRoute(), installLinkNavigation(), restoreDeepLink()
  paths.ts            BASE from Vite, url(route), routeOf(pathname), siteRoot()
  spa404.ts           builds the GitHub Pages 404.html that hands deep links back to the app
  store/              types, reducer + normalize(), srs.ts (SM-2), analytics.ts, stats, focus helpers, dates, backup.ts
  notes/              db.ts (IndexedDB), store.ts (notes in memory + subscribe), text, markdown, flashcards, search, templates
  notes/editor/       NoteEditor (lazy) and the Tiptap extensions: code blocks, callouts, Mermaid, images, slash menu, find
  contests/           api.ts: ratings, calendar, cached in localStorage
  sync/               firebase.ts (lazy SDK), SyncProvider.tsx, merge.ts, notesSync.ts, github.ts
  sw.ts, pwa.ts       service worker; install, update and background sync helpers
  reminders.ts        which reminders are due (pure)
  spotify/            account.ts (PKCE + Web API), iframeApi.ts (embed controller)
  data/               topic outlines for DSA, OS, DBMS, CN, OOP and system design, plus the parser
  pixel/              canvas engine + four seasonal scenes (canyon, temple, koi, village)
  components/         ui (charts, ring, heatmap, toast), PixelScene, AppFooter, MiniTimer, ThemeToggle, Music,
                      SyncStatus, TagPicker, useEntry, NotesPanel, CommandPalette, Reminders
  pages/              Landing, Dashboard, Notes, Analytics, SheetView, Focus, Revision, Contests, Journal, Settings
tests/                node:test suites (bundled with esbuild by scripts/test.mjs)
worker/               optional contest proxy (Cloudflare Workers); parse.js is covered by tests/
```

Providers wrap the app in this order. Each one can use the ones above it:

```mermaid
flowchart TD
  main[main.tsx] --> Store[StoreProvider<br/>reducer + localStorage + tab sync]
  Store --> Sync[SyncProvider<br/>Firebase auth + Firestore]
  Sync --> Toast[ToastProvider]
  Toast --> Music[MusicProvider<br/>one Spotify embed]
  Music --> Shell[Shell<br/>route → page]
  Music --> Mini[MiniTimer]
  Shell --> Landing[Landing /welcome]
  Shell --> Layout[Sidebar or small-screen header + page + AppFooter]
  Layout --> Pages[Dashboard · SheetView · Focus · Revision · Contests · Journal · Settings]
```

- **StoreProvider** holds the single `State` in `useReducer`. It writes the state to `localStorage` 250 ms after each change, and listens for the `storage` event so other open tabs stay in step.
- **SyncProvider** follows the Firebase sign-in state, reconciles the cloud copy once per sign-in, and then mirrors changes in both directions.
- **MusicProvider** owns the one Spotify embed. It moves the embed between the Focus page slot, a docked corner player and a hidden holder, so playback never restarts as you navigate.
- **Shell** turns the current address into a page, applies the theme (`data-theme` on `<html>`) and sets the document title.
- **MiniTimer** sits outside the Shell, so it appears on every page, including the landing page.

## 3. Routing

Addresses are real paths with no `#`, such as `/dashboard` or `/sheet/dsa`, served under `BASE`. `BASE` is `/` in development and `/<repository>/` on GitHub Pages, set by `VITE_BASE` in the deploy workflow.

```mermaid
flowchart TD
  Open[Open /repo/sheet/dsa] --> File{File exists on Pages?}
  File -- no --> F404[404.html → /repo/?/sheet/dsa]
  File -- yes --> Index[index.html]
  F404 --> Index
  Index --> Restore[restoreDeepLink: replaceState to /repo/sheet/dsa]
  Restore --> Route[useRoute → 'sheet/dsa']
  Route --> Resolve{resolveRoute}
  Resolve -->|site root| Home[welcome, or dashboard once onboarded]
  Resolve -->|known page| Page[that page]
  Resolve -->|sheet/id| Sheet[topic list, or dashboard if unknown]
  Resolve -->|anything else| Welcome[welcome]
  Home & Page & Sheet & Welcome --> Fix[navigate replace if the URL differs] --> Render[render]
```

- **In-app links** are ordinary `<a href={url(...)}>`. `installLinkNavigation()` catches plain left-clicks on same-origin links under `BASE`, then calls `history.pushState` and dispatches a `cci:route` event. Modified clicks (Ctrl/⌘, middle button), `target` and `download` links are left to the browser.
- **Back and forward** fire `popstate`, which `useRoute()` also listens to.
- **The rules are pure functions** in `routing.ts`, covered by `tests/routing.test.ts`, which includes a round trip through the generated `404.html`.
- **Spotify** always redirects to the site root (the registered redirect URI). `finishSpotifyRedirect()` then moves you to `/focus`.

## 4. State, persistence and sync

There is one `State` object (`src/store/types.ts`):

| Field | What it holds |
| --- | --- |
| `settings` | name, prep start and target dates, daily and weekly goals, theme, onboarding flag, Spotify link, music and mini-timer switches |
| `progress` | per checklist item: status, solved date, confidence, SM-2 fields (ease, interval, reps, lapses), review history, mistake labels, note, link, star |
| `custom` | problems solved outside the lists (they count toward the daily goal) |
| `contests` | contest results, rank, rating and upsolves |
| `days` | per date: untracked minutes per area, the journal note, energy, mood and notes edited |
| `sessions` | saved focus sessions: topic tag, start, minutes, note |
| `timer` | the running focus timer, or `null` |
| `cards` | flashcards made from notes, with the same review fields as problems |
| `upsolves` | contest problems waiting to be upsolved |

```mermaid
sequenceDiagram
  participant UI
  participant Store as StoreProvider
  participant LS as localStorage
  participant Sync as SyncProvider
  participant FS as Firestore
  participant Other as Other device
  UI->>Store: dispatch(action)
  Store->>Store: reducer → new State
  Store-->>UI: re-render
  Store->>LS: setItem after 250 ms
  Sync->>Sync: signed in? wait 1.5 s
  Sync->>FS: setDoc users/uid {json, updatedAt, device}
  FS-->>Other: onSnapshot → replace state if device differs
```

- **`normalize()`** runs on every state that comes from outside: `localStorage`, a backup file or the cloud. It fills in defaults for new settings, drops unknown items and migrates renamed item ids.
- **First sign-in on a device:** `getDoc(users/{uid})`. If there is no cloud copy, the local copy is uploaded. If only one side has data, that side is used. If both have data, `mergeStates()` combines them: union by id, keep the further-along status, take the maximum minutes per day and the longer note.
- **After that:** the whole document is written 1.5 s after the last change, and the latest write wins. Each write carries a per-browser `device` id, so a browser ignores its own echoes.
- **Backups:** the JSON of the whole state, downloaded from Settings or the footer. A restore goes through `normalize()` and then syncs like any other change.

### Notes

Notes are stored apart from `State`. The state document has to stay small for `localStorage` and Firestore's 1 MiB limit, and notes with images and history wouldn't.

```mermaid
flowchart LR
  Editor[NoteEditor] -->|800 ms after typing stops| NS[notes/store.ts]
  NS --> IDB[(IndexedDB cci-notes:<br/>notes, versions, images, kv)]
  NS -->|BroadcastChannel| Tabs[Other tabs]
  NS --> UI[useAllNotes: lists, panel, search, backlinks]
  Sync[notesSync.ts] <-->|one document each| FS[(users/uid/notes, users/uid/images)]
  NS <--> Sync
```

- **A note** holds its Tiptap JSON, plus plain text, links and a word count worked out on save, so search and backlinks never need an editor.
- **Sync** pulls documents with `updatedAt` newer than the last pull, then pushes notes marked `dirty`. The newest edit wins, and a local copy about to be replaced goes into version history first.
- **Version history** keeps a snapshot at most every 2 minutes while you edit, up to 50 per note, on this device only.
- **Images** are shrunk to 1400 px WebP and referenced as `cci-img:<id>`, so each fits in one cloud document.
- **The editor is lazy-loaded**, and Mermaid loads only when a diagram is shown, so the rest of the app stays light.

### Revision

`store/srs.ts` is SM-2: Again resets to 1 day and lowers the ease; Hard grows the gap by 1.2×; Good multiplies it by the ease; Easy adds a 1.3× bonus. How a solve went sets the first gap (2, 7 or 21 days). Items saved before SM-2 pick up from their old `stage` and `conf`. `retention()` estimates memory as 0.9^(days since review ÷ interval), which feeds the pattern heatmap and the readiness score.

### The Android app

`android/` is a Capacitor project that serves the same `dist/` from inside the app, so nothing loads over the network except data. `src/platform.ts` is the one place that differs by platform:

| Need | Website and Windows app | Android app |
| --- | --- | --- |
| Google sign-in | Firebase pop-up | Google in a browser tab → `app-login.html` → `cciprep://auth` → `signInWithCredential` |
| Saving a file | Download | Write to the cache, then the share sheet |
| AtCoder | Through the helper | Native HTTP, no helper |
| Reminders | Shown when the app opens | Scheduled with the phone for the next 7 days, rebuilt on every change |
| Offline | Service worker | Files are inside the app |
| Sync | Open, every 24 h, online again, Sync now | The same, plus every time you return to the app |

The browser sign-in uses Google's ID-token flow: the app makes a random `state` and nonce, sends Google only the nonce's SHA-256, and accepts the returned token only with the matching `state`. Firebase checks the nonce, so a token copied from somewhere else can't be used.

### Offline and updates

`vite-plugin-pwa` adds the build's file list to `src/sw.ts`, which precaches everything, editor and diagrams included. A new version waits instead of taking over, because an open page may still need files from its own version; the app offers a reload instead. Chrome and Edge fire `periodicsync` about daily for an installed app: an open window syncs, and otherwise the worker shows the reminders the app last saved. A closed app can't upload to Firestore, because it would need the signed-in session, so offline changes go up the next time the app opens.

## 5. Focus timer, mini timer and music

```mermaid
flowchart LR
  Start[Start focus] --> Timer[state.timer]
  Timer --> Pill[RunningPill + tab title]
  Timer --> Music{musicWithTimer?}
  Music -- yes --> Dock[Spotify player docked]
  Timer --> Mini{miniTimer?}
  Mini -- yes --> Card[Floating mini timer]
  Card --> Top{"miniTimerOnTop and Document PiP?"}
  Top -- yes --> PiP[Always-on-top window]
  Card --> Actions[Pause · Save · Reset · Focus]
  Actions -->|stopTimer, ≥ 1 min| Session["sessions[] → Journal, Focus stats, Dashboard"]
```

- The timer stores `startedAt`, `pausedMs`, `pausedAt` and an optional `target`. Elapsed time is computed from these, so it survives reloads and keeps counting while the tab is closed.
- **Mini timer:** a floating card on every page while a session runs. It moves up when the Spotify dock is showing.
- **Always on top:** when **Settings → Focus timer → Keep it on top of all other apps** is on and the browser supports the [Document Picture-in-Picture API](https://developer.chrome.com/docs/web-platform/document-picture-in-picture) (Chrome and Edge on desktop), the card moves into its own window. It opens when a session starts, or as soon as you switch the setting on during one. It closes when the session ends or either setting is turned off. The window copies the page's stylesheets and theme, and gets its own React root.

## 6. Pixel scenes and theming

- `src/pixel/engine.ts` paints layered, dithered pixel art onto a small canvas, which CSS scales up with `image-rendering: pixelated`. Each scene (canyon, temple, koi, village) animates on its own at a low frame rate. Scenes pause when off screen and stay still under `prefers-reduced-motion`.
- Each page has a seasonal strip behind its heading (`PAGE_SCENE` in `App.tsx`). The landing page uses the full scenes.
- **Theme:** colours are CSS custom properties. Dark is the default, and light overrides them under `prefers-color-scheme: light` or `[data-theme="light"]`. `settings.theme` is `system`, `light` or `dark`. The header button switches between light and dark.
- **Pixel details:** a 9-slice SVG `border-image` gives the landing header its stepped frame. The custom arrow and hand cursors are inline SVG data URIs.

## 7. Build, test and deploy

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server on `http://127.0.0.1:5173` (Spotify rejects `localhost`) |
| `npm test` | `scripts/test.mjs` bundles `tests/*.test.ts` with esbuild and runs them with `node --test` |
| `npm run typecheck` | `tsc -b` |
| `npm run build` | type-check, then a Vite build into `dist/` with `base = VITE_BASE`; also writes `dist/404.html` |

On every push to `main`, `.github/workflows/deploy.yml` runs `npm ci`, `npm test` and `npm run build` (with `VITE_BASE=/<repo>/` and the `VITE_*` repository variables), then publishes `dist/` to GitHub Pages.

## 8. Design decisions

| Decision | Why |
| --- | --- |
| No backend | Free to host, private by default, works offline. Firebase is optional and uses only the client SDK. |
| One state object, one Firestore document | Simple to back up, restore and sync. The data stays far below Firestore's 1 MiB document limit. Notes are the exception, with a document each. |
| Hand-written Markdown export | Every custom block gets a sensible form, the code is tested on its own, and exporting everything needs no editor open. |
| Reminders when the app opens | Exact-time alerts with the app closed need a push server, and this app has none. |
| Last write wins after a first merge | Easy to reason about for one person on a few devices. The merge prevents losing data the first time a device joins. |
| Path routing with a 404 fallback | Clean, shareable URLs on a static host that has no server-side rewrites. |
| Lazy-loaded Firebase SDK | People who never sign in don't download it. |
| Pure routing and merge logic | Testable with `node:test`, without a browser. |
