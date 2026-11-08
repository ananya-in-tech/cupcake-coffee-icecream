import { useEffect } from "react";
import { sheetById } from "./data";
import { AREA_COLOR, PixelMark, ToastProvider, setBaseTitle, setTitlePrefix, useNow, useRoute } from "./components/ui";
import PixelScene from "./components/PixelScene";
import AppFooter from "./components/AppFooter";
import MiniTimer from "./components/MiniTimer";
import ThemeToggle from "./components/ThemeToggle";
import SiteNav from "./components/SiteNav";
import { navigate } from "./router";
import { url } from "./paths";
import { resolveRoute } from "./routing";
import { applyPageMeta, pageMeta } from "./seo";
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
import Notes from "./pages/Notes";
import Analytics from "./pages/Analytics";
import NotesPanel from "./components/NotesPanel";
import Landing from "./pages/Landing";
import Developer from "./pages/Developer";
import { SyncProvider } from "./sync/SyncProvider";
import { SyncButton, SyncLine } from "./components/SyncStatus";
import CommandPalette from "./components/CommandPalette";
import Reminders from "./components/Reminders";
import { MusicProvider, useMusic } from "./components/Music";

const PAGE_SCENE: Record<string, SceneName> = {
  dashboard: "canyon",
  analytics: "canyon",
  notes: "koi",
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

  // Title, description, canonical address and whether search engines should list this page.
  useEffect(() => {
    const meta = pageMeta(page, sheet);
    setBaseTitle(meta.title);
    applyPageMeta(meta, window.location.origin + url(page));
  }, [sheet, page]);

  if (page === "welcome") return <Landing />;
  if (page === "developer") return <Developer />;
  const [, noteId, noteMode] = page.split("/");
  if (head === "notes" && noteMode === "focus") return <><Notes noteId={noteId} focus /><NotesPanel /></>;

  let content;
  if (sheet) content = <SheetView key={sheet.id} sheet={sheet} />;
  else if (head === "notes") content = <Notes noteId={noteId} />;
  else if (head === "analytics") content = <Analytics />;
  else if (head === "revise") content = <Revision />;
  else if (head === "contests") content = <Contests />;
  else if (head === "journal") content = <Journal />;
  else if (head === "settings") content = <Settings />;
  else if (head === "focus") content = <Focus />;
  else content = <Dashboard />;

  const cur = (r: string) => (page === r || page.startsWith(r + "/") ? "page" : undefined);
  const links = [
    { href: "dashboard", label: "Dashboard" },
    { href: "notes", label: "Notes" },
    { href: "analytics", label: "Analytics" },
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
          <a href={url("developer")}>Meet the developer</a>
        </nav>
        <div className="side-foot">
          <SyncLine />
          <SyncButton />
          <a href={url("welcome")}>About Cupcake Coffee Icecream</a>
        </div>
      </aside>

      {/* Narrow screens: the sidebar gives way to the same pixel header as the landing page. */}
      <SiteNav variant="app" current={page} due={due} timer={state.timer ? <RunningPill compact /> : undefined} />

      <main className={music.docked ? "with-dock" : undefined}>
        <div className="scene-strip" key={scene} aria-hidden="true"><PixelScene scene={scene} kind="strip" /></div>
        <Reminders />
        {content}
        {head !== "settings" && head !== "notes" && <AppFooter />}
      </main>
      <NotesPanel />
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
            <CommandPalette />
          </MusicProvider>
        </ToastProvider>
      </SyncProvider>
    </StoreProvider>
  );
}
