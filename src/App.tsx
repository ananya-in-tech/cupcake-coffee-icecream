import { useEffect } from "react";
import { SHEETS, sheetById } from "./data";
import { AREA_COLOR, PixelMark, ToastProvider, setBaseTitle, setTitlePrefix, useNow, useRoute } from "./components/ui";
import PixelScene from "./components/PixelScene";
import AppFooter from "./components/AppFooter";
import MiniTimer from "./components/MiniTimer";
import ThemeToggle from "./components/ThemeToggle";
import { navigate } from "./router";
import { url } from "./paths";
import { resolveRoute } from "./routing";
import type { SceneName } from "./pixel/scenes";
import { today } from "./store/dates";
import { fmtClock, tagLabel } from "./store/focus";
import { reviewQueue, sheetProgress } from "./store/stats";
import { StoreProvider, timerElapsed, useStore } from "./store/store";
import Focus from "./pages/Focus";
import Dashboard from "./pages/Dashboard";
import SheetView from "./pages/SheetView";
import Revision from "./pages/Revision";
import Contests from "./pages/Contests";
import Journal from "./pages/Journal";
import Settings from "./pages/Settings";
import Landing from "./pages/Landing";
import { SyncProvider } from "./sync/SyncProvider";
import { SyncLine } from "./components/SyncStatus";
import { MusicProvider, useMusic } from "./components/Music";

const PAGE_SCENE: Record<string, SceneName> = {
  dashboard: "canyon",
  sheet: "temple",
  contests: "temple",
  focus: "village",
  settings: "village",
  revise: "koi",
  journal: "koi",
};

const NAV_GROUPS = [
  { label: "DSA", ids: ["dsa"] },
  { label: "CS subjects", ids: ["os", "dbms", "cn", "oop"] },
  { label: "System design", ids: ["sd"] },
];

function Shell() {
  const route = useRoute();
  const { state } = useStore();
  const music = useMusic();
  const due = reviewQueue(state).filter((r) => r.next <= today()).length;

  useEffect(() => {
    const t = state.settings.theme;
    if (t === "system") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", t);
  }, [state.settings.theme]);

  // Which page to show, and the address to settle on: see resolveRoute() for the rules.
  const page = resolveRoute(route, state.settings.onboarded, (id) => !!sheetById(id));
  const [head] = page.split("/");
  const sheet = page.startsWith("sheet/") ? sheetById(page.slice(6)) : undefined;
  // Each page has its own season: spring canyon, summer temple, autumn koi pond, winter village.
  const scene = PAGE_SCENE[head] ?? "canyon";
  useEffect(() => {
    if (page !== route) navigate(page, { replace: true });
  }, [page, route]);

  useEffect(() => {
    setBaseTitle(
      page === "welcome"
        ? "Cupcake Coffee Icecream · Interview prep tracker"
        : (sheet ? sheet.short : { revise: "Revision", contests: "Contests", journal: "Journal", settings: "Settings", focus: "Focus" }[head] ?? "Dashboard") + " · Cupcake Coffee Icecream"
    );
  }, [head, sheet, page]);

  if (page === "welcome") return <Landing />;

  let content;
  if (sheet) content = <SheetView key={sheet.id} sheet={sheet} />;
  else if (head === "revise") content = <Revision />;
  else if (head === "contests") content = <Contests />;
  else if (head === "journal") content = <Journal />;
  else if (head === "settings") content = <Settings />;
  else if (head === "focus") content = <Focus />;
  else content = <Dashboard />;

  const cur = (r: string) => (page === r ? "page" : undefined);
  const links = [
    { href: "dashboard", label: "Dashboard" },
    { href: "focus", label: "Focus timer" },
    { href: "revise", label: "Revision", badge: due },
    { href: "contests", label: "Contests" },
    { href: "journal", label: "Journal" },
  ];

  return (
    <div className="shell">
      <aside className="side">
        <div className="brand-row">
          <a className="brand" href={url("welcome")} title="Cupcake Coffee Icecream home" style={{ color: "var(--ink)", textDecoration: "none" }}>
            <span className="brand-mark" aria-hidden="true"><PixelMark /></span>
            Cupcake Coffee Icecream
          </a>
          <ThemeToggle />
        </div>
        <RunningPill />
        <nav className="nav nav-group" aria-label="Main">
          {links.map((l) => (
            <a key={l.href} href={url(l.href)} aria-current={cur(l.href)}>
              {l.label}
              {l.badge ? <span className="badge">{l.badge}</span> : null}
            </a>
          ))}
        </nav>
        {NAV_GROUPS.map((g) => (
          <nav className="nav nav-group" key={g.label} aria-label={g.label}>
            <span className="label">{g.label}</span>
            {g.ids.map((id) => {
              const s = sheetById(id)!;
              const p = sheetProgress(s, state);
              return (
                <a key={id} href={url(`sheet/${id}`)} aria-current={cur(`sheet/${id}`)} style={{ "--c": AREA_COLOR[s.area] } as React.CSSProperties}>
                  <span className="dot" />
                  {s.short}
                  <span className="pct">{Math.round((p.done / p.total) * 100)}%</span>
                </a>
              );
            })}
          </nav>
        ))}
        <nav className="nav nav-group" aria-label="Settings">
          <a href={url("settings")} aria-current={cur("settings")}>Settings</a>
        </nav>
        <div className="side-foot">
          <SyncLine />
          <a href={url("welcome")}>About Cupcake Coffee Icecream</a>
        </div>
      </aside>

      <nav className="topbar" aria-label="Main">
        <RunningPill compact />
        {links.map((l) => (
          <a key={l.href} href={url(l.href)} aria-current={cur(l.href)}>{l.label}{l.badge ? ` (${l.badge})` : ""}</a>
        ))}
        {SHEETS.map((s) => (
          <a key={s.id} href={url(`sheet/${s.id}`)} aria-current={cur(`sheet/${s.id}`)}>{s.short}</a>
        ))}
        <a href={url("settings")} aria-current={cur("settings")}>Settings</a>
        <ThemeToggle />
      </nav>

      <main className={music.docked ? "with-dock" : undefined}>
        <div className="scene-strip" key={scene} aria-hidden="true"><PixelScene scene={scene} kind="strip" /></div>
        {content}
        {head !== "settings" && <AppFooter />}
      </main>
    </div>
  );
}

/** The running timer, visible from every page. It ticks on its own so the rest of the shell doesn't re-render each second. */
function RunningPill({ compact }: { compact?: boolean }) {
  const { state } = useStore();
  const t = state.timer;
  const now = useNow(!!t && !t.pausedAt);
  const text = t ? fmtClock(timerElapsed(t, now)) : "";
  useEffect(() => {
    if (compact) return; // the sidebar pill owns the title
    setTitlePrefix(t ? (t.pausedAt ? `❚❚ ${text}` : `● ${text}`) : "");
  }, [t, text, compact]);
  if (!t) return null;
  return (
    <a className={"run-pill" + (t.pausedAt ? " paused" : "")} href={url("focus")} title={tagLabel(t, true)} style={compact ? { flex: "none", padding: "5px 10px", borderRadius: 999 } : undefined}>
      <span className="dot-live" aria-hidden="true" />
      <b className="num">{text}</b>
      {!compact && <span className="what">{tagLabel(t)}</span>}
    </a>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <SyncProvider>
        <ToastProvider>
          <MusicProvider>
            <Shell />
            <MiniTimer />
          </MusicProvider>
        </ToastProvider>
      </SyncProvider>
    </StoreProvider>
  );
}
