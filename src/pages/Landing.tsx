import { useEffect, useRef, useState } from "react";
import PixelScene from "../components/PixelScene";
import { SHEETS, sheetById } from "../data";
import { AREA_COLOR, PixelMark, useToast } from "../components/ui";
import { normalize, useStore } from "../store/store";
import { GoogleMark } from "../components/SyncStatus";
import { firebaseConfigured } from "../sync/firebase";
import { useSync } from "../sync/SyncProvider";

const dsa = sheetById("dsa")!;
const dsaProblems = dsa.items.filter((it) => it.diff).length;
const dsaConcepts = dsa.items.length - dsaProblems;
const subjectTopics = SHEETS.filter((s) => s.id !== "dsa").reduce((a, s) => a + s.items.length, 0);

/** 8 × 8 pixel icons. `x` takes the feature colour, `d` the outline colour. */
const ICONS = {
  tree: ["...xx...", "...xx...", "...dd...", "..d..d..", ".d....d.", "xx....xx", "xx....xx", "........"],
  book: ["xxx..xxx", "xddxxddx", "xddxxddx", "xddxxddx", "xddxxddx", "xxxxxxxx", "........", "........"],
  hourglass: ["xxxxxxxx", ".x....x.", "..xddx..", "...dd...", "...dd...", "..x..x..", ".xddddx.", "xxxxxxxx"],
  loop: ["..xxxx..", ".x....x.", "x....xxx", "x.....x.", ".x......", ".x....x.", "..xxxx..", "........"],
  trophy: ["xxxxxxxx", "xxddddxx", ".xddddx.", ".xxddxx.", "..xxxx..", "...xx...", "..xxxx..", ".dddddd."],
  cloud: ["........", "...xx...", "..xddx..", ".xddddxx", "xddddddx", "xxxxxxxx", "........", "........"],
};

function PixelIcon({ rows }: { rows: string[] }) {
  return (
    <svg className="gem pixel-mark" viewBox="0 0 8 8" aria-hidden="true">
      {rows.flatMap((row, y) =>
        [...row].map((ch, x) => (ch === "." ? null : <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={ch === "x" ? "var(--c)" : "var(--edge)"} />)),
      )}
    </svg>
  );
}

const FEATURES = [
  { icon: ICONS.tree, title: "One DSA track, by topic", body: `${dsaProblems} problems and ${dsaConcepts} concepts across ${dsa.sections.length} topics, merged from takeUforward and GeeksforGeeks. Each problem appears once, with links to every source that covers it.`, c: "var(--t-dsa)" },
  { icon: ICONS.book, title: "CS subjects and system design", body: `${subjectTopics} topics across OS, DBMS, Computer Networks, OOP and system design, each marked Not started, Learning or Done.`, c: "var(--t-cs)" },
  { icon: ICONS.hourglass, title: "Focus timer", body: "Tag a session with a topic and the time adds to that topic. See exactly where your hours went this week.", c: "var(--t-sd)" },
  { icon: ICONS.loop, title: "Revision that comes back", body: "Rate each solve. Problems you struggled with return after 2, 7 and 21 days so they stick before the interview.", c: "var(--t-contest)" },
  { icon: ICONS.trophy, title: "Contests and rating", body: "Log your weekly contest, track upsolves and watch your rating trend per platform.", c: "var(--t-dsa)" },
  { icon: ICONS.cloud, title: "Synced, with backups you keep", body: "Sign in with Google to sync between your laptop and phone. You can still download a full backup file any time.", c: "var(--t-cs)" },
];

const DAY = [
  { t: "Start a focus timer", d: "Pick the topic you're working on, like Graphs › Topological sort." },
  { t: "Solve your daily problems", d: "Tick them off. The streak counts days you hit your goal." },
  { t: "Clear your revisions", d: "Re-solve what's due from a blank editor." },
  { t: "One contest a week", d: "Log it, then upsolve one problem you missed." },
];

