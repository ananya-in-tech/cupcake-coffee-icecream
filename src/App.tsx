import { useEffect } from "react";
import { SHEETS, sheetById } from "./data";
import { AREA_COLOR, PixelMark, ToastProvider, setBaseTitle, setTitlePrefix, useNow, useRoute } from "./components/ui";
import PixelScene from "./components/PixelScene";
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

  const [head, arg] = route.split("/");
  // Each page has its own season: spring canyon, summer temple, autumn koi pond, winter village.
  const scene = PAGE_SCENE[head] ?? "canyon";
  const sheet = head === "sheet" ? sheetById(arg) : undefined;
  // The landing page lives at #/welcome; it is also the home page until you start tracking.
  const showLanding = head === "welcome" || (head === "" && !state.settings.onboarded);

  useEffect(() => {
    setBaseTitle(
      showLanding
        ? "Cupcake Coffee Icecream · Interview prep tracker"
        : (sheet ? sheet.short : { revise: "Revision", contests: "Contests", journal: "Journal", settings: "Settings", focus: "Focus" }[head] ?? "Dashboard") + " · Cupcake Coffee Icecream"
    );
  }, [head, sheet, showLanding]);

  if (showLanding) return <Landing />;

  let page;
  if (sheet) page = <SheetView key={sheet.id} sheet={sheet} />;
  else if (head === "revise") page = <Revision />;
  else if (head === "contests") page = <Contests />;
  else if (head === "journal") page = <Journal />;
  else if (head === "settings") page = <Settings />;
  else if (head === "focus") page = <Focus />;
  else page = <Dashboard />;

  const cur = (r: string) => (route === r || (r === "dashboard" && !route) ? "page" : undefined);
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
        <a className="brand" href="#/welcome" title="Cupcake Coffee Icecream home" style={{ color: "var(--ink)", textDecoration: "none" }}>
          <span className="brand-mark" aria-hidden="true"><PixelMark /></span>
          Cupcake Coffee Icecream
        </a>
        <RunningPill />
        <nav className="nav nav-group" aria-label="Main">
          {links.map((l) => (
            <a key={l.href} href={`#/${l.href}`} aria-current={cur(l.href)}>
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
                <a key={id} href={`#/sheet/${id}`} aria-current={cur(`sheet/${id}`)} style={{ "--c": AREA_COLOR[s.area] } as React.CSSProperties}>
                  <span className="dot" />
                  {s.short}
                  <span className="pct">{Math.round((p.done / p.total) * 100)}%</span>
                </a>
              );
            })}
          </nav>
        ))}
        <nav className="nav nav-group" aria-label="Settings">
          <a href="#/settings" aria-current={cur("settings")}>Settings</a>
        </nav>
        <div className="side-foot">
          <SyncLine />
          <a href="#/welcome">About Cupcake Coffee Icecream</a>
        </div>
      </aside>

      <nav className="topbar" aria-label="Main">
        <RunningPill compact />
        {links.map((l) => (
          <a key={l.href} href={`#/${l.href}`} aria-current={cur(l.href)}>{l.label}{l.badge ? ` (${l.badge})` : ""}</a>
        ))}
        {SHEETS.map((s) => (
          <a key={s.id} href={`#/sheet/${s.id}`} aria-current={cur(`sheet/${s.id}`)}>{s.short}</a>
        ))}
        <a href="#/settings" aria-current={cur("settings")}>Settings</a>
      </nav>

      <main className={music.docked ? "with-dock" : undefined}>
        <div className="scene-strip" key={scene} aria-hidden="true"><PixelScene scene={scene} kind="strip" /></div>
        {page}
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
    <a className={"run-pill" + (t.pausedAt ? " paused" : "")} href="#/focus" title={tagLabel(t, true)} style={compact ? { flex: "none", padding: "5px 10px", borderRadius: 999 } : undefined}>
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
          </MusicProvider>
        </ToastProvider>
      </SyncProvider>
    </StoreProvider>
  );
}
