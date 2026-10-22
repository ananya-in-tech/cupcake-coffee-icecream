import { normalizeBase, routeFromPath, urlFor } from "./routing";

/**
 * URLs without a "#". The site is served from a sub-path on GitHub Pages (for example /cupcake-coffee-icecream/)
 * and from "/" in development, so every link is built from Vite's base URL.
 */
export const BASE = normalizeBase(import.meta.env.BASE_URL);

/** The real URL for a route, e.g. url("sheet/dsa") → "/cupcake-coffee-icecream/sheet/dsa". */
export const url = (route = "") => urlFor(route, BASE);

/** The route for a location's pathname, e.g. "dashboard" or "sheet/dsa". Empty for the site root. */
export const routeOf = (pathname: string) => routeFromPath(pathname, BASE);

/** The address Spotify and other sign-in providers send people back to: the site root. */
export const siteRoot = () => window.location.origin + BASE;
