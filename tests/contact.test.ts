import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { DEV_EMAIL, helloMailto } from "../src/contact";

const parse = (link: string) => {
  const u = new URL(link);
  return { to: u.pathname, subject: u.searchParams.get("subject"), body: u.searchParams.get("body") };
};

describe("send a hello", () => {
  it("addresses the developer", () => {
    assert.equal(DEV_EMAIL, "ananya.in.tech.19@gmail.com");
    assert.equal(parse(helloMailto("hi")).to, DEV_EMAIL);
  });
  it("sends a friendly default when the box is empty", () => {
    const m = parse(helloMailto("   "));
    assert.equal(m.subject, "Hello from Cupcake Coffee Icecream");
    assert.equal(m.body, "Hello! 👋");
  });
  it("keeps the message intact, including characters that need escaping", () => {
    const text = "Loved it & the timer! 50% done? #grind\nline two";
    assert.equal(parse(helloMailto(text)).body, text);
  });
  it("signs with the name and uses the chosen subject", () => {
    const m = parse(helloMailto("Found a bug", "Sam", "Bug report: Cupcake Coffee Icecream"));
    assert.equal(m.subject, "Bug report: Cupcake Coffee Icecream");
    assert.equal(m.body, "Found a bug\n\n— Sam");
  });
  it("can't be steered to another address or add headers", () => {
    const m = helloMailto("x&cc=evil@example.com&bcc=evil@example.com");
    const u = new URL(m);
    assert.equal(u.searchParams.get("cc"), null);
    assert.equal(u.searchParams.get("bcc"), null);
  });
});
