/** Checks a contact-form message. Shared by the app and the contact Worker, so both apply the same rules. */

export const TOPICS = ["Hello", "Feedback", "Bug report", "Topic suggestion"] as const;
export type Topic = (typeof TOPICS)[number];

export const SUBJECTS: Record<Topic, string> = {
  Hello: "Hello from Cupcake Coffee Icecream",
  Feedback: "Feedback on Cupcake Coffee Icecream",
  "Bug report": "Bug report: Cupcake Coffee Icecream",
  "Topic suggestion": "Topic suggestion for Cupcake Coffee Icecream",
};

export const LIMITS = { name: 80, email: 254, message: 4000 };

export interface ContactInput {
  name?: string;
  email?: string;
  topic?: string;
  message?: string;
  /** A hidden field; people leave it empty. */
  website?: string;
}

export type Checked =
  | { ok: false; error: string }
  | { ok: true; bot: boolean; message: { subject: string; text: string; replyTo: string } };

const EMAIL = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]+$/;
/** Line breaks in a header could add headers of their own. */
const oneLine = (s: string) => s.replace(/[\r\n\t]+/g, " ").trim();

export function checkMessage(raw: unknown): Checked {
  if (!raw || typeof raw !== "object") return { ok: false, error: "That message couldn't be read" };
  const r = raw as ContactInput;
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const message = str(r.message).trim();
  const name = oneLine(str(r.name));
  const email = oneLine(str(r.email));
  const topic = (TOPICS as readonly string[]).includes(str(r.topic)) ? (str(r.topic) as Topic) : "Hello";
  if (!message) return { ok: false, error: "Write a message first" };
  if (message.length > LIMITS.message) return { ok: false, error: `Keep it under ${LIMITS.message} characters` };
  if (name.length > LIMITS.name) return { ok: false, error: "That name is too long" };
  if (email && (email.length > LIMITS.email || !EMAIL.test(email))) return { ok: false, error: "That email address doesn't look right" };
  const text = [message, "", "—", `From: ${name || "(no name)"}`, `Reply to: ${email || "(no email given)"}`, `Topic: ${topic}`].join("\n");
  return { ok: true, bot: str(r.website).trim() !== "", message: { subject: SUBJECTS[topic], text, replyTo: email } };
}
