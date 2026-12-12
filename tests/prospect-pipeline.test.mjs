import test from "node:test";
import assert from "node:assert/strict";
import { normalizeProspectDomain, PROSPECT_STAGES } from "../src/lib/prospect-domain.ts";

test("normalizes website domains and removes www", () => {
  assert.equal(normalizeProspectDomain("https://www.example.co.za/about"), "example.co.za");
  assert.equal(normalizeProspectDomain("example.co.za"), "example.co.za");
  assert.equal(normalizeProspectDomain("http://Shop.Example.com:8080/path"), "shop.example.com");
});

test("rejects malformed and unsupported prospect website URLs", () => {
  assert.equal(normalizeProspectDomain(null), null);
  assert.equal(normalizeProspectDomain(""), null);
  assert.equal(normalizeProspectDomain("not a url"), null);
  assert.equal(normalizeProspectDomain("javascript:alert(1)"), null);
});

test("exposes the complete prospect pipeline stage vocabulary", () => {
  assert.deepEqual(PROSPECT_STAGES, [
    "new_lead","researching","audit_completed","report_sent","contacted",
    "meeting_scheduled","proposal_sent","negotiation","converted","not_interested","lost",
  ]);
});
