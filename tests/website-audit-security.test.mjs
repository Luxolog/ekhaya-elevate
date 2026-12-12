import test from "node:test";
import assert from "node:assert/strict";
import { countImagesMissingAlt, isBlockedAddress, sameOriginPageCandidates } from "../src/lib/website-audit.ts";

test("blocks IPv4 loopback, private, link-local and special-purpose ranges", () => {
  const blocked = [
    "0.0.0.0", "10.0.0.1", "100.64.0.1", "100.127.255.254",
    "127.0.0.1", "169.254.169.254", "172.16.0.1", "172.31.255.254",
    "192.0.0.8", "192.0.2.1", "192.168.1.1", "198.18.0.1",
    "198.51.100.1", "203.0.113.1", "224.0.0.1", "255.255.255.255",
  ];
  for (const address of blocked) assert.equal(isBlockedAddress(address), true, address);
});

test("allows ordinary public IPv4 addresses", () => {
  for (const address of ["1.1.1.1", "8.8.8.8", "41.0.0.1"]) {
    assert.equal(isBlockedAddress(address), false, address);
  }
});

test("blocks IPv6 local, transition and documentation ranges", () => {
  const blocked = [
    "::", "::1", "fc00::1", "fd12:3456:789a::1", "fe80::1",
    "2001:db8::1", "2002::1", "3fff::1", "3fff:0fff::1",
    "::ffff:127.0.0.1", "::ffff:192.168.1.1",
  ];
  for (const address of blocked) assert.equal(isBlockedAddress(address), true, address);
});

test("allows ordinary global IPv6 unicast addresses", () => {
  for (const address of ["2606:4700:4700::1111", "2001:4860:4860::8888"]) {
    assert.equal(isBlockedAddress(address), false, address);
  }
});

test("limits page candidates to unique same-origin URLs and strips fragments", () => {
  const html = [
    '<a href="/about#team">About</a>',
    '<a href="https://example.com/services">Services</a>',
    '<a href="https://other.example/contact">External</a>',
    '<a href="/about#pricing">About duplicate</a>',
    '<a href="/contact">Contact</a>',
    '<a href="/products">Products</a>',
    '<a href="/blog">Blog</a>',
  ].join("");
  assert.deepEqual(
    sameOriginPageCandidates(html, "https://example.com/", 4),
    [
      "https://example.com/about",
      "https://example.com/services",
      "https://example.com/contact",
      "https://example.com/products",
    ],
  );
});

test("ignores malformed links and rejects non-web protocols", () => {
  const html = '<a href="javascript:alert(1)">bad</a><a href="mailto:test@example.com">mail</a><a href="http://[">malformed</a><a href="/valid">valid</a>';
  assert.deepEqual(sameOriginPageCandidates(html, "https://example.com"), ["https://example.com/valid"]);
});

test("treats an empty alt attribute as intentional decorative text", () => {
  const html = '<img src="decorative.svg" alt=""><img src="meaningful.png" alt="A product"><img src="missing.png">';
  assert.equal(countImagesMissingAlt(html), 1);
});