// A fixed, illustrative 26-week pattern for the example card. It is decoration, not anyone's data.
const SAMPLE = Array.from({ length: 26 * 7 }, (_, i) => {
  const v = (Math.sin(i * 1.7) + Math.sin(i * 0.37) + 2) / 4;
  return i > 26 * 7 - 4 ? 0 : v > 0.78 ? 4 : v > 0.6 ? 3 : v > 0.42 ? 2 : v > 0.3 ? 1 : 0;
});

/** Adds `in` to every `.reveal` inside the landing page as it scrolls into view. */
function useReveal(root: React.RefObject<HTMLElement>) {
  useEffect(() => {
    const els = root.current?.querySelectorAll(".reveal");
    if (!els) return;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add("in");
          io.unobserve(e.target);
        }
      }),
      { threshold: 0.15 },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [root]);
}

export default function Landing() {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState(false);
  const [solid, setSolid] = useState(false);
  const sync = useSync();
  const returning = state.settings.onboarded || !!sync.user;
  useReveal(rootRef);

  // The header is pinned to the top: clear over the scene, solid once you scroll.
  useEffect(() => {
    const on = () => setSolid(window.scrollY > 40);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  const start = () => {
    if (!returning) dispatch({ type: "settings", patch: { onboarded: true } });
    window.location.hash = "#/dashboard";
  };

  const signInLabel = firebaseConfigured && !sync.user ? "Sign in" : returning ? "Open tracker" : "Start";
  const signInOrStart = async () => {
    if (firebaseConfigured && !sync.user) {
      if (await sync.signIn()) start();
    } else start();
  };
  // The logo always leads to the landing page; when you're already on it, it scrolls back to the top.
  const toTop = (e: React.MouseEvent) => {
    e.preventDefault();
    setMenu(false);
    if (window.location.hash !== "#/welcome") window.location.hash = "#/welcome";
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const goTo = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  const restore = async (file: File) => {
    try {
      const data = normalize(JSON.parse(await file.text()));
      dispatch({ type: "replace", state: { ...data, settings: { ...data.settings, onboarded: true } } });
      toast("Backup restored");
      window.location.hash = "#/dashboard";
    } catch {
      toast("That file isn't a Cupcake Coffee Icecream backup");
    }
  };

  return (
    <div className="lp" ref={rootRef}>
      <header className={"lp-nav" + (solid || menu ? " solid" : "")}>
        <nav className="lp-nav-side" aria-label="Tracks">
          <a href="#/sheet/dsa">DSA</a>
          <a href="#/sheet/os">CS subjects</a>
          <a href="#/sheet/sd">System design</a>
        </nav>
        <a className="lp-logo" href="#/welcome" aria-label="Cupcake Coffee Icecream home" onClick={toTop}>
          <span className="brand-mark" aria-hidden="true"><PixelMark /></span>
          CCI
        </a>
        <div className="lp-nav-side lp-nav-end">
          <button type="button" className="lp-nav-btn" onClick={signInOrStart}>{signInLabel}</button>
          <a className="lp-icon" href="#/focus" aria-label="Focus timer" title="Focus timer"><TimerIcon /></a>
          <button type="button" className="lp-icon" aria-label="Menu" aria-expanded={menu} aria-controls="lp-menu" onClick={() => setMenu((m) => !m)}>
            {menu ? <CloseIcon /> : <MenuIcon />}
          </button>
        </div>
        {menu && (
          <nav className="lp-menu" id="lp-menu" aria-label="Menu" onClick={() => setMenu(false)}>
            <a href="#features" onClick={(e) => goTo(e, "features")}>Features</a>
            <a href="#day" onClick={(e) => goTo(e, "day")}>How a day works</a>
            <a href="#/dashboard">Dashboard</a>
            <a href="#/focus">Focus timer</a>
            <a href="#/revise">Revision</a>
            <a href="#/contests">Contests</a>
            <a href="#/journal">Journal</a>
            <a href="#/settings">Settings</a>
          </nav>
        )}
      </header>

      <section className="lp-hero">
        <PixelScene scene="canyon" kind="hero" />
        <div className="lp-hero-copy">
          <h1>
            <span>Cupcake</span>
            <span>Coffee</span>
            <span>Icecream</span>
          </h1>
          <p className="lp-tag">Track the skills, not the platforms.</p>
          <p className="lp-sub">DSA, operating systems, databases, networks, OOP and system design in one place. Set a daily goal, time your focus by topic, and revise what you got wrong.</p>
          <div className="lp-cta-row">
            <button type="button" className="px-btn" onClick={start}>{returning ? "Open my tracker" : "Start tracking"}</button>
            {firebaseConfigured && !sync.user && (
              <button type="button" className="px-btn dark" onClick={async () => { if (await sync.signIn()) start(); }}>
                <GoogleMark /> Sign in with Google
              </button>
            )}
            <button type="button" className="px-link" onClick={() => fileRef.current?.click()}>Restore a backup</button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) restore(f); e.target.value = ""; }} />
          </div>
          <div className="lp-figures">
            <div><b className="num">{dsaProblems}</b><span>DSA problems</span></div>
            <div><b className="num">{dsa.sections.length}</b><span>DSA topics</span></div>
            <div><b className="num">{subjectTopics}</b><span>CS and design topics</span></div>
          </div>
        </div>
        <span className="lp-scroll" aria-hidden="true" />
      </section>

      <div className="lp-body">
        <section className="lp-section lp-example reveal">
          <div className="lp-example-copy">
            <span className="lp-kicker">Your dashboard</span>
            <h2 className="lp-h2">Your week at a glance</h2>
            <p className="muted">Solved today, time focused, revisions due, and how far along each topic is. This is an example, not anyone's data.</p>
          </div>
          <div className="lp-card" aria-label="Example of the dashboard">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <span className="label">Example week</span>
              <span className="chip" style={{ color: "var(--good)" }}>Goal streak 12 days</span>
            </div>
            <div className="lp-card-stats">
              <div><span className="label">Solved today</span><b className="num" style={{ color: "var(--good)" }}>3<small> / 3</small></b></div>
              <div><span className="label">Focused</span><b className="num">2h40</b></div>
              <div><span className="label">Due</span><b className="num">4</b></div>
            </div>
            <div className="lp-heat" aria-hidden="true">
              {SAMPLE.map((l, i) => <i key={i} data-l={l} />)}
            </div>
            <div className="bars">
              {[
                ["Graphs", 62, "var(--t-dsa)"],
                ["Dynamic programming", 41, "var(--t-dsa)"],
                ["Operating Systems", 28, "var(--t-cs)"],
                ["System design", 17, "var(--t-sd)"],
              ].map(([n, v, c]) => (
                <div className="bar cat-bar" key={n as string}>
                  <span>{n}</span>
                  <div className="meter" style={{ "--c": c } as React.CSSProperties}><i style={{ width: `${v}%` }} /></div>
                  <span className="num">{v}%</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      <section className="lp-band reveal">
        <PixelScene scene="temple" kind="band" />
        <div className="lp-band-copy">
          <span className="lp-kicker">One step at a time</span>
          <h2 className="lp-h2">Climb a little every day.</h2>
          <p>A few problems, one revision, a timed session. The stairs get shorter when you take them daily.</p>
        </div>
      </section>

      <div className="lp-body">
        <section className="lp-section reveal" id="features">
          <span className="lp-kicker">What's inside</span>
          <h2 className="lp-h2">Everything your prep needs, nothing it doesn't</h2>
          <div className="lp-grid">
            {FEATURES.map((f) => (
              <div className="lp-feature" key={f.title} style={{ "--c": f.c } as React.CSSProperties}>
                <PixelIcon rows={f.icon} />
                <h3>{f.title}</h3>
                <p>{f.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="lp-section reveal" id="day">
          <span className="lp-kicker">The daily quest</span>
          <h2 className="lp-h2">How a day works</h2>
          <ol className="lp-steps">
            {DAY.map((s) => (
              <li key={s.t}>
                <h3>{s.t}</h3>
                <p>{s.d}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="lp-section reveal">
          <span className="lp-kicker">The map</span>
          <h2 className="lp-h2">The DSA topics, in learning order</h2>
          <div className="lp-topics">
            {dsa.sections.map((s) => (
              <span key={s.title} className="lp-topic" style={{ "--c": AREA_COLOR.dsa } as React.CSSProperties}>
                {s.title}
                <span className="num">{s.groups.reduce((a, g) => a + g.items.filter((i) => i.diff).length, 0)}</span>
              </span>
            ))}
          </div>
        </section>
      </div>

      <section className="lp-cta reveal">
        <PixelScene scene="koi" kind="band" />
        <h2 className="lp-h2">Show up every day. We'll keep count.</h2>
        <p>Free and private. Works offline in your browser; sign in with Google to sync across devices.</p>
        <button type="button" className="px-btn" onClick={start}>{returning ? "Open my tracker" : "Start tracking"}</button>
      </section>

      <section className="lp-winter">
        <PixelScene scene="village" kind="band" />
      <footer className="lp-foot">
        <div className="lp-ghost" aria-hidden="true">CUPCAKE</div>
        <div className="lp-foot-card">
          <div className="lp-foot-top">
            <div className="lp-foot-about">
              <a className="lp-foot-logo" href="#/welcome" aria-label="Cupcake Coffee Icecream home" onClick={toTop}><span className="brand-mark" aria-hidden="true"><PixelMark /></span>CCI</a>
              <p>A daily tracker for software engineering interview prep. Skills, not platforms.</p>
              <a href="https://github.com/ananya-in-tech/cupcakes-coffee-icecream" target="_blank" rel="noreferrer" aria-label="Source code on GitHub"><GithubIcon /></a>
            </div>
            <nav className="lp-foot-cols" aria-label="Footer">
              <div>
                <h3>Tracks</h3>
                <a href="#/sheet/dsa">DSA</a>
                <a href="#/sheet/os">CS subjects</a>
                <a href="#/sheet/sd">System design</a>
              </div>
              <div>
                <h3>Tools</h3>
                <a href="#/focus">Focus timer</a>
                <a href="#/revise">Revision</a>
                <a href="#/contests">Contests</a>
                <a href="#/journal">Journal</a>
              </div>
              <div>
                <h3>Account</h3>
                <button type="button" onClick={signInOrStart}>{signInLabel}</button>
                <button type="button" onClick={() => fileRef.current?.click()}>Restore a backup</button>
                <a href="#/settings">Settings</a>
              </div>
            </nav>
          </div>
          <div className="lp-foot-bottom">
            <span>© {new Date().getFullYear()} Cupcake Coffee Icecream</span>
            <span>Your data stays in your browser</span>
          </div>
        </div>
      </footer>
      </section>
    </div>
  );
}

/* Pixel icons for the header, drawn on a 9 × 9 grid. */
const iconProps = { width: 18, height: 18, viewBox: "0 0 9 9", fill: "currentColor", shapeRendering: "crispEdges" as const, "aria-hidden": true };
const TimerIcon = () => <svg {...iconProps}><path d="M3 0h3v1H3zM2 2h5v1H2zM1 3h1v4H1zM7 3h1v4H7zM2 7h5v1H2zM4 3h1v3H4zM5 5h1v1H5z" /></svg>;
const MenuIcon = () => <svg {...iconProps}><path d="M1 1h7v1H1zM1 4h7v1H1zM1 7h7v1H1z" /></svg>;
const CloseIcon = () => <svg {...iconProps}><path d="M1 1h1v1H1zM2 2h1v1H2zM3 3h1v1H3zM4 4h1v1H4zM5 5h1v1H5zM6 6h1v1H6zM7 7h1v1H7zM7 1h1v1H7zM6 2h1v1H6zM5 3h1v1H5zM3 5h1v1H3zM2 6h1v1H2zM1 7h1v1H1z" /></svg>;
const GithubIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.47-1.11-1.47-.9-.62.07-.6.07-.6 1 .07 1.52 1.03 1.52 1.03.89 1.52 2.34 1.08 2.9.83.09-.64.35-1.08.63-1.33-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02a9.5 9.5 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.37.2 2.39.1 2.64.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.69-4.57 4.93.36.31.68.92.68 1.85v2.74c0 .27.18.58.69.48A10 10 0 0 0 12 2z" />
  </svg>
);
