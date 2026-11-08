import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { estimateUpcoming, parseCodeforcesContests, parseCodeforcesRatings } from "../src/contests/api";
import { atcoderRatings, atcoderUpcoming, spotifyHits } from "../src/contests/parse";
import { APP_SCHEME, googleSignInUrl, readReturnLink } from "../src/sync/googleLink";

describe("Codeforces", () => {
  it("reads rating history", () => {
    const r = parseCodeforcesRatings({ result: [{ newRating: 1500, ratingUpdateTimeSeconds: 1767225600, contestName: "Round 1" }] });
    assert.deepEqual(r, [{ date: "2026-01-01", rating: 1500, contest: "Round 1" }]);
  });
  it("keeps only contests that haven't started", () => {
    const list = parseCodeforcesContests({
      result: [
        { id: 1, name: "Next", phase: "BEFORE", startTimeSeconds: 100, durationSeconds: 7200 },
        { id: 2, name: "Past", phase: "FINISHED", startTimeSeconds: 50, durationSeconds: 7200 },
      ],
    });
    assert.equal(list.length, 1);
    assert.equal(list[0].minutes, 120);
    assert.equal(list[0].start, 100000);
  });
});

describe("AtCoder pages", () => {
  it("counts only rated AtCoder contests", () => {
    const r = atcoderRatings([{ IsRated: false, NewRating: 0, EndTime: "2026-01-01T00:00:00+09:00", ContestName: "X" }, { IsRated: true, NewRating: 800, EndTime: "2026-01-02T22:40:00+09:00", ContestName: "ABC 400" }]);
    assert.deepEqual(r, [{ date: "2026-01-02", rating: 800, contest: "ABC 400" }]);
  });
  it("reads the upcoming table from AtCoder's page, and nothing else", () => {
    const html = `<div id="contest-table-active"><a href="/contests/old">Old</a></div>
      <div id="contest-table-upcoming"><table><tbody><tr>
        <td class="text-center"><a href="x"><time class='fixtime fixtime-full'>2026-11-07 21:00:00+0900</time></a></td>
        <td><span>Ⓐ</span> <a href="/contests/abc500">AtCoder Beginner Contest 500</a></td>
        <td class="text-center">01:40</td><td class="text-center"> - 1999</td>
      </tr></tbody></table></div>`;
    const list = atcoderUpcoming(html);
    assert.equal(list.length, 1);
    assert.equal(list[0].name, "AtCoder Beginner Contest 500");
    assert.equal(list[0].minutes, 100);
    assert.equal(list[0].start, Date.UTC(2026, 10, 7, 12, 0));
  });
  it("copes with AtCoder changing its page", () => assert.deepEqual(atcoderUpcoming("<html></html>"), []));
});

describe("usual contest slots", () => {
  const now = Date.UTC(2026, 10, 5, 12);
  const list = estimateUpcoming(now);
  it("are all in the future and marked as estimates", () => {
    assert.ok(list.length > 0 && list.every((c) => c.start > now && c.estimated));
  });
  it("put LeetCode Weekly on Sunday at 02:30 UTC", () => {
    const w = new Date(list.find((c) => c.name.includes("Weekly"))!.start);
    assert.deepEqual([w.getUTCDay(), w.getUTCHours(), w.getUTCMinutes()], [0, 2, 30]);
  });
  it("hold Biweekly on alternate Saturdays", () => {
    const b = list.filter((c) => c.name.includes("Biweekly")).map((c) => c.start).sort((x, y) => x - y);
    assert.ok(b.length >= 1);
    if (b.length > 1) assert.equal(b[1] - b[0], 14 * 864e5);
  });
});

describe("Spotify search results", () => {
  it("flattens tracks, playlists and albums, skipping missing playlists", () => {
    const hits = spotifyHits({
      tracks: { items: [{ uri: "spotify:track:1", name: "Song", artists: [{ name: "A" }, { name: "B" }], album: { images: [{ url: "big", width: 640 }, { url: "small", width: 64 }] } }] },
      playlists: { items: [null, { uri: "spotify:playlist:2", name: "Focus", owner: { display_name: "Spotify" }, images: [] }] },
      albums: { items: [{ uri: "spotify:album:3", name: "Record", artists: [{ name: "C" }] }] },
    });
    assert.deepEqual(hits.map((h) => [h.kind, h.name, h.by, h.image]), [["track", "Song", "A, B", "small"], ["playlist", "Focus", "Spotify", undefined], ["album", "Record", "C", undefined]]);
  });
  it("copes with an empty answer", () => assert.deepEqual(spotifyHits(null), []));
});

describe("signing in to the Android app through the browser", () => {
  it("asks Google for an ID token sent to the website's return page", () => {
    const u = new URL(googleSignInUrl({ clientId: "id.apps.googleusercontent.com", redirectUri: "https://x.github.io/app/app-login.html", state: "s1", nonceHash: "h1" }));
    assert.equal(u.origin + u.pathname, "https://accounts.google.com/o/oauth2/v2/auth");
    assert.equal(u.searchParams.get("response_type"), "id_token");
    assert.equal(u.searchParams.get("redirect_uri"), "https://x.github.io/app/app-login.html");
    assert.equal(u.searchParams.get("nonce"), "h1");
    assert.equal(u.searchParams.get("state"), "s1");
  });
  it("accepts the token only for the attempt this app started", () => {
    assert.deepEqual(readReturnLink(`${APP_SCHEME}://auth?state=s1&id_token=tok`, "s1"), { ok: true, idToken: "tok" });
    assert.equal(readReturnLink(`${APP_SCHEME}://auth?state=other&id_token=tok`, "s1")?.ok, false);
    assert.equal(readReturnLink(`${APP_SCHEME}://auth?state=s1&id_token=tok`, null)?.ok, false);
  });
  it("reports a cancelled sign-in and ignores other links", () => {
    assert.deepEqual(readReturnLink(`${APP_SCHEME}://auth?state=s1&error=access_denied`, "s1"), { ok: false, error: "Sign-in was cancelled." });
    assert.equal(readReturnLink("https://example.com/?id_token=x", "s1"), null);
  });
});
