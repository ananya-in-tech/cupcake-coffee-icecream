import type { ContactInput } from "./contactCheck";

/** The address to reach the developer. Messages from the contact form are sent from it through Cloudflare Email Routing. */
export const DEV_EMAIL = "cci@ananya-in-tech.me";

/** The contact Worker in worker/contact, which delivers form messages. VITE_CONTACT_URL can point at another copy. */
export const CONTACT_URL = (import.meta.env?.VITE_CONTACT_URL as string | undefined) || "https://cci-contact.ananya19.workers.dev";

/** A message typed into the footer's one-line box, carried into the full form. */
const DRAFT_KEY = "cci:contact-draft";
export const saveDraft = (message: string) => {
  try {
    sessionStorage.setItem(DRAFT_KEY, message);
  } catch {
    /* private mode: the form just starts empty */
  }
};
export const takeDraft = () => {
  try {
    const d = sessionStorage.getItem(DRAFT_KEY) ?? "";
    sessionStorage.removeItem(DRAFT_KEY);
    return d;
  } catch {
    return "";
  }
};

/** Sends a message straight to the developer through the contact Worker. Throws with a message to show. */
export async function sendToDeveloper(input: ContactInput) {
  let res: Response;
  try {
    res = await fetch(CONTACT_URL, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input) });
  } catch {
    throw new Error("Couldn't send right now. Check you're online and try again");
  }
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(json?.error ?? "The message couldn't be sent. Try again");
}
