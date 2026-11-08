/** Pure routing rules, with no browser or build-tool dependencies, so they can be tested directly. */

export const PAGES = ["welcome", "dashboard", "notes", "analytics", "focus", "revise", "contests", "journal", "settings", "developer"] as const;

export const normalizeBase = (base: string) => (base.endsWith("/") ? base : base + "/");

/** The real URL for a route, e.g. ("sheet/dsa", "/cupcake-coffee-icecream/") → "/cupcake-coffee-icecream/sheet/dsa". */
export const urlFor = (route: string, base: string) => normalizeBase(base) + route.replace(/^\/+/, "");

/** The route for a pathname, e.g. "/repo/sheet/dsa" → "sheet/dsa". Empty for the site root. */
export function routeFromPath(pathname: string, base: string): string {
  const b = normalizeBase(base);
  let p = pathname;
  if (p.startsWith(b)) p = p.slice(b.length);
  else if (p + "/" === b) p = "";
  return p.replace(/^\/+|\/+$/g, "");
}

/**
 * Which page to show for an address, which is also the address to settle on:
 * the site root goes to the landing page for new visitors and the dashboard once you've started;
 * an unknown address goes to the landing page; a topic list that doesn't exist goes to the dashboard.
 * A single note keeps its address ("notes/<id>"), and "notes/<id>/focus" opens it full screen.
 */
export function resolveRoute(route: string, onboarded: boolean, hasSheet: (id: string) => boolean): string {
  const [head, arg, mode] = route.split("/");
  if (head === "notes" && arg) return mode === "focus" ? `notes/${arg}/focus` : `notes/${arg}`;
  if ((PAGES as readonly string[]).includes(head)) return head;
  if (head === "sheet") return arg && hasSheet(arg) ? `sheet/${arg}` : "dashboard";
  return head === "" ? (onboarded ? "dashboard" : "welcome") : "welcome";
}

/**
 * GitHub Pages serves 404.html for addresses it doesn't know, which sends the visitor to the app's index with the
 * path in the query ("/repo/?/dashboard"). This puts the real address back, or returns null if there's nothing to restore.
 */
export function decodeDeepLink(search: string, hash: string, base: string): string | null {
  if (!search.startsWith("?/")) return null;
  const decoded = search
    .slice(1)
    .split("&")
    .map((s) => s.replace(/~and~/g, "&"))
    .join("?");
  return normalizeBase(base).slice(0, -1) + decoded + hash;
}
