import { useEffect, useRef, useState } from "react";
import { useToast } from "./ui";
import { DEV_EMAIL, saveDraft, sendToDeveloper, takeDraft } from "../contact";
import { checkMessage, LIMITS, TOPICS, type Field, type Topic } from "../contactCheck";
import { navigate } from "../router";

/** The one-line "send a hello" box in the footers. It carries what you typed into the full contact form. */
export function HelloPill({ label = "Send a hello to the developer" }: { label?: string }) {
  const [msg, setMsg] = useState("");
  return (
    <form
      className="hello-pill"
      onSubmit={(e) => {
        e.preventDefault();
        saveDraft(msg);
        setMsg("");
        navigate("developer");
        // The form needs a moment to appear on the new page.
        window.setTimeout(() => document.getElementById("contact")?.scrollIntoView({ behavior: "smooth", block: "center" }), 300);
      }}
    >
      <input type="text" value={msg} onChange={(e) => setMsg(e.target.value)} placeholder={label} aria-label={label} maxLength={500} />
      <button type="submit" aria-label="Continue to the contact form" title="Continue to the contact form"><WaveIcon /></button>
    </form>
  );
}

const Req = () => <span className="req" aria-hidden="true"> *</span>;

/** The contact form on Meet the developer and in Settings. Every field is required; it sends straight to the developer. */
export function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState<Topic | "">("");
  const [msg, setMsg] = useState("");
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [problem, setProblem] = useState<{ field?: Field; error: string } | null>(null);
  const toast = useToast();
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const topicRef = useRef<HTMLSelectElement>(null);
  const msgRef = useRef<HTMLTextAreaElement>(null);
  const refs: Record<Field, React.RefObject<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>> = { name: nameRef, email: emailRef, topic: topicRef, message: msgRef };

  // A message started in the footer box.
  useEffect(() => {
    const draft = takeDraft();
    if (draft) {
      setMsg(draft);
      window.setTimeout(() => nameRef.current?.focus({ preventScroll: true }), 350);
    }
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(DEV_EMAIL);
      toast("Email address copied");
    } catch {
      toast(DEV_EMAIL);
    }
  };

  const invalid = (f: Field) => (problem?.field === f ? { "aria-invalid": true as const, "aria-describedby": "contact-problem" } : {});
  const changed = () => {
    setSentTo(null);
    if (problem) setProblem(null);
  };

  return (
    <form
      id="contact"
      className="contact-form"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        const input = { name, email, topic, message: msg, website };
        // The same checks the server makes, so mistakes show before anything is sent.
        const checked = checkMessage(input);
        if (!checked.ok) {
          setProblem({ field: checked.field, error: checked.error });
          if (checked.field) refs[checked.field].current?.focus();
          return;
        }
        setBusy(true);
        setProblem(null);
        try {
          await sendToDeveloper(input);
          setSentTo(email.trim());
          setMsg("");
          setTopic("");
          toast("Sent. Thank you!");
        } catch (err) {
          setProblem({ error: (err as Error).message });
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="form-grid">
        <div className="field">
          <label htmlFor="c-name">Your name<Req /></label>
          <input ref={nameRef} id="c-name" type="text" required value={name} onChange={(e) => { setName(e.target.value); changed(); }} placeholder="So I know who said hi" maxLength={LIMITS.name} autoComplete="name" {...invalid("name")} />
        </div>
        <div className="field">
          <label htmlFor="c-email">Your email<Req /></label>
          <input ref={emailRef} id="c-email" type="email" required value={email} onChange={(e) => { setEmail(e.target.value); changed(); }} placeholder="So I can reply" maxLength={LIMITS.email} autoComplete="email" {...invalid("email")} />
        </div>
        <div className="field">
          <label htmlFor="c-topic">About<Req /></label>
          <select ref={topicRef} id="c-topic" required value={topic} onChange={(e) => { setTopic(e.target.value as Topic); changed(); }} {...invalid("topic")}>
            <option value="" disabled>Choose a topic</option>
            {TOPICS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>
      {/* Hidden from people; bots fill it in. */}
      <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" className="hp-field" />
      <div className="field">
        <label htmlFor="c-msg">Message<Req /></label>
        <textarea ref={msgRef} id="c-msg" rows={4} required value={msg} onChange={(e) => { setMsg(e.target.value); changed(); }} placeholder="Send a hello, share what's working, or tell me what to add next." maxLength={LIMITS.message} {...invalid("message")} />
      </div>
      {problem && <div id="contact-problem" className="sync-error" role="alert">{problem.error}</div>}
      {sentTo && <div className="small" role="status" style={{ color: "var(--good)" }}>Your message is on its way. I'll reply to {sentTo}.</div>}
      <div className="row">
        <button type="submit" className="btn primary" disabled={busy}><WaveIcon /> {busy ? "Sending…" : "Send"}</button>
        <button type="button" className="btn" onClick={copy}>Copy email address</button>
      </div>
      <p className="muted small" style={{ margin: 0 }}>
        <span className="req">*</span> Required. Your message goes straight to {DEV_EMAIL}. Only what you type here is sent: never your progress or notes.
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
