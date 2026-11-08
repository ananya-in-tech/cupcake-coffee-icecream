import PixelScene from "../components/PixelScene";
import SiteNav from "../components/SiteNav";
import LandingFooter from "../components/LandingFooter";
import { ContactForm } from "../components/Hello";
import { useEntry } from "../components/useEntry";
import { PixelMark } from "../components/ui";
import { SHEETS, sheetById } from "../data";
import { DEV_EMAIL } from "../contact";

const REPO = "https://github.com/ananya-in-tech/cupcake-coffee-icecream";
const dsa = sheetById("dsa")!;
const problems = dsa.items.filter((i) => i.diff).length;
const topics = SHEETS.filter((s) => s.id !== "dsa").reduce((a, s) => a + s.items.length, 0);

const HELP = [
  { icon: "mail", title: "Email", body: "Questions, ideas or just a hello. Use the form above and I'll reply by email.", link: DEV_EMAIL, href: "#contact" },
  { icon: "code", title: "Source code", body: "Read how it's built, star it, or suggest a change on GitHub.", link: "ananya-in-tech on GitHub", href: REPO },
  { icon: "bug", title: "Report a bug", body: "Something broken or a topic missing? Open an issue with the template.", link: "Open an issue", href: `${REPO}/issues/new/choose` },
] as const;

/** Meet the developer: who built this, a contact form, and other ways to get in touch. Styled like the landing page. */
export default function Developer() {
  const { signInLabel, signInOrStart } = useEntry();
  return (
    <div className="lp dev">
      <SiteNav variant="landing" current="developer" action={<button type="button" className="lp-nav-btn" onClick={signInOrStart}>{signInLabel}</button>} />

      <section className="dev-hero">
        <PixelScene scene="temple" kind="band" />
        <div className="dev-hero-copy">
          <span className="lp-kicker">Meet the developer</span>
          <h1>Get in <em>touch</em></h1>
          <p>Hi, I'm Ananya. I built Cupcake Coffee Icecream while preparing for software engineering interviews, to keep DSA, CS subjects and system design in one place.</p>
        </div>
      </section>

      <div className="lp-body">
        <section className="dev-touch">
          <div className="dev-touch-copy">
            <h2 className="lp-h2">Start your prep<br /><em>with a hello</em></h2>
            <p className="muted">Tell me what's working, what's missing, or which topic you'd like next. Messages come straight to my inbox, and I read every one.</p>
            <div className="dev-proof">
              <span className="brand-mark" aria-hidden="true"><PixelMark /></span>
              <div>
                <b>Free and open source</b>
                <span className="muted small">{problems} DSA problems · {topics} CS and design topics</span>
              </div>
            </div>
          </div>
          <div className="dev-form">
            <ContactForm />
          </div>
        </section>

        <section className="lp-section dev-help">
          <h2 className="lp-h2">Need more <em>help?</em></h2>
          <p className="muted">Reach out any time. Pick whichever way suits you.</p>
          <div className="lp-grid">
            {HELP.map((h) => (
              <a
                key={h.title}
                className="dev-card"
                href={h.href}
                target={h.href.startsWith("http") ? "_blank" : undefined}
                rel="noreferrer"
                onClick={(e) => {
                  if (!h.href.startsWith("#")) return;
                  // Same page: go to the form instead of reloading the page.
                  e.preventDefault();
                  document.getElementById("contact")?.scrollIntoView({ behavior: "smooth", block: "center" });
                  window.setTimeout(() => document.getElementById("c-name")?.focus({ preventScroll: true }), 400);
                }}
              >
                <span className="dev-card-icon" aria-hidden="true">{ICONS[h.icon]}</span>
                <h3>{h.title}</h3>
                <p>{h.body}</p>
                <b>{h.link}</b>
              </a>
            ))}
          </div>
        </section>
      </div>

      <LandingFooter />
    </div>
  );
}

/* Pixel icons on a 9 × 9 grid. */
const iconProps = { width: 20, height: 20, viewBox: "0 0 9 9", fill: "currentColor", shapeRendering: "crispEdges" as const };
const ICONS = {
  mail: <svg {...iconProps}><path d="M0 1h9v1H0zM0 2h1v6H0zM8 2h1v6H8zM0 7h9v1H0zM1 2h1v1H1zM2 3h1v1H2zM3 4h3v1H3zM6 3h1v1H6zM7 2h1v1H7z" /></svg>,
  code: <svg {...iconProps}><path d="M2 2h1v1H2zM1 3h1v1H1zM0 4h1v1H0zM1 5h1v1H1zM2 6h1v1H2zM6 2h1v1H6zM7 3h1v1H7zM8 4h1v1H8zM7 5h1v1H7zM6 6h1v1H6zM5 1h1v2H5zM4 3h1v3H4zM3 6h1v2H3z" /></svg>,
  bug: <svg {...iconProps}><path d="M3 1h3v1H3zM2 2h5v1H2zM2 3h5v4H2zM3 7h3v1H3zM0 3h2v1H0zM7 3h2v1H7zM0 5h2v1H0zM7 5h2v1H7zM1 1h1v1H1zM7 1h1v1H7z" /><path d="M4 3h1v4H4z" fill="var(--accent)" /></svg>,
};
