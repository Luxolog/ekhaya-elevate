import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";

const MAX_BYTES = 1_000_000;
const TIMEOUT_MS = 8_000;
const MAX_REDIRECTS = 3;

type PublicAddress = { address: string; family: number };

function ipv4IsBlocked(value: string) {
  const [a, b, c] = value.split(".").map(Number);
  return a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 192 && b === 0 && c === 2) ||
    (a === 192 && b === 88 && c === 99) ||
    (a === 198 && (b === 18 || b === 19)) ||
    (a === 198 && b === 51 && c === 100) ||
    (a === 203 && b === 0 && c === 113);
}

function ipv6ToGroups(value: string): number[] {
  let input = value.toLowerCase().split("%")[0];
  if (input.includes(".")) {
    const lastColon = input.lastIndexOf(":");
    const ipv4 = input.slice(lastColon + 1);
    if (isIP(ipv4) !== 4) throw new Error("Invalid IPv6 address.");
    const octets = ipv4.split(".").map(Number);
    input = input.slice(0, lastColon + 1) +
      ((octets[0] << 8) | octets[1]).toString(16) + ":" +
      ((octets[2] << 8) | octets[3]).toString(16);
  }
  const halves = input.split("::");
  if (halves.length > 2) throw new Error("Invalid IPv6 address.");
  const left = halves[0] ? halves[0].split(":") : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - left.length - right.length;
  if ((halves.length === 1 && missing !== 0) || (halves.length === 2 && missing < 1)) {
    throw new Error("Invalid IPv6 address.");
  }
  const parts = [...left, ...Array(Math.max(0, missing)).fill("0"), ...right];
  if (parts.length !== 8 || parts.some((part) => !/^[0-9a-f]{1,4}$/.test(part))) {
    throw new Error("Invalid IPv6 address.");
  }
  return parts.map((part) => Number.parseInt(part, 16));
}

export function isBlockedAddress(address: string): boolean {
  const value = address.toLowerCase().split("%")[0];
  const family = isIP(value);
  if (family === 4) return ipv4IsBlocked(value);
  if (family !== 6) return true;

  const groups = ipv6ToGroups(value);
  const isIpv4Mapped = groups.slice(0, 5).every((part) => part === 0) && groups[5] === 0xffff;
  if (isIpv4Mapped) {
    const ipv4 = [
      groups[6] >> 8, groups[6] & 255, groups[7] >> 8, groups[7] & 255,
    ].join(".");
    return ipv4IsBlocked(ipv4);
  }

  // Only globally routable unicast space (2000::/3) is eligible.
  if (groups[0] < 0x2000 || groups[0] > 0x3fff) return true;
  // Exclude documentation, benchmarking, deprecated transition and special-purpose ranges.
  if (groups[0] === 0x2001 && groups[1] === 0x0db8) return true; // 2001:db8::/32
  if (groups[0] === 0x3fff && (groups[1] & 0xf000) === 0) return true; // 3fff::/20 documentation range
  if (groups[0] === 0x2001 && groups[1] === 0x0002 && groups[2] === 0) return true; // 2001:2::/48
  if (groups[0] === 0x2002) return true; // 2002::/16
  if (groups[0] === 0x2001 && groups[1] <= 0x01ff) return true; // 2001::/23
  return false;
}

async function resolvePublic(hostname: string): Promise<PublicAddress[]> {
  if (hostname === "localhost" || hostname.endsWith(".localhost") || hostname.endsWith(".local")) {
    throw new Error("Local and internal hostnames cannot be scanned.");
  }
  if (isIP(hostname)) {
    if (isBlockedAddress(hostname)) throw new Error("Private or reserved IP addresses cannot be scanned.");
    return [{ address: hostname, family: isIP(hostname) }];
  }
  const records = await lookup(hostname, { all: true, verbatim: true });
  if (!records.length || records.some((record) => isBlockedAddress(record.address))) {
    throw new Error("The website resolves to a private or reserved network address.");
  }
  return records;
}

