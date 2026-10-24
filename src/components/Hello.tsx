import { useState } from "react";
import { useToast } from "./ui";
import { DEV_EMAIL, helloMailto } from "../contact";

/** The one-line "send a hello" box used in the footers. */
export function HelloPill({ label = "Send a hello to the developer" }: { label?: string }) {
  const [msg, setMsg] = useState("");
  const toast = useToast();
  return (
    <form
      className="hello-pill"
      onSubmit={(e) => {
        e.preventDefault();
        window.location.href = helloMailto(msg);
        toast("Opening your email app…");
        setMsg("");
      }}
    >
      <input type="text" value={msg} onChange={(e) => setMsg(e.target.value)} placeholder={label} aria-label={label} maxLength={500} />
      <button type="submit" aria-label="Send hello" title="Send hello"><WaveIcon /></button>
    </form>
  );
}

/** The fuller contact form on the Settings page. */
export function ContactForm() {
  const [name, setName] = useState("");
  const [topic, setTopic] = useState("Hello");
  const [msg, setMsg] = useState("");
  const toast = useToast();
  const subjects: Record<string, string> = {
    Hello: "Hello from Cupcake Coffee Icecream",
    Feedback: "Feedback on Cupcake Coffee Icecream",
    "Bug report": "Bug report: Cupcake Coffee Icecream",
    "Topic suggestion": "Topic suggestion for Cupcake Coffee Icecream",
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(DEV_EMAIL);
      toast("Email address copied");
    } catch {
      toast(DEV_EMAIL);
    }
  };

  return (
    <form
      className="contact-form"
      onSubmit={(e) => {
        e.preventDefault();
        window.location.href = helloMailto(msg, name, subjects[topic]);
        toast("Opening your email app…");
      }}
    >
      <div className="form-grid">
        <div className="field"><label htmlFor="c-name">Your name (optional)</label><input id="c-name" type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="So I know who said hi" maxLength={80} /></div>
        <div className="field">
          <label htmlFor="c-topic">About</label>
          <select id="c-topic" value={topic} onChange={(e) => setTopic(e.target.value)}>
            {Object.keys(subjects).map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
      </div>
      <div className="field">
        <label htmlFor="c-msg">Message</label>
        <textarea id="c-msg" rows={4} value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Send a hello, share what's working, or tell me what to add next." maxLength={4000} />
      </div>
      <div className="row">
        <button type="submit" className="btn primary"><WaveIcon /> Send to the developer</button>
        <button type="button" className="btn" onClick={copy}>Copy email address</button>
      </div>
      <p className="muted small" style={{ margin: 0 }}>
        This opens your own email app with the message ready to send to <a href={`mailto:${DEV_EMAIL}`}>{DEV_EMAIL}</a>. Nothing is sent until you press send there, and your progress data is never attached.
      </p>
    </form>
  );
}

/* A pixel waving hand on a 9 × 9 grid. */
const WaveIcon = () => (
  <svg width="16" height="16" viewBox="0 0 9 9" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true">
    <path d="M2 1h1v4H2zM3 0h1v4H3zM4 1h1v3H4zM5 2h1v3H5zM1 3h1v3H1zM2 5h5v1H2zM6 3h1v3H6zM2 6h4v1H2zM3 7h3v1H3zM7 0h1v1H7zM8 2h1v1H8z" />
  </svg>
);
