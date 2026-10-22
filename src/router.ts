import { useEffect, useState } from "react";
import { BASE, routeOf, url } from "./paths";
import { decodeDeepLink } from "./routing";

const EVENT = "cci:route";

export const currentRoute = () => routeOf(window.location.pathname);

/** Go to a route such as "dashboard" or "sheet/dsa". `replace` swaps the current history entry instead of adding one. */
export function navigate(route: string, opts: { replace?: boolean } = {}) {
  const target = url(route);
  if (window.location.pathname === target && !window.location.search) {
    if (!opts.replace) window.scrollTo({ top: 0 });
    return;
  }
  if (opts.replace) window.history.replaceState(null, "", target);
  else window.history.pushState(null, "", target);
  window.dispatchEvent(new Event(EVENT));
  if (!opts.replace) window.scrollTo({ top: 0 });
}

/** The current route, kept in step with back/forward buttons and navigate(). */
export function useRoute() {
  const [route, setRoute] = useState(currentRoute);
  useEffect(() => {
    const on = () => setRoute(currentRoute());
    window.addEventListener("popstate", on);
    window.addEventListener(EVENT, on);
    return () => {
      window.removeEventListener("popstate", on);
      window.removeEventListener(EVENT, on);
    };
  }, []);
  return route;
}

/**
 * Makes ordinary <a href> links inside the site navigate without a page load.
 * Links keep their real URLs, so they still open in a new tab, copy cleanly and work without JavaScript running yet.
 */
export function installLinkNavigation() {
  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
    if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
    const u = new URL(a.href, window.location.href);
    if (u.origin !== window.location.origin || !u.pathname.startsWith(BASE)) return;
    e.preventDefault();
    navigate(routeOf(u.pathname));
  });
}

/** Turns the address GitHub Pages' 404.html sent us to ("/repo/?/dashboard") back into the real one before the app starts. */
export function restoreDeepLink() {
  const { search, hash, pathname } = window.location;
  if (!pathname.startsWith(BASE)) return;
  const real = decodeDeepLink(search, hash, BASE);
  if (real) window.history.replaceState(null, "", real);
}
