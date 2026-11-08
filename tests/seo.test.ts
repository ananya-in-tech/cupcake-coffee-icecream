import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { SHEETS } from "../src/data";
import { build404Html } from "../src/spa404";
import { pageMeta, publicRoutes, robotsTxt, sitemapXml } from "../src/seo";

const SITE = "https://ananya-in-tech.github.io/cupcake-coffee-icecream/";

describe("page metadata", () => {
  it("lists the landing page and every topic list in search", () => {
    assert.equal(pageMeta("welcome").index, true);
    assert.equal(pageMeta("developer").index, true);
    for (const s of SHEETS) assert.equal(pageMeta(`sheet/${s.id}`, s).index, true, s.id);
  });
  it("keeps personal pages out of search", () => {
    for (const p of ["dashboard", "notes", "notes/abc", "analytics", "focus", "revise", "contests", "journal", "settings"]) assert.equal(pageMeta(p).index, false, p);
  });
  it("gives every page a unique title and a useful description", () => {
    const pages = ["welcome", "developer", "dashboard", "focus", "revise", "contests", "journal", "settings"].map((p) => pageMeta(p));
    const sheets = SHEETS.map((s) => pageMeta(`sheet/${s.id}`, s));
    const titles = [...pages, ...sheets].map((m) => m.title);
    assert.equal(new Set(titles).size, titles.length);
    for (const m of [...pages, ...sheets]) {
      assert.ok(m.description.length >= 70 && m.description.length <= 200, `${m.title}: ${m.description.length} chars`);
    }
  });
  it("counts DSA problems in the title", () => {
    const dsa = SHEETS.find((s) => s.id === "dsa")!;
    const problems = dsa.items.filter((i) => i.diff).length;
    assert.match(pageMeta("sheet/dsa", dsa).title, new RegExp(`${problems} problems`));
  });
});

describe("sitemap and robots", () => {
  const routes = publicRoutes(SHEETS.map((s) => s.id));
  const xml = sitemapXml(SITE, routes, "2026-10-23");
  it("lists only public pages, as absolute URLs", () => {
    assert.equal((xml.match(/<url>/g) ?? []).length, SHEETS.length + 2);
    assert.ok(xml.includes(`<loc>${SITE}developer</loc>`));
    assert.ok(xml.includes(`<loc>${SITE}welcome</loc>`));
    assert.ok(xml.includes(`<loc>${SITE}sheet/dsa</loc>`));
    assert.ok(!xml.includes("dashboard") && !xml.includes("#"));
  });
  it("points robots.txt at the sitemap", () => assert.match(robotsTxt(SITE), new RegExp(`Sitemap: ${SITE}sitemap\\.xml`)));
  it("keeps the 404 redirect page out of search", () => assert.match(build404Html(1), /<meta name="robots" content="noindex"/));
});
