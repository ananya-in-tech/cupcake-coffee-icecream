/**
 * What search engines and link previews see for each page. The pure functions here are used by the app
 * (title, description, canonical, robots) and by the build (sitemap.xml, robots.txt), and are tested directly.
 */

export const SITE_NAME = "Cupcake Coffee Icecream";
export const SITE_DESCRIPTION =
  "Free interview prep tracker: DSA problems by topic, OS, DBMS, networks, OOP and system design, with a focus timer, spaced revision and streaks.";

/** The parts of a topic list the page metadata needs. */
export interface SheetInfo {
  id: string;
  title: string;
  short: string;
  kind: "problems" | "topics";
  items: { diff?: string }[];
}

export interface PageMeta {
  title: string;
  description: string;
  /** False for personal pages (your dashboard, journal…): there's nothing for a search engine to show there. */
  index: boolean;
}

const PERSONAL: Record<string, string> = {
  dashboard: "Dashboard",
  notes: "Notes",
  analytics: "Analytics",
  focus: "Focus timer",
  revise: "Revision",
  contests: "Contests",
  journal: "Journal",
  settings: "Settings",
};

/** Metadata for a resolved route such as "welcome", "dashboard" or "sheet/dsa". */
export function pageMeta(page: string, sheet?: SheetInfo): PageMeta {
  if (page === "welcome") return { title: `${SITE_NAME} · Interview prep tracker`, description: SITE_DESCRIPTION, index: true };
  if (page === "developer")
    return {
      title: `Meet the developer · ${SITE_NAME}`,
      description: "Say hello to Ananya, the developer of Cupcake Coffee Icecream: send feedback, report a bug or suggest a topic for the free interview prep tracker.",
      index: true,
    };
  if (sheet) {
    const problems = sheet.items.filter((i) => i.diff).length;
    const what = sheet.kind === "problems" ? `${problems} problems by topic` : `${sheet.items.length} interview topics`;
    return {
      title: `${sheet.short}: ${what} · ${SITE_NAME}`,
      description:
        sheet.kind === "problems"
          ? `${sheet.title} checklist for coding interviews: ${problems} problems and ${sheet.items.length - problems} concepts in learning order, with links to every source and progress tracking.`
          : `${sheet.title} for software engineering interviews: ${sheet.items.length} topics to mark Learning or Done, with notes and links to study material.`,
      index: true,
    };
  }
  return { title: `${PERSONAL[page.split("/")[0]] ?? "Dashboard"} · ${SITE_NAME}`, description: SITE_DESCRIPTION, index: false };
}

/** The pages worth listing in search results: the landing page, Meet the developer, and each topic list. */
export const publicRoutes = (sheetIds: string[]) => ["welcome", "developer", ...sheetIds.map((id) => `sheet/${id}`)];

const xmlEscape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function sitemapXml(siteUrl: string, routes: string[], lastmod: string): string {
  const urls = routes
    .map((r) => `  <url><loc>${xmlEscape(siteUrl + r)}</loc><lastmod>${lastmod}</lastmod><priority>${r === "welcome" ? "1.0" : "0.8"}</priority></url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function robotsTxt(siteUrl: string): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}sitemap.xml\n`;
}

/** Applies a page's metadata to the document head. */
export function applyPageMeta(meta: PageMeta, canonicalUrl: string) {
  const set = (selector: string, attr: string, value: string, create: () => HTMLElement) => {
    let el = document.head.querySelector(selector);
    if (!el) document.head.appendChild((el = create()));
    el.setAttribute(attr, value);
  };
  const newMeta = (key: "name" | "property", name: string) => () => {
    const m = document.createElement("meta");
    m.setAttribute(key, name);
    return m;
  };
  set('meta[name="description"]', "content", meta.description, newMeta("name", "description"));
  set('meta[name="robots"]', "content", meta.index ? "index, follow" : "noindex, follow", newMeta("name", "robots"));
  set('meta[property="og:title"]', "content", meta.title, newMeta("property", "og:title"));
  set('meta[property="og:description"]', "content", meta.description, newMeta("property", "og:description"));
  set('meta[property="og:url"]', "content", canonicalUrl, newMeta("property", "og:url"));
  set('link[rel="canonical"]', "href", canonicalUrl, () => {
    const l = document.createElement("link");
    l.rel = "canonical";
    return l;
  });
}
