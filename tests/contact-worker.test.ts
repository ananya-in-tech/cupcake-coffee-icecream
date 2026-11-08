import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { checkMessage } from "../src/contactCheck";

describe("contact form messages", () => {
  it("builds the email from the form", () => {
    const r = checkMessage({ name: "Asha", email: "asha@example.com", topic: "Bug report", message: "The timer froze." });
    assert.ok(r.ok && !r.bot);
    if (!r.ok) return;
    assert.equal(r.message.subject, "Bug report: Cupcake Coffee Icecream");
    assert.equal(r.message.replyTo, "asha@example.com");
    assert.match(r.message.text, /The timer froze\.[\s\S]*From: Asha[\s\S]*Topic: Bug report/);
  });
  it("needs a message and a sensible email", () => {
    assert.equal(checkMessage({ message: "  " }).ok, false);
    assert.equal(checkMessage({ message: "hi", email: "not an email" }).ok, false);
    assert.equal(checkMessage({ message: "x".repeat(4001) }).ok, false);
    assert.equal(checkMessage(null).ok, false);
  });
  it("keeps line breaks out of the name and reply address, which go into headers", () => {
    const r = checkMessage({ message: "hi", name: "A\r\nBcc: x@y.z", email: "a@b.co\r\nBcc: x@y.z" });
    assert.equal(r.ok, false);
    const r2 = checkMessage({ message: "hi", name: "A\r\nBcc: x@y.z" });
    assert.ok(r2.ok && !r2.message.text.includes("\r\nBcc"));
  });
  it("falls back to Hello for an unknown topic, and spots bots", () => {
    const r = checkMessage({ message: "hi", topic: "Spam", website: "http://spam" });
    assert.ok(r.ok && r.bot && r.message.subject.startsWith("Hello"));
  });
});
