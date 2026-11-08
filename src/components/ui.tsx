import { Component, createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { addDays, fmt, today, weekStart } from "../store/dates";
import logoUrl from "../brand/logo-128.png";

export const AREA_COLOR: Record<string, string> = {
  dsa: "var(--t-dsa)",
  cs: "var(--t-cs)",
  sd: "var(--t-sd)",
  contest: "var(--t-contest)",
};
const DIFF_LABEL = { E: "Easy", M: "Medium", H: "Hard" } as const;

export function DiffPill({ d }: { d?: "E" | "M" | "H" }) {
  if (!d) return null;
  return <span className={`pill d-${d}`}>{DIFF_LABEL[d]}</span>;
}

export function Meter({ value, total, color }: { value: number; total: number; color?: string }) {
  const pct = total ? Math.min(100, (value / total) * 100) : 0;
  return (
    <div className="meter" style={color ? ({ "--c": color } as React.CSSProperties) : undefined} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <i style={{ width: pct + "%" }} />
    </div>
  );
}

export function Ring({ value, total, color, size = 56, label }: { value: number; total: number; color: string; size?: number; label?: string }) {
  const id = useId().replace(/:/g, "");
  const sw = size > 80 ? 9 : 6;
  const r = (size - sw - 2) / 2;
  const c = 2 * Math.PI * r;
  const pct = total ? value / total : 0;
  const text = label ?? `${Math.round(pct * 100)}%`;
  // The ring is cut into blocks; progress reveals blocks through a mask so they stay whole.
  const blocks = size > 80 ? 32 : 20;
  const dash = `${c / blocks - 2} 2`;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" style={{ flex: "none" }}>
      <mask id={id}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="white" strokeWidth={sw + 2} strokeDasharray={`${c * pct} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </mask>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" style={{ stroke: "var(--sunken)" }} strokeWidth={sw} strokeDasharray={dash} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      {pct > 0 && <circle cx={size / 2} cy={size / 2} r={r} fill="none" style={{ stroke: color }} strokeWidth={sw} strokeDasharray={dash} mask={`url(#${id})`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />}
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" style={{ fill: "var(--ink)", font: `600 ${Math.min(size / 4.2, (size * 1.5) / Math.max(text.length, 4))}px var(--mono)` }}>
        {text}
      </text>
    </svg>
  );
}

/** The app icon: the summit in its navy pixel frame. Generated from favicon-icon/CCI-favicon.png by `npm run brand`. */
export function PixelMark() {
  return <img className="pixel-mark" src={logoUrl} alt="" width={128} height={128} draggable={false} />;
}

/** 52-week grid. `level` maps a date to 0–4. */
export function Heatmap({ level, title }: { level: (date: string) => number; title: (date: string) => string }) {
  const t = today();
  const start = addDays(weekStart(t), -51 * 7);
  const cells: ReactNode[] = [];
  const months: { col: number; label: string }[] = [];
  for (let i = 0, s = start; i < 52 * 7; i++, s = addDays(s, 1)) {
    if (i % 7 === 0) {
      const col = i / 7;
      const label = fmt(s, { month: "short" });
      if (!months.length || months[months.length - 1].label !== label) months.push({ col, label });
    }
    const future = s > t;
    cells.push(<i key={s} data-l={future ? 0 : level(s)} className={(s === t ? "today " : "") + (future ? "future" : "")} title={future ? undefined : title(s)} />);
  }
  return (
    // Start scrolled to the right so today is visible on narrow screens.
    <div className="heat-wrap" ref={(el) => { if (el && !el.dataset.scrolled) { el.scrollLeft = el.scrollWidth; el.dataset.scrolled = "1"; } }}>
      <div style={{ position: "relative", height: 16, width: 52 * 15 }}>
        {months.slice(months[0]?.col === 0 && months[1]?.col < 3 ? 1 : 0).map((m) => (
          <span key={m.col} className="muted" style={{ position: "absolute", left: m.col * 15, fontSize: 11 }}>
            {m.label}
          </span>
        ))}
      </div>
      <div className="heat">{cells}</div>
    </div>
  );
}

/** Vertical bar chart for a run of days with an optional goal line. */
export function DayBars({ data, goal, color = "var(--accent)" }: { data: { date: string; value: number }[]; goal?: number; color?: string }) {
  const id = useId().replace(/:/g, "");
  const W = 560;
  const H = 170;
  const pad = { l: 26, r: 8, t: 10, b: 24 };
  const max = Math.max(goal ?? 0, ...data.map((d) => d.value), 1);
  const top = Math.ceil(max * 1.15);
  const bw = (W - pad.l - pad.r) / data.length;
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / top);
  const ticks = [0, Math.round(top / 2), top];
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Problems solved per day">
      {/* Bars are stacks of pixel blocks: a mask of 6px rows with 2px gaps. */}
      <defs>
        <pattern id={`${id}-p`} width="8" height="8" patternUnits="userSpaceOnUse" y={H - pad.b}>
          <rect width="8" height="6" fill="white" />
        </pattern>
        <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}>
          <rect width={W} height={H} fill={`url(#${id}-p)`} />
        </mask>
      </defs>
      {ticks.map((v) => (
        <g key={v}>
          <line className="grid-line" x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} />
          <text x={pad.l - 6} y={y(v)} textAnchor="end" dominantBaseline="central">{v}</text>
        </g>
      ))}
      {data.map((d, i) => {
        const x = pad.l + i * bw + bw * 0.18;
        const met = goal !== undefined && d.value >= goal;
        return (
          <g key={d.date}>
            <rect className="bar-rect" x={x} y={y(d.value)} width={bw * 0.64} height={Math.max(0, H - pad.b - y(d.value))} fill={met ? "var(--good)" : color} opacity={d.value ? 1 : 0} mask={`url(#${id})`} style={{ animationDelay: `${i * 18}ms` }}>
              <title>{`${fmt(d.date)}: ${d.value}`}</title>
            </rect>
            {(i % Math.ceil(data.length / 7) === 0 || i === data.length - 1) && (
              <text x={x + bw * 0.32} y={H - 8} textAnchor="middle">{fmt(d.date, { day: "numeric", month: "numeric" })}</text>
            )}
          </g>
        );
      })}
      {goal !== undefined && <line className="goal-line" x1={pad.l} x2={W - pad.r} y1={y(goal)} y2={y(goal)} />}
    </svg>
  );
}

