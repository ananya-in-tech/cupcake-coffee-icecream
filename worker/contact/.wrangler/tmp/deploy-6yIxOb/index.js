var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// ../../src/contactCheck.ts
var TOPICS = ["Hello", "Feedback", "Bug report", "Topic suggestion"];
var SUBJECTS = {
  Hello: "Hello from Cupcake Coffee Icecream",
  Feedback: "Feedback on Cupcake Coffee Icecream",
  "Bug report": "Bug report: Cupcake Coffee Icecream",
  "Topic suggestion": "Topic suggestion for Cupcake Coffee Icecream"
};
var LIMITS = { name: 80, email: 254, message: 4e3 };
var EMAIL = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]+$/;
var oneLine = /* @__PURE__ */ __name((s) => s.replace(/[\r\n\t]+/g, " ").trim(), "oneLine");
function checkMessage(raw) {
  if (!raw || typeof raw !== "object") return { ok: false, error: "That message couldn't be read" };
  const r = raw;
  const str = /* @__PURE__ */ __name((v) => typeof v === "string" ? v : "", "str");
  const message = str(r.message).trim();
  const name = oneLine(str(r.name));
  const email = oneLine(str(r.email));
  const topic = TOPICS.includes(str(r.topic)) ? str(r.topic) : "Hello";
  if (!message) return { ok: false, error: "Write a message first" };
  if (message.length > LIMITS.message) return { ok: false, error: `Keep it under ${LIMITS.message} characters` };
  if (name.length > LIMITS.name) return { ok: false, error: "That name is too long" };
  if (email && (email.length > LIMITS.email || !EMAIL.test(email))) return { ok: false, error: "That email address doesn't look right" };
  const text = [message, "", "\u2014", `From: ${name || "(no name)"}`, `Reply to: ${email || "(no email given)"}`, `Topic: ${topic}`].join("\n");
  return { ok: true, bot: str(r.website).trim() !== "", message: { subject: SUBJECTS[topic], text, replyTo: email } };
}
__name(checkMessage, "checkMessage");

// index.js
var FROM = "cci@ananya-in-tech.me";
var RATE_WINDOW = 60;
function cors(request, env) {
  const origin = request.headers.get("origin") ?? "";
  const allowed = (env.ALLOWED_ORIGINS ?? "").split(",").map((s) => s.trim());
  return allowed.includes(origin) ? { "access-control-allow-origin": origin, vary: "origin" } : null;
}
__name(cors, "cors");
var json = /* @__PURE__ */ __name((status, body, headers) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } }), "json");
var index_default = {
  async fetch(request, env) {
    const allow = cors(request, env);
    if (!allow) return json(403, { error: "Not allowed" }, {});
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...allow, "access-control-allow-methods": "POST", "access-control-allow-headers": "content-type" } });
    if (request.method !== "POST") return json(405, { error: "Method not allowed" }, allow);
    const body = await request.json().catch(() => null);
    const checked = checkMessage(body);
    if (!checked.ok) return json(400, { error: checked.error }, allow);
    if (checked.bot) return json(200, { ok: true }, allow);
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
        replyTo: m.replyTo || env.PUBLIC_REPLY_TO || void 0,
        subject: m.subject,
        text: m.text
      });
    } catch (e) {
      console.error("send failed", e?.code ?? "", e?.message ?? e);
      return json(502, { error: "The message couldn't be sent. Try again, or email contact@ananya-in-tech.me" }, allow);
    }
    return json(200, { ok: true }, allow);
  }
};
export {
  index_default as default
};
//# sourceMappingURL=index.js.map
