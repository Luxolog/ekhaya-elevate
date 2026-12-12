import test from "node:test";
import assert from "node:assert/strict";
import {
  buildProspectReportSnapshot,
  isProspectConversionEligible,
  matchesProspectBusinessDomain,
} from "../src/lib/prospect-workflows.ts";

test("report snapshots deep-copy prospect, audit and service evidence", () => {
  const prospect = { id: "p1", name: "Original name", createdAt: new Date("2026-12-01T10:00:00.000Z") };
  const audit = { id: "a1", score: 72, result: { findings: [{ title: "Missing description" }] } };
  const performance = { id: "perf1", result: { mobile: { performanceScore: 64 }, desktop: { performanceScore: 91 } } };
  const services = [{ serviceName: "SEO", proposedPrice: "1500.00" }];
  const snapshot = buildProspectReportSnapshot({ prospect, audit, performance, services, capturedAt: new Date("2026-12-12T10:00:00.000Z") });
  prospect.name = "Changed later";
  audit.result.findings[0].title = "Changed later";
  performance.result.mobile.performanceScore = 1;
  services[0].proposedPrice = "9999.00";
  assert.equal(snapshot.prospect.name, "Original name");
  assert.equal(snapshot.audit.result.findings[0].title, "Missing description");
  assert.equal(snapshot.performance.result.mobile.performanceScore, 64);
  assert.equal(snapshot.performance.result.desktop.performanceScore, 91);
  assert.equal(snapshot.services[0].proposedPrice, "1500.00");
  assert.equal(snapshot.reportFormat, "ekhaya-elevate-prospect-report-v2");
  assert.equal(snapshot.capturedAt, "2026-12-12T10:00:00.000Z");
});

test("conversion is blocked for already converted, lost and not-interested prospects", () => {
  assert.equal(isProspectConversionEligible("proposal_sent", null), true);
  assert.equal(isProspectConversionEligible("converted", null), false);
  assert.equal(isProspectConversionEligible("proposal_sent", "business-1"), false);
  assert.equal(isProspectConversionEligible("lost", null), false);
  assert.equal(isProspectConversionEligible("not_interested", null), false);
});

test("business matching normalizes equivalent website domains", () => {
  assert.equal(matchesProspectBusinessDomain("https://www.example.co.za/about", "http://example.co.za"), true);
  assert.equal(matchesProspectBusinessDomain("https://one.example.co.za", "https://two.example.co.za"), false);
  assert.equal(matchesProspectBusinessDomain(null, "https://example.co.za"), false);
});
