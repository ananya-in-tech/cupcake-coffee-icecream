/** Where hellos, feedback and bug reports go. */
export const DEV_EMAIL = "ananya.in.tech.19@gmail.com";

/**
 * A mailto: link with the message filled in. The site is static, so the visitor's own email app sends it:
 * nothing goes through a server, and no progress data is ever attached.
 */
export function helloMailto(message: string, name = "", subject = "Hello from Cupcake Coffee Icecream") {
  const body = [message.trim() || "Hello! 👋", name.trim() && `\n— ${name.trim()}`].filter(Boolean).join("\n");
  return `mailto:${DEV_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
