import type { ContactInput } from "./contactCheck";

/** Where hellos, feedback and bug reports go. It forwards to the developer through Cloudflare Email Routing. */
export const DEV_EMAIL = "contact@ananya-in-tech.me";

/** The contact Worker in worker/contact. Without it, messages open the visitor's own email app instead. */
export const CONTACT_URL = (import.meta.env?.VITE_CONTACT_URL as string | undefined) ?? "";

/**
 * A mailto: link with the message filled in, for when the contact Worker isn't set up or can't be reached:
 * the visitor's own email app sends it, and no progress data is ever attached.
 */
export function helloMailto(message: string, name = "", subject = "Hello from Cupcake Coffee Icecream") {
  const body = [message.trim() || "Hello! 👋", name.trim() && `\n— ${name.trim()}`].filter(Boolean).join("\n");
  return `mailto:${DEV_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/** Sends a message straight to the developer through the contact Worker. Throws with a message to show. */
export async function sendToDeveloper(input: ContactInput) {
  const res = await fetch(CONTACT_URL, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input) });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(json?.error ?? "The message couldn't be sent");
}
