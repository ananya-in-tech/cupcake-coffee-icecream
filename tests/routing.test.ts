import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import vm from "node:vm";
import { PAGES, decodeDeepLink, normalizeBase, resolveRoute, routeFromPath, urlFor } from "../src/routing";
import { build404Html } from "../src/spa404";

const BASE = "/cupcake-coffee-icecream/";
const sheets = new Set(["dsa", "os", "dbms", "cn", "oop", "sd"]);
const has = (id: string) => sheets.has(id);

describe("notes addresses", () => {
  it("keeps a single note's address", () => {
    assert.equal(resolveRoute("notes", true, has), "notes");
    assert.equal(resolveRoute("notes/abc123", true, has), "notes/abc123");
  });
  it("opens focus mode from its own address", () => {
    assert.equal(resolveRoute("notes/abc123/focus", true, has), "notes/abc123/focus");
    assert.equal(resolveRoute("notes/abc123/other", true, has), "notes/abc123");
  });
});

describe("urls without a #", () => {
  it("builds real paths under the site base", () => {
    assert.equal(urlFor("dashboard", BASE), "/cupcake-coffee-icecream/dashboard");
    assert.equal(urlFor("sheet/dsa", BASE), "/cupcake-coffee-icecream/sheet/dsa");
    assert.equal(urlFor("", BASE), BASE);
    assert.equal(urlFor("/focus", "/"), "/focus");
  });
  it("never produces a hash", () => {
    for (const r of [...PAGES, "sheet/dsa", ""]) assert.ok(!urlFor(r, BASE).includes("#"));
  });
  it("adds the trailing slash a base needs", () => assert.equal(normalizeBase("/repo"), "/repo/"));
  it("reads a route back from a pathname", () => {
    assert.equal(routeFromPath("/cupcake-coffee-icecream/dashboard", BASE), "dashboard");
    assert.equal(routeFromPath("/cupcake-coffee-icecream/sheet/dsa/", BASE), "sheet/dsa");
    assert.equal(routeFromPath("/cupcake-coffee-icecream/", BASE), "");
    assert.equal(routeFromPath("/cupcake-coffee-icecream", BASE), "");
    assert.equal(routeFromPath("/welcome", "/"), "welcome");
  });
  it("round-trips every page", () => {
    for (const r of [...PAGES, ...[...sheets].map((s) => `sheet/${s}`)]) assert.equal(routeFromPath(urlFor(r, BASE), BASE), r);
  });
});

describe("redirects", () => {
  it("shows every known page as it is", () => {
    for (const p of PAGES) assert.equal(resolveRoute(p, false, has), p);
    assert.equal(resolveRoute("sheet/os", false, has), "sheet/os");
  });
  it("sends the site root to welcome for new visitors", () => assert.equal(resolveRoute("", false, has), "welcome"));
  it("sends the site root to the dashboard once you have started", () => assert.equal(resolveRoute("", true, has), "dashboard"));
  it("sends unknown addresses to welcome", () => {
    for (const r of ["nope", "dashboard2", "sheet-dsa", "a/b/c"]) {
      assert.equal(resolveRoute(r, false, has), "welcome");
      assert.equal(resolveRoute(r, true, has), "welcome");
    }
  });
  it("sends a missing topic list to the dashboard", () => {
    assert.equal(resolveRoute("sheet/nope", false, has), "dashboard");
    assert.equal(resolveRoute("sheet", true, has), "dashboard");
  });
  it("drops extra path segments after a known page", () => assert.equal(resolveRoute("dashboard/extra", false, has), "dashboard"));
  it("is stable: resolving a result gives the same result", () => {
    for (const r of ["", "nope", "sheet/dsa", "sheet/x", "focus/1", "welcome"]) {
      const once = resolveRoute(r, true, has);
      assert.equal(resolveRoute(once, true, has), once);
    }
  });
});

/** Runs the 404.html script the way a browser would, and returns where it sends the visitor. */
function through404(address: string, keep: number): URL {
  const u = new URL(address);
  const script = build404Html(keep).match(/<script>([\s\S]*?)<\/script>/)![1];
  let target = "";
  vm.runInNewContext(script, {
    window: { location: { protocol: u.protocol, hostname: u.hostname, port: u.port, pathname: u.pathname, search: u.search, hash: u.hash, replace: (to: string) => (target = to) } },
  });
  return new URL(target);
}

describe("direct visits on GitHub Pages (404 fallback)", () => {
  const site = "https://ananya-in-tech.me";
  const real = (address: string, base = BASE, keep = 1) => {
    const via = through404(address, keep);
    assert.equal(via.pathname, base, "lands on the app's index");
    return decodeDeepLink(via.search, via.hash, base);
  };
  it("restores a page", () => assert.equal(real(`${site}/cupcake-coffee-icecream/dashboard`), "/cupcake-coffee-icecream/dashboard"));
  it("restores a nested path", () => assert.equal(real(`${site}/cupcake-coffee-icecream/sheet/dsa`), "/cupcake-coffee-icecream/sheet/dsa"));
  it("keeps a query string and a hash", () => assert.equal(real(`${site}/cupcake-coffee-icecream/sheet/dsa?a=1&b=2#top`), "/cupcake-coffee-icecream/sheet/dsa?a=1&b=2#top"));
  it("keeps an ampersand in the query intact", () => assert.equal(real(`${site}/cupcake-coffee-icecream/focus?x=a%26b&y=2`), "/cupcake-coffee-icecream/focus?x=a%26b&y=2"));
  it("works on a site served from the root of a domain", () => assert.equal(real(`${site}/settings`, "/", 0), "/settings"));
  it("keeps the port when developing locally", () => assert.equal(through404("http://127.0.0.1:4173/cupcake-coffee-icecream/journal", 1).host, "127.0.0.1:4173"));
  it("does nothing for an ordinary address", () => {
    assert.equal(decodeDeepLink("", "", BASE), null);
    assert.equal(decodeDeepLink("?code=abc&state=xyz", "", BASE), null);
  });
});