export function LineChart({ points, label }: { points: { x: string; y: number }[]; label: string }) {
  const W = 560;
  const H = 180;
  const pad = { l: 40, r: 12, t: 12, b: 24 };
  if (points.length < 2) return null;
  const ys = points.map((p) => p.y);
  let lo = Math.min(...ys);
  let hi = Math.max(...ys);
  if (hi - lo < 50) { lo -= 25; hi += 25; }
  const sx = (i: number) => pad.l + (i / (points.length - 1)) * (W - pad.l - pad.r);
  const sy = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - (v - lo) / (hi - lo));
  // A staircase line reads as pixel art: across, then up or down.
  const path = points.map((p, i) => (i ? `H${sx(i)} V${sy(p.y)}` : `M${sx(i)},${sy(p.y)}`)).join(" ");
  const area = `${path} L${sx(points.length - 1)},${H - pad.b} L${sx(0)},${H - pad.b} Z`;
  const ticks = [lo, (lo + hi) / 2, hi].map(Math.round);
  const last = points[points.length - 1];
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={label}>
      {ticks.map((v) => (
        <g key={v}>
          <line className="grid-line" x1={pad.l} x2={W - pad.r} y1={sy(v)} y2={sy(v)} />
          <text x={pad.l - 6} y={sy(v)} textAnchor="end" dominantBaseline="central">{v}</text>
        </g>
      ))}
      <path d={area} fill="var(--accent)" opacity="0.14" />
      <path d={path} fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinejoin="miter" />
      {points.map((p, i) => {
        const s = i === points.length - 1 ? 10 : 6;
        return (
          <rect key={i} className="dot" x={sx(i) - s / 2} y={sy(p.y) - s / 2} width={s} height={s} fill="var(--accent)" stroke="var(--edge)" strokeWidth="2" style={{ animationDelay: `${i * 30}ms` }}>
            <title>{`${fmt(p.x)}: ${p.y}`}</title>
          </rect>
        );
      })}
      <text x={sx(0)} y={H - 6}>{fmt(points[0].x)}</text>
      <text x={sx(points.length - 1)} y={H - 6} textAnchor="end">{fmt(last.x)}</text>
    </svg>
  );
}

/* ---------- routing: see src/router.ts ---------- */
export { useRoute } from "../router";

/** Re-renders the caller every `ms` while `active`, returning the current time. */
export function useNow(active: boolean, ms = 1000) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(id);
  }, [active, ms]);
  return now;
}

/* ---------- document title ---------- */
let baseTitle = "Cupcake Coffee Icecream";
let titlePrefix = "";
const applyTitle = () => (document.title = titlePrefix ? `${titlePrefix} · ${baseTitle}` : baseTitle);
export const setBaseTitle = (t: string) => {
  baseTitle = t;
  applyTitle();
};
/** Shown before the page title, e.g. the running timer. */
export const setTitlePrefix = (p: string) => {
  titlePrefix = p;
  applyTitle();
};

/** Keeps a failure in one part of a page from taking the whole app down with it. */
export class ErrorBoundary extends Component<{ children: ReactNode; label: string }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="panel" role="alert">
        <h2>{this.props.label} ran into a problem</h2>
        <p className="muted" style={{ margin: 0 }}>Your work is saved on this device. Reloading usually fixes this.</p>
        <div><button type="button" className="btn sm" onClick={() => window.location.reload()}>Reload</button></div>
      </div>
    );
  }
}

/* ---------- toast ---------- */
const ToastCtx = createContext<(msg: string) => void>(() => {});
export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null);
  const timer = useRef<number>();
  const show = useCallback((m: string) => {
    setMsg(m);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMsg(null), 2400);
  }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {msg && <div className="toast" role="status">{msg}</div>}
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);
