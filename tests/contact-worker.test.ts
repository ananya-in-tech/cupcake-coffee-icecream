import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { checkMessage } from "../src/contactCheck";

const full = { name: "Asha", email: "asha@example.com", topic: "Bug report", message: "The timer froze." };

describe("contact form messages", () => {
  it("builds the email from the form, replying to the sender", () => {
    const r = checkMessage(full);
    assert.ok(r.ok && !r.bot);
    if (!r.ok) return;
    assert.equal(r.message.subject, "Bug report: Cupcake Coffee Icecream");
    assert.equal(r.message.replyTo, "asha@example.com");
    assert.match(r.message.text, /The timer froze\.[\s\S]*From: Asha[\s\S]*Email: asha@example\.com[\s\S]*About: Bug report/);
  });
  it("requires every field, and says which one is missing", () => {
    for (const field of ["name", "email", "topic", "message"] as const) {
      const r = checkMessage({ ...full, [field]: "  " });
      assert.equal(r.ok, false, field);
      if (!r.ok) assert.equal(r.field, field);
    }
  });
  it("rejects a topic that isn't one of the choices", () => {
    const r = checkMessage({ ...full, topic: "Spam" });
    assert.ok(!r.ok && r.field === "topic");
  });
  it("needs a sensible email and a message of reasonable length", () => {
    assert.equal(checkMessage({ ...full, email: "not an email" }).ok, false);
    assert.equal(checkMessage({ ...full, message: "x".repeat(4001) }).ok, false);
    assert.equal(checkMessage(null).ok, false);
  });
  it("keeps line breaks out of the name and reply address, which go into headers", () => {
    assert.equal(checkMessage({ ...full, email: "a@b.co\r\nBcc: x@y.z" }).ok, false);
    const r = checkMessage({ ...full, name: "A\r\nBcc: x@y.z" });
    assert.ok(r.ok && !r.message.text.includes("\r\nBcc"));
  });
  it("spots bots by the hidden field", () => {
    const r = checkMessage({ ...full, website: "http://spam" });
    assert.ok(r.ok && r.bot);
  });
});