async function requestPinned(url: URL): Promise<{ status: number; headers: Record<string, string | string[] | undefined>; body: string }> {
  const addresses = await resolvePublic(url.hostname);
  const chosen = addresses[0];
  return new Promise((resolve, reject) => {
    const transport = url.protocol === "https:" ? httpsRequest : httpRequest;
    const req = transport(url, {
      method: "GET",
      headers: { "user-agent": "EkhayaElevateAudit/1.0 (+https://ekhayatech.co.za/elevate)", accept: "text/html,application/xhtml+xml,application/xml,text/plain;q=0.8,*/*;q=0.1" },
      timeout: TIMEOUT_MS,
      maxHeaderSize: 16 * 1024,
      agent: false,
      lookup: (_hostname, options, callback) => {
        // Node's dns.lookup callback contract changes when the request asks
        // for all addresses: with all:true it must receive an address array.
        // Supplying a scalar in that mode makes Node treat the address as
        // undefined and fail with ERR_INVALID_IP_ADDRESS.
        if (options && typeof options === "object" && "all" in options && options.all) {
          callback(null, addresses);
        } else {
          callback(null, chosen.address, chosen.family);
        }
      },
    }, (res) => {
      const chunks: Buffer[] = [];
      let size = 0;
      res.on("data", (chunk: Buffer) => {
        size += chunk.length;
        if (size > MAX_BYTES) {
          req.destroy(new Error("Website response exceeded the 1 MB scan limit."));
          return;
        }
        chunks.push(chunk);
      });
      res.on("end", () => resolve({
        status: res.statusCode || 0,
        headers: res.headers,
        body: Buffer.concat(chunks).toString("utf8"),
      }));
    });
    req.on("timeout", () => req.destroy(new Error("Website scan timed out.")));
    req.on("error", reject);
    req.end();
  });
}

async function safeGet(input: string, requiredOrigin?: string) {
  let url = new URL(input);
  if (requiredOrigin && url.origin !== requiredOrigin) throw new Error("Cross-origin page navigation is not allowed.");
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password ||
      (url.port && !["80", "443"].includes(url.port)) ||
      (url.protocol === "http:" && url.port === "443") ||
      (url.protocol === "https:" && url.port === "80")) {
    throw new Error("Only public HTTP or HTTPS websites on standard ports are supported.");
  }
  for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects++) {
    const result = await requestPinned(url);
    if ([301,302,303,307,308].includes(result.status)) {
      const location = result.headers.location;
      if (typeof location !== "string") return { ...result, finalUrl: url.toString() };
      url = new URL(location, url);
      if (requiredOrigin && url.origin !== requiredOrigin) throw new Error("A page redirected outside the audited website origin.");
      if (!["http:", "https:"].includes(url.protocol) || url.username || url.password ||
          (url.port && !["80", "443"].includes(url.port)) ||
          (url.protocol === "http:" && url.port === "443") ||
          (url.protocol === "https:" && url.port === "80")) {
        throw new Error("The website redirected to an unsupported URL or non-standard port.");
      }
      continue;
    }
    return { ...result, finalUrl: url.toString() };
  }
  throw new Error("The website exceeded the redirect limit.");
}

function decode(value: string) {
  return value.replace(/&amp;/gi, "&").replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)));
}
function readAttribute(tag: string, attribute: string): string | null {
  const match = tag.match(new RegExp("\\b" + attribute + "\\s*=\\s*([\"'])(.*?)\\1", "i"));
  return match?.[2] ?? null;
}
export function countImagesMissingAlt(html: string): number {
  const tags = html.match(/<img\b[^>]*>/gi) || [];
  return tags.filter((tag) => readAttribute(tag, "alt") === null).length;
}
function meta(html: string, key: string, attribute: "name" | "property" = "name") {
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  for (const tag of tags) {
    if (readAttribute(tag, attribute)?.toLowerCase() === key.toLowerCase()) {
      const content = readAttribute(tag, "content");
      return content === null ? null : decode(content.trim());
    }
  }
  return null;
}
function countMatches(value: string, expression: RegExp) { return (value.match(expression) || []).length; }

export function sameOriginPageCandidates(html: string, baseUrl: string, limit = 4): string[] {
  const base = new URL(baseUrl);
  const links = (html.match(/<a\b[^>]*href=["'][^"']+["'][^>]*>/gi) || [])
    .map((tag) => tag.match(/href=["']([^"']+)["']/i)?.[1]).filter((v): v is string => !!v);
  const candidates = new Set<string>();
  for (const href of links) {
    try {
      const target = new URL(href, base);
      target.hash = "";
      if (target.origin === base.origin && ["http:", "https:"].includes(target.protocol)) {
        candidates.add(target.toString());
      }
    } catch { /* Ignore malformed links. */ }
    if (candidates.size >= limit) break;
  }
  return [...candidates];
}

