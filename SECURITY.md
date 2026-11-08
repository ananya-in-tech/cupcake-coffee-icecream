# Security

## Reporting a vulnerability

Please don't open a public issue for security problems. Instead, use GitHub's private reporting: go to the repository's **Security** tab and choose **Report a vulnerability**. If that isn't available, open an issue that only asks the maintainer ([@ananya-in-tech](https://github.com/ananya-in-tech)) for a private contact, without any details.

Please include:

- what an attacker could do, and what they need first (for example, "someone who can get you to restore a file");
- steps to reproduce, or a proof of concept;
- the browser, and the commit or deployed URL you tested.

You can expect an acknowledgement within 7 days. A fix or a plan should follow within 30 days for anything that exposes another person's data. This is a personal, volunteer project: there is no bug bounty.

### Supported versions

Only the latest commit on `main`, which is what GitHub Pages serves, gets security fixes.

## Security model

> **Full diagrams:** [`docs/diagrams/security.drawio`](docs/diagrams/security.drawio) has four tabs: trust boundaries, the Google sign-in and sync sequence, the Spotify PKCE sequence, and threats and controls. Open it at [app.diagrams.net](https://app.diagrams.net) (**File → Open from → Device**) or with the *Draw.io Integration* extension in VS Code. The Mermaid diagrams below are simplified versions.

The app is static: there is no server of its own, no database of its own, and no secrets. Every security property comes from four things:

1. the **browser's same-origin policy**, which protects `localStorage`, `sessionStorage` and IndexedDB;
2. **your own Firebase project's** Authentication and Firestore rules;
3. **Spotify's OAuth with PKCE**;
4. **GitHub**, for hosting and the build pipeline.

### Trust boundaries

```mermaid
flowchart LR
  subgraph Device["Your device (trust boundary)"]
    subgraph Origin["Site origin (username.github.io)"]
      App[React app]
      LS[("localStorage<br/>all data + Spotify token")]
      SS[("sessionStorage<br/>PKCE verifier")]
      IDB[("IndexedDB<br/>Firebase session")]
    end
    File[/Backup .json/]
    Embed[Spotify iframe<br/>other origin]
  end
  subgraph Google["Your Firebase project"]
    Auth[Firebase Auth]
    FS[(Firestore users/uid)]
    Rules{{"rules: auth.uid == uid"}}
  end
  subgraph Spotify
    Acc[Accounts]
    API[Web API, read-only scopes]
  end
  subgraph GitHub
    Pages[Pages] --- Actions[Actions]
  end
  Pages -->|HTTPS bundle| App
  App -->|popup| Auth
  App <-->|ID token + State JSON| FS
  FS --- Rules
  App -->|PKCE| Acc
  App -->|Bearer| API
  App <--> File
```

### What is stored where

| Data | Where | Sensitivity | Who can read it |
| --- | --- | --- | --- |
| Goals, progress, notes, your own links, journal, sessions, contests | `localStorage["prep-ledger:v1"]` | Personal | Anyone using this browser profile, and any script running on the site's origin |
| A random per-browser id | `localStorage["prep-ledger:device"]` | Low | Same as above |
| Spotify access and refresh token | `localStorage["cupcake:spotify-token"]` | **Secret** (read-only playlist scope) | Same as above |
| Spotify PKCE verifier and state | `sessionStorage`, deleted right after use | Secret, briefly | This tab only |
| Firebase sign-in session | IndexedDB, managed by the Firebase SDK | **Secret** | This browser profile and the site's origin |
| Your whole state as JSON | Firestore `users/{uid}` | Personal | Only you, signed in (see the rules below) |
| Backup file | Wherever you save it | Personal, **unencrypted** | Anyone with the file |

Nothing is sent to analytics or any other tracking service.

### Google sign-in and sync

```mermaid
sequenceDiagram
  actor You
  participant App
  participant Auth as Firebase Auth
  participant FS as Firestore
  You->>App: Sign in with Google
  App->>Auth: signInWithPopup
  Auth-->>App: ID token + refresh token (IndexedDB)
  App->>FS: getDoc users/uid (ID token)
  Note over FS: rule: request.auth.uid == uid
  FS-->>App: cloud copy or none
  App->>App: normalize + merge
  App->>FS: setDoc {json, updatedAt, device}
  App->>FS: onSnapshot (live)
```

Firestore rules ([`firestore.rules`](firestore.rules)):

```
match /users/{uid} {
  allow read, write: if request.auth != null && request.auth.uid == uid;
}
```

- **The Firebase web config is not a secret.** The `VITE_FIREBASE_*` values end up in the public bundle by design. The rules are what protect the data.
- **To lock the project to just you,** change the rule to `request.auth.token.email == "you@example.com"` (with `request.auth.uid == uid`). Also keep **Authentication → Settings → Authorized domains** limited to your Pages domain and `127.0.0.1`.
- **Signing out** clears the Firebase session, but the local copy stays in the browser. On a shared computer, also use **Settings → Danger zone → Erase all data**.

### Spotify connection (Authorization Code with PKCE)

```mermaid
sequenceDiagram
  actor You
  participant App
  participant S as sessionStorage
  participant Acc as Spotify Accounts
  participant API as Spotify Web API
  You->>App: Connect Spotify
  App->>S: save random verifier + state
  App->>Acc: /authorize (S256 challenge, state, read-only scopes)
  Acc-->>App: redirect ?code&state
  App->>S: read + delete verifier/state
  App->>App: check state matches
  App->>Acc: POST /api/token (code + verifier, no secret)
  Acc-->>App: access + refresh token → localStorage
  App->>API: GET /me/playlists (Bearer)
```

- There is no client secret anywhere. The one-time verifier proves that the token request comes from the browser that started the sign-in.
- The `state` value protects the redirect from cross-site request forgery. It is random, held in `sessionStorage`, and compared before the code is exchanged.
- Scopes are read-only: `playlist-read-private` and `playlist-read-collaborative`.
- On a 401 or a failed refresh, the token is deleted. **Disconnect** deletes it too.

### Build and supply chain

- Only three runtime dependencies (`react`, `react-dom`, `firebase`), with exact versions and a committed `package-lock.json`. CI installs with `npm ci`.
- The workflow token has `contents: read`, `pages: write` and `id-token: write`, and nothing more.
- `.env.local` is git-ignored. Repository **variables**, not secrets, hold the public `VITE_*` identifiers. Never put a real secret in a `VITE_*` variable: anything with that prefix is shipped to every visitor.
- Tests run before every deploy.

## Threats and controls

| # | Threat | Control | Status |
| --- | --- | --- | --- |
| 1 | Reading someone else's cloud data | Firestore rules: only `request.auth.uid == uid`, no listing of `users/` | ✅ |
| 2 | Abuse of the visible Firebase config | It's an identifier, not a credential. The rules and authorized domains apply. | ✅ |
| 3 | Forged or replayed Spotify sign-in | PKCE S256 + random `state`, verifier used once, read-only scopes | ✅ |
| 4 | Secrets leaking through the build | No secrets exist; only public `VITE_*` values; `.env.local` ignored | ✅ |
| 5 | Script injection (XSS) | React escapes all text. The only `innerHTML` is Mermaid's SVG, rendered with `securityLevel: "strict"`, and KaTeX runs with `trust: false`. Saved links must be `http://` or `https://` addresses (`safeLink()`), and note links rely on Tiptap's URI check. | ⚠️ No Content-Security-Policy yet. An XSS would expose `localStorage`, including the Spotify token. |
| 6 | A crafted backup file (or a tampered cloud copy) with a `javascript:`, `data:` or other non-web link | `safeLink()` checks links when you type them, and `normalize()` checks them again on every load, restore, sync and cross-tab update, dropping anything that isn't `http(s)://`. Covered by `tests/links.test.ts`. | ✅ |
| 7 | Shared or lost computer | Sign out, Disconnect Spotify, Erase all data | ⚠️ Data and tokens are unencrypted in the browser profile |
| 8 | A sync conflict overwrites a change | A merge on first sign-in, then last write wins | ⚠️ Keep backups |
| 9 | A compromised dependency | Pinned versions, lockfile, small dependency tree | ⚠️ No automated audit yet |
| 11 | The GitHub backup token leaking | Kept in this browser's `localStorage` only: never synced and never in a backup. The docs ask for a fine-grained token limited to one repository, and the app refuses to back up to a public one. | ⚠️ Unencrypted in the browser profile, like the Spotify token |
| 12 | The helper being abused | Read-only, calls fixed addresses only, validates handles, refuses origins that aren't listed, and keeps the Spotify secret as a Worker secret. It only sees contest handles and search words. | ✅ |
| 13 | Another Android app catching the sign-in link | The link carries a Google ID token, but the app accepts it only with the `state` it made, and Firebase checks the nonce only this app knows. The token lasts an hour and only signs in to this Firebase project. | ✅ |
| 10 | Third parties seeing your visits | Google Fonts, Firebase and the Spotify embed get your IP address; there are no analytics | ⚠️ Self-host fonts to remove one |

### Hardening ideas

- Add a `<meta http-equiv="Content-Security-Policy">` allowing only `self`, Google Fonts, Firebase, `*.googleapis.com`, `accounts.spotify.com`, `api.spotify.com` and `open.spotify.com` (#5).
- Enable Dependabot alerts and run `npm audit` in CI (#9).
- Self-host the two fonts (#10).

## Safe use checklist

- [ ] Restore only backups you made yourself: unsafe links are removed, but a backup still replaces all your data.
- [ ] Keep backup files private: they hold your notes and links in plain text.
- [ ] On a shared computer, sign out, disconnect Spotify and erase the data when you're done.
- [ ] Publish [`firestore.rules`](firestore.rules) in your Firebase project before signing in.
- [ ] Keep Firebase's authorized domains to your Pages domain and `127.0.0.1`.
