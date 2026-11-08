// Sends messages from the app's contact form to the developer's inbox through Cloudflare Email Routing.
// Free: email to a verified Email Routing destination doesn't count toward any sending quota.
// The inbox addresses are a Worker secret (CONTACT_INBOX, comma-separated), never in the app or this repository.
import { checkMessage } from "../../src/contactCheck.ts";

const FROM = "cci@ananya-in-tech.me";
const RATE_WINDOW = 60; // seconds between messages from one address

function cors(request, env) {
  const origin = request.headers.get("origin") ?? "";
  const allowed = (env.ALLOWED_ORIGINS ?? "").split(",").map((s) => s.trim());
  return allowed.includes(origin) ? { "access-control-allow-origin": origin, vary: "origin" } : null;
}

const json = (status, body, headers) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

export default {
  async fetch(request, env) {
    const allow = cors(request, env);
    if (!allow) return json(403, { error: "Not allowed" }, {});
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...allow, "access-control-allow-methods": "POST", "access-control-allow-headers": "content-type" } });
    if (request.method !== "POST") return json(405, { error: "Method not allowed" }, allow);

    const body = await request.json().catch(() => null);
    const checked = checkMessage(body);
    if (!checked.ok) return json(400, { error: checked.error }, allow);
    // A hidden field people never see: anything in it means a bot filled the form.
    if (checked.bot) return json(200, { ok: true }, allow);

    // One message a minute from each address, remembered in this data centre's cache.
    const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
    const key = new Request(`https://rate.limit/contact/${encodeURIComponent(ip)}`);
    if (await caches.default.match(key)) return json(429, { error: "Please wait a minute before sending another message" }, allow);
    await caches.default.put(key, new Response("1", { headers: { "cache-control": `max-age=${RATE_WINDOW}` } }));

    const m = checked.message;
    if (!env.CONTACT_INBOX) return json(503, { error: "The contact form isn't set up yet. Email contact@ananya-in-tech.me" }, allow);
    try {
      await env.EMAIL.send({
        from: { email: FROM, name: "CCI" },
        // Every inbox in the secret, comma-separated. Each must be a verified Email Routing destination.
        to: env.CONTACT_INBOX.split(",").map((a) => a.trim()).filter(Boolean),
        // The visitor's address when they give one; otherwise the public address, never the private inbox.
        replyTo: m.replyTo || env.PUBLIC_REPLY_TO || undefined,
        subject: m.subject,
        text: m.text,
      });
    } catch (e) {
      // The reason appears in `wrangler tail`, never to the visitor.
      console.error("send failed", e?.code ?? "", e?.message ?? e);
      return json(502, { error: "The message couldn't be sent. Try again, or email contact@ananya-in-tech.me" }, allow);
    }
    return json(200, { ok: true }, allow);
  },
};
