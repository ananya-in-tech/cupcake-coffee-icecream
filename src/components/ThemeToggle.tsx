import { useEffect, useState } from "react";
import { useStore } from "../store/store";

const darkQuery = () => window.matchMedia("(prefers-color-scheme: dark)");

/** The theme actually showing: the saved choice, or the system's when that's "system". */
export function useEffectiveTheme(): "light" | "dark" {
  const { state } = useStore();
  const [systemDark, setSystemDark] = useState(() => darkQuery().matches);
  useEffect(() => {
    const q = darkQuery();
    const on = () => setSystemDark(q.matches);
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  const t = state.settings.theme;
  return t === "system" ? (systemDark ? "dark" : "light") : t;
}

/** Switches between light and dark. Settings still offers "System" to follow the device again. */
export default function ThemeToggle({ className = "icon-btn theme-toggle" }: { className?: string }) {
  const { dispatch } = useStore();
  const theme = useEffectiveTheme();
  const next = theme === "dark" ? "light" : "dark";
  return (
    <button type="button" className={className} onClick={() => dispatch({ type: "settings", patch: { theme: next } })} aria-label={`Switch to ${next} mode`} title={`Switch to ${next} mode`}>
      {theme === "dark" ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}

/* Pixel icons on a 9 × 9 grid, like the other header icons. */
const iconProps = { width: 18, height: 18, viewBox: "0 0 9 9", fill: "currentColor", shapeRendering: "crispEdges" as const, "aria-hidden": true };
const SunIcon = () => <svg {...iconProps}><path d="M4 0h1v1H4zM4 8h1v1H4zM0 4h1v1H0zM8 4h1v1H8zM1 1h1v1H1zM7 1h1v1H7zM1 7h1v1H1zM7 7h1v1H7zM3 2h3v1H3zM2 3h5v3H2zM3 6h3v1H3z" /></svg>;
const MoonIcon = () => <svg {...iconProps}><path d="M3 0h3v1H3zM2 1h2v1H2zM1 2h2v1H1zM1 3h2v3H1zM1 6h2v1H1zM2 7h2v1H2zM3 8h4v1H3zM4 7h4v1H4zM6 6h3v1H6z" /></svg>;