export type WebsiteAuditResult = {
  requestedUrl: string; finalUrl: string; scannedAt: string; httpStatus: number;
  responseTimeMs: number; https: boolean; title: string | null; description: string | null;
  canonical: string | null; robotsMeta: string | null; viewport: boolean;
  h1Count: number; h2Count: number; imageCount: number; imagesMissingAlt: number;
  internalLinks: number; externalLinks: number; openGraphTitle: string | null;
  openGraphDescription: string | null; structuredDataBlocks: number;
  robotsTxt: "found" | "missing" | "unavailable"; sitemap: "found" | "missing" | "unavailable";
  securityHeaders: { strictTransportSecurity: boolean; contentSecurityPolicy: boolean; xContentTypeOptions: boolean; referrerPolicy: boolean };
  score: number; findings: { category: string; severity: "high" | "medium" | "low"; title: string; detail: string }[];
  pagesScanned: number;
  pages: { url: string; status: number; title: string | null; description: string | null; h1Count: number; h2Count: number; imageCount: number; imagesMissingAlt: number; internalLinks: number; externalLinks: number }[];
};

export async function auditPublicWebsite(input: string): Promise<WebsiteAuditResult> {
  const started = Date.now();
  const parsed = new URL(input.includes("://") ? input : "https://" + input);
  if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) {
    throw new Error("Enter a valid public website URL.");
  }
  const response = await safeGet(parsed.toString());
  const contentType = String(response.headers["content-type"] || "");
  if (!contentType.toLowerCase().includes("text/html") && !contentType.toLowerCase().includes("application/xhtml")) {
    throw new Error("The website did not return an HTML page that can be audited.");
  }
  const html = response.body;
  const titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decode(titleMatch[1].replace(/<[^>]+>/g, "").trim()) : null;
  const description = meta(html, "description");
  const canonicalTag = (html.match(/<link\b[^>]*>/gi) || []).find((tag) => (readAttribute(tag, "rel") || "").toLowerCase().split(/\s+/).includes("canonical"));
  const canonicalHref = canonicalTag ? readAttribute(canonicalTag, "href") : null;
  const canonical = canonicalHref ? new URL(canonicalHref, response.finalUrl).toString() : null;
  const robotsMeta = meta(html, "robots");
  const imageTags = html.match(/<img\b[^>]*>/gi) || [];
  const imagesMissingAlt = countImagesMissingAlt(html);
  const base = new URL(response.finalUrl);
  const links = (html.match(/<a\b[^>]*href=["'][^"']+["'][^>]*>/gi) || []).map((tag) => tag.match(/href=["']([^"']+)["']/i)?.[1]).filter((v): v is string => !!v);
  let internalLinks = 0, externalLinks = 0;
  for (const href of links) {
    try { if (new URL(href, base).hostname === base.hostname) internalLinks++; else externalLinks++; } catch { /* Ignore malformed links. */ }
  }

  // Crawl a small, bounded sample of same-origin HTML pages. Every request and
  // redirect is independently DNS-validated and pinned by safeGet/requestPinned.
  const pageEvidence: WebsiteAuditResult["pages"] = [{
    url: response.finalUrl, status: response.status, title, description,
    h1Count: countMatches(html, /<h1\b/gi), h2Count: countMatches(html, /<h2\b/gi),
    imageCount: imageTags.length, imagesMissingAlt, internalLinks, externalLinks,
  }];
  const candidates = sameOriginPageCandidates(html, response.finalUrl, 4);
  for (const target of candidates) {
    if (pageEvidence.length >= 5) break;
    try {
      const page = await safeGet(target, base.origin);
      const type = String(page.headers["content-type"] || "").toLowerCase();
      if (!type.includes("text/html") && !type.includes("application/xhtml")) continue;
      const pageTitleMatch = page.body.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
      const pageTitle = pageTitleMatch ? decode(pageTitleMatch[1].replace(/<[^>]+>/g, "").trim()) : null;
      const pageImages = page.body.match(/<img\b[^>]*>/gi) || [];
      const pageLinks = (page.body.match(/<a\b[^>]*href=["'][^"']+["'][^>]*>/gi) || [])
        .map((tag) => tag.match(/href=["']([^"']+)["']/i)?.[1]).filter((v): v is string => !!v);
      let pageInternal = 0, pageExternal = 0;
      for (const href of pageLinks) {
        try { if (new URL(href, page.finalUrl).origin === base.origin) pageInternal++; else pageExternal++; } catch { /* Ignore malformed links. */ }
      }
      pageEvidence.push({
        url: page.finalUrl, status: page.status, title: pageTitle,
        description: meta(page.body, "description"),
        h1Count: countMatches(page.body, /<h1\b/gi), h2Count: countMatches(page.body, /<h2\b/gi),
        imageCount: pageImages.length,
        imagesMissingAlt: countImagesMissingAlt(page.body),
        internalLinks: pageInternal, externalLinks: pageExternal,
      });
    } catch { /* A failed secondary page is recorded as unavailable by omission. */ }
  }
  const findings: WebsiteAuditResult["findings"] = [];
  const add = (category: string, severity: "high" | "medium" | "low", title: string, detail: string) => findings.push({ category, severity, title, detail });
  if (response.status >= 400) add("health", "high", "Homepage returned an error", "The homepage returned HTTP " + response.status + ".");
  if (!base.protocol.startsWith("https")) add("security", "high", "HTTPS is not enabled", "The final homepage URL is not served over HTTPS.");
  if (!title) add("seo", "high", "Missing page title", "Add a unique, descriptive title element.");
  else if (title.length < 20 || title.length > 65) add("seo", "low", "Review page title length", "The title contains " + title.length + " characters; review it for clarity and search result display.");
  if (!description) add("seo", "high", "Missing meta description", "Add a concise page-specific meta description.");
  else if (description.length < 70 || description.length > 170) add("seo", "low", "Review meta description length", "The description contains " + description.length + " characters.");
  if (countMatches(html, /<h1\b/gi) !== 1) add("content", "medium", "Homepage should have one clear H1", "Detected " + countMatches(html, /<h1\b/gi) + " H1 headings.");
  if (meta(html, "viewport") === null) add("accessibility", "medium", "Missing mobile viewport", "Add a responsive viewport meta tag.");
  if (imagesMissingAlt) add("accessibility", "medium", "Images missing alternative text", imagesMissingAlt + " of " + imageTags.length + " images have no explicit alt attribute.");
  if (links.length === 0) add("content", "low", "No crawlable links detected", "No standard anchor links were found in the homepage HTML.");
  if (!meta(html, "og:title", "property")) add("social", "low", "Open Graph title missing", "Add og:title for richer social sharing previews.");
  if (!meta(html, "og:description", "property")) add("social", "low", "Open Graph description missing", "Add og:description for richer social sharing previews.");
  if (!/<script\b[^>]*type=["']application\/ld\+json["']/i.test(html)) add("structured-data", "low", "No JSON-LD structured data detected", "Consider relevant Organization, LocalBusiness or Product structured data.");

  let robotsTxt: WebsiteAuditResult["robotsTxt"] = "unavailable";
  let sitemap: WebsiteAuditResult["sitemap"] = "unavailable";
  try { const r = await safeGet(new URL("/robots.txt", base).toString()); robotsTxt = r.status === 200 ? "found" : r.status === 404 ? "missing" : "unavailable"; } catch { robotsTxt = "unavailable"; }
  try {
    const r = await safeGet(new URL("/sitemap.xml", base).toString());
    sitemap = r.status === 200 && /<urlset|<sitemapindex/i.test(r.body) ? "found" : r.status === 404 ? "missing" : "unavailable";
  } catch { sitemap = "unavailable"; }
  if (robotsTxt === "missing") add("indexability", "low", "robots.txt not found", "A robots.txt file was not found at the standard location.");
  if (sitemap === "missing") add("indexability", "medium", "XML sitemap not found", "Publish an XML sitemap and reference it from robots.txt.");
  const securityHeaders = {
    strictTransportSecurity: !!response.headers["strict-transport-security"],
    contentSecurityPolicy: !!response.headers["content-security-policy"],
    xContentTypeOptions: !!response.headers["x-content-type-options"],
    referrerPolicy: !!response.headers["referrer-policy"],
  };
  if (!securityHeaders.strictTransportSecurity && base.protocol === "https:") add("security", "low", "HSTS header not detected", "Consider enabling Strict-Transport-Security after confirming HTTPS is universal.");
  const deductions = findings.reduce((sum, item) => sum + (item.severity === "high" ? 12 : item.severity === "medium" ? 6 : 2), 0);
  return {
    requestedUrl: parsed.toString(), finalUrl: response.finalUrl, scannedAt: new Date().toISOString(),
    httpStatus: response.status, responseTimeMs: Date.now() - started, https: base.protocol === "https:",
    title, description, canonical, robotsMeta, viewport: /<meta\b[^>]*name=["']viewport["']/i.test(html),
    h1Count: countMatches(html, /<h1\b/gi), h2Count: countMatches(html, /<h2\b/gi),
    imageCount: imageTags.length, imagesMissingAlt, internalLinks, externalLinks,
    openGraphTitle: meta(html, "og:title", "property"), openGraphDescription: meta(html, "og:description", "property"),
    structuredDataBlocks: countMatches(html, /<script\b[^>]*type=["']application\/ld\+json["']/gi),
    robotsTxt, sitemap, securityHeaders, score: Math.max(0, 100 - deductions), findings,
    pagesScanned: pageEvidence.length, pages: pageEvidence,
  };
}
