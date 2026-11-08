import { useEffect, useRef, useState, type ReactNode } from "react";
import { SHEETS } from "../data";
import { AREA_COLOR, PixelMark } from "./ui";
import ThemeToggle from "./ThemeToggle";
import { url } from "../paths";

const PAGES = [
  { route: "dashboard", label: "Dashboard" },
  { route: "notes", label: "Notes" },
  { route: "analytics", label: "Analytics" },
  { route: "focus", label: "Focus timer" },
  { route: "revise", label: "Revision" },
  { route: "contests", label: "Contests" },
  { route: "journal", label: "Journal" },
];

interface Props {
  /** "landing": page links on wide screens and a short menu for the landing page. "app": the tracker's header on small screens, with every page in the menu. */
  variant: "landing" | "app";
  /** The current route, highlighted in the menu. */
  current?: string;
  /** Revisions due today, shown on the Revision link. */
  due?: number;
  /** Extra links at the top of the menu, such as sections of the landing page. */
  menuTop?: (close: () => void) => ReactNode;
  /** Shown before the icons on the right, such as a Sign in button. */
  action?: ReactNode;
  /** Replaces the timer icon, e.g. with the running timer. */
  timer?: ReactNode;
  onLogo?: (e: React.MouseEvent) => void;
}

/**
 * The pixel-framed header: logo on the left; theme, focus timer and a menu with every page on the right.
 * The landing page uses it at every size, and the tracker uses it on screens too narrow for the sidebar.
 */
export default function SiteNav({ variant, current, due, menuTop, action, timer, onLogo }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLElement>(null);
  const close = () => setOpen(false);

  // Close on Escape, on a tap outside, and whenever the page changes.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [open]);
  useEffect(close, [current]);

  const cur = (r: string) => (current === r ? "page" : undefined);
  const id = `${variant}-menu`;

  return (
    <header ref={ref} className={"lp-nav" + (variant === "app" ? " app-nav" : "")}>
      {variant === "landing" && (
        <nav className="lp-nav-side" aria-label="Tracker">
          {PAGES.filter((p) => !["focus", "notes", "analytics"].includes(p.route)).map((p) => <a key={p.route} href={url(p.route)}>{p.label}</a>)}
        </nav>
      )}
      <a className="lp-logo" href={url("welcome")} aria-label="Cupcake Coffee Icecream home" onClick={onLogo}>
        <span className="brand-mark" aria-hidden="true"><PixelMark /></span>
        CCI
      </a>
      <div className="lp-nav-side lp-nav-end">
        {action}
        {variant === "landing" && (
          <a className="lp-icon lp-dev" href={url("developer")} aria-label="Meet the developer" title="Meet the developer" aria-current={cur("developer")}><DevIcon /></a>
        )}
        <ThemeToggle className="lp-icon" />
        {timer ?? <a className="lp-icon" href={url("focus")} aria-label="Focus timer" title="Focus timer"><TimerIcon /></a>}
        <button type="button" className="lp-icon" aria-label={open ? "Close menu" : "Menu"} aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
          {open ? <CloseIcon /> : <MenuIcon />}
        </button>
      </div>
      {open && (
        <nav className="lp-menu" id={id} aria-label="Menu" onClick={(e) => (e.target as Element).closest("a, button") && close()}>
          {menuTop?.(close)}
          {/* The landing page keeps its own short menu; the tracker lists every page and topic. */}
          {variant === "app" && (
            <>
              <span className="lp-menu-label">Tracker</span>
              {PAGES.map((p) => (
                <a key={p.route} href={url(p.route)} aria-current={cur(p.route)}>
                  {p.label}
                  {p.route === "revise" && due ? <span className="badge">{due}</span> : null}
                </a>
              ))}
              <span className="lp-menu-label">Topics</span>
              {SHEETS.map((s) => (
                <a key={s.id} href={url(`sheet/${s.id}`)} aria-current={cur(`sheet/${s.id}`)} style={{ "--c": AREA_COLOR[s.area] } as React.CSSProperties}>
                  <span className="dot" aria-hidden="true" />
                  {s.short}
                </a>
              ))}
            </>
          )}
          <hr />
          <a href={url("settings")} aria-current={cur("settings")}>Settings</a>
          <a href={url("developer")} aria-current={cur("developer")}>Meet the developer</a>
        </nav>
      )}
    </header>
  );
}

/* Pixel icons for the header, drawn on a 9 × 9 grid. */
const iconProps = { width: 18, height: 18, viewBox: "0 0 9 9", fill: "currentColor", shapeRendering: "crispEdges" as const, "aria-hidden": true };
const TimerIcon = () => <svg {...iconProps}><path d="M3 0h3v1H3zM2 2h5v1H2zM1 3h1v4H1zM7 3h1v4H7zM2 7h5v1H2zM4 3h1v3H4zM5 5h1v1H5z" /></svg>;
const DevIcon = () => <svg {...iconProps}><path d="M3 0h3v1H3zM2 1h1v3H2zM6 1h1v3H6zM3 4h3v1H3zM4 2h1v1H4zM1 6h7v1H1zM0 7h1v2H0zM8 7h1v2H8zM1 5h2v1H1zM6 5h2v1H6z" /></svg>;
const MenuIcon = () => <svg {...iconProps}><path d="M1 1h7v1H1zM1 4h7v1H1zM1 7h7v1H1z" /></svg>;
const CloseIcon = () => <svg {...iconProps}><path d="M1 1h1v1H1zM2 2h1v1H2zM3 3h1v1H3zM4 4h1v1H4zM5 5h1v1H5zM6 6h1v1H6zM7 7h1v1H7zM7 1h1v1H7zM6 2h1v1H6zM5 3h1v1H5zM3 5h1v1H3zM2 6h1v1H2zM1 7h1v1H1z" /></svg>;
