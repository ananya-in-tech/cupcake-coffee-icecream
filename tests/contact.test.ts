import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { CONTACT_URL, DEV_EMAIL } from "../src/contact";

describe("reaching the developer", () => {
  it("shows the one contact address", () => assert.equal(DEV_EMAIL, "cci@ananya-in-tech.me"));
  it("always has somewhere to send, so the form never falls back to an email app", () => {
    assert.match(CONTACT_URL, /^https:\/\//);
  });
});
