import { useRef } from "react";
import PixelScene from "./PixelScene";
import { PixelMark } from "./ui";
import { HelloPill } from "./Hello";
import { useEntry } from "./useEntry";
import { currentRoute, navigate } from "../router";
import { url } from "../paths";

/** The footer of the public pages (landing and Meet the developer), over the winter village. */
export default function LandingFooter() {
  const { signInLabel, signInOrStart, restore } = useEntry();
  const fileRef = useRef<HTMLInputElement>(null);

  // The logo leads to the landing page; when you're already on it, it scrolls back to the top instead.
  const toTop = (e: React.MouseEvent) => {
    e.preventDefault();
    if (currentRoute() === "welcome") window.scrollTo({ top: 0, behavior: "smooth" });
    else navigate("welcome");
  };

  return (
    <section className="lp-winter">
      <PixelScene scene="village" kind="band" />
      <footer className="lp-foot">
        <div className="lp-ghost" aria-hidden="true">CUPCAKE</div>
        <div className="lp-foot-card">
          <div className="lp-foot-top">
            <div className="lp-foot-about">
              <a className="lp-foot-logo" href={url("welcome")} aria-label="Cupcake Coffee Icecream home" onClick={toTop}><span className="brand-mark" aria-hidden="true"><PixelMark /></span>CCI</a>
              <p>A daily tracker for software engineering interview prep. Skills, not platforms.</p>
              <HelloPill />
              <a href="https://github.com/ananya-in-tech/cupcake-coffee-icecream" target="_blank" rel="noreferrer" aria-label="Source code on GitHub"><GithubIcon /></a>
            </div>
            <nav className="lp-foot-cols" aria-label="Footer">
              <div>
                <h3>Tracks</h3>
                <a href={url("sheet/dsa")}>DSA</a>
                <a href={url("sheet/os")}>CS subjects</a>
                <a href={url("sheet/sd")}>System design</a>
              </div>
              <div>
                <h3>Tools</h3>
                <a href={url("focus")}>Focus timer</a>
                <a href={url("revise")}>Revision</a>
                <a href={url("contests")}>Contests</a>
                <a href={url("journal")}>Journal</a>
              </div>
              <div>
                <h3>Account</h3>
                <button type="button" onClick={signInOrStart}>{signInLabel}</button>
                <button type="button" onClick={() => fileRef.current?.click()}>Restore a backup</button>
                <a href={url("settings")}>Settings</a>
                <a href={url("developer")}>Meet the developer</a>
              </div>
            </nav>
          </div>
          <div className="lp-foot-bottom">
            <span>© {new Date().getFullYear()} Cupcake Coffee Icecream</span>
            <span>Your data stays in your browser</span>
          </div>
        </div>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) restore(f); e.target.value = ""; }} />
      </footer>
    </section>
  );
}

const GithubIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.47-1.11-1.47-.9-.62.07-.6.07-.6 1 .07 1.52 1.03 1.52 1.03.89 1.52 2.34 1.08 2.9.83.09-.64.35-1.08.63-1.33-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02a9.5 9.5 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.37.2 2.39.1 2.64.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.69-4.57 4.93.36.31.68.92.68 1.85v2.74c0 .27.18.58.69.48A10 10 0 0 0 12 2z" />
  </svg>
);
