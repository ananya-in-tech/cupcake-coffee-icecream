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

export type Field = "name" | "email" | "topic" | "message";

export type Checked =
  | { ok: false; error: string; field?: Field }
  | { ok: true; bot: boolean; message: { subject: string; text: string; replyTo: string } };

const EMAIL = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]+$/;
/** Line breaks in a header could add headers of their own. */
const oneLine = (s: string) => s.replace(/[\r\n\t]+/g, " ").trim();
export const isTopic = (s: string): s is Topic => (TOPICS as readonly string[]).includes(s);

/** Every field is required: name, email, what it's about, and the message. */
export function checkMessage(raw: unknown): Checked {
  if (!raw || typeof raw !== "object") return { ok: false, error: "That message couldn't be read" };
  const r = raw as ContactInput;
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const name = oneLine(str(r.name));
  const email = oneLine(str(r.email));
  const topic = str(r.topic);
  const message = str(r.message).trim();
  if (!name) return { ok: false, field: "name", error: "Enter your name" };
  if (name.length > LIMITS.name) return { ok: false, field: "name", error: "That name is too long" };
  if (!email) return { ok: false, field: "email", error: "Enter your email, so I can reply" };
  if (email.length > LIMITS.email || !EMAIL.test(email)) return { ok: false, field: "email", error: "That email address doesn't look right" };
  if (!isTopic(topic)) return { ok: false, field: "topic", error: "Choose what it's about" };
  if (!message) return { ok: false, field: "message", error: "Write a message" };
  if (message.length > LIMITS.message) return { ok: false, field: "message", error: `Keep it under ${LIMITS.message} characters` };
  const text = [message, "", "—", `From: ${name}`, `Email: ${email}`, `About: ${topic}`].join("\n");
  return { ok: true, bot: str(r.website).trim() !== "", message: { subject: SUBJECTS[topic], text, replyTo: email } };
}
