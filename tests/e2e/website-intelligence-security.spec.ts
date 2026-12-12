import { expect, test } from "@playwright/test";
import { normalizePublicWebsiteUrl } from "../../src/lib/website-intelligence/scanner";

test("normalises a public website hostname to HTTPS", () => {
  expect(normalizePublicWebsiteUrl("example.co.za").toString()).toBe("https://example.co.za/");
  expect(normalizePublicWebsiteUrl("https://example.co.za/about").pathname).toBe("/about");
});

test("rejects local, private and IP-literal targets before any network request", () => {
  for (const value of [
    "http://localhost",
    "http://127.0.0.1",
    "http://10.0.0.5",
    "http://169.254.169.254/latest/meta-data/",
    "http://192.168.1.1",
    "http://[::1]/",
    "http://printer.local",
    "http://service.internal",
  ]) {
    expect(() => normalizePublicWebsiteUrl(value), value).toThrow();
  }
});

test("rejects unsafe protocols, embedded credentials and non-standard ports", () => {
  expect(() => normalizePublicWebsiteUrl("file:///etc/passwd")).toThrow();
  expect(() => normalizePublicWebsiteUrl("ftp://example.co.za")).toThrow();
  expect(() => normalizePublicWebsiteUrl("https://user:password@example.co.za")).toThrow();
  expect(() => normalizePublicWebsiteUrl("https://example.co.za:8443")).toThrow();
});

test("removes URL fragments before storing a scan target", () => {
  expect(normalizePublicWebsiteUrl("https://example.co.za/services#pricing").hash).toBe("");
});
