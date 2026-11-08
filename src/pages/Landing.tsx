import { useEffect, useRef } from "react";
import PixelScene from "../components/PixelScene";
import { SHEETS, sheetById } from "../data";
import { AREA_COLOR } from "../components/ui";
import { GoogleMark } from "../components/SyncStatus";
import SiteNav from "../components/SiteNav";
import LandingFooter from "../components/LandingFooter";
import { useEntry } from "../components/useEntry";
import { firebaseConfigured } from "../sync/firebase";
import { url } from "../paths";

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
  { icon: ICONS.loop, title: "Revision that comes back", body: "Recall the approach, check your notes, then rate it. Spaced repetition brings each problem back just before you'd forget it.", c: "var(--t-contest)" },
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
  const { returning, start, signInLabel, signInOrStart, restore, sync } = useEntry();
  const fileRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  useReveal(rootRef);

  // The logo leads to this page, so here it scrolls back to the top.
  const toTop = (e: React.MouseEvent) => {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const goTo = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="lp" ref={rootRef}>
      <SiteNav
        variant="landing"
        current="welcome"
        onLogo={toTop}
        action={<button type="button" className="lp-nav-btn" onClick={signInOrStart}>{signInLabel}</button>}
        menuTop={() => (
          <>
            <a href={url("welcome")} onClick={(e) => goTo(e, "features")}>Features</a>
            <a href={url("welcome")} onClick={(e) => goTo(e, "day")}>How a day works</a>
            <a href={url("dashboard")} onClick={(e) => { e.preventDefault(); start(); }}>Open tracker</a>
          </>
        )}
      />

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

      <LandingFooter />
    </div>
  );
}
