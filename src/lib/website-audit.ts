import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";

const MAX_BYTES = 1_000_000;
const TIMEOUT_MS = 8_000;
const MAX_REDIRECTS = 3;

type PublicAddress = { address: string; family: number };

function isBlockedAddress(address: string) {
  const value = address.toLowerCase().split("%")[0];
  if (isIP(value) === 4) {
    const [a,b] = value.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) ||
      (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19));
  }
  if (isIP(value) === 6) {
    return value === "::" || value === "::1" || value.startsWith("fc") ||
      value.startsWith("fd") || value.startsWith("fe8") || value.startsWith("fe9") ||
      value.startsWith("fea") || value.startsWith("feb") || value.startsWith("ff") ||
      value.startsWith("2001:db8") || value.startsWith("::ffff:127.") ||
      value.startsWith("::ffff:10.") || value.startsWith("::ffff:192.168.");
  }
  return true;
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
      lookup: (_hostname, _options, callback) => callback(null, chosen.address, chosen.family),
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

async function safeGet(input: string) {
  let url = new URL(input);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("Only public HTTP or HTTPS website URLs are supported.");
  }
  for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects++) {
    const result = await requestPinned(url);
    if ([301,302,303,307,308].includes(result.status)) {
      const location = result.headers.location;
      if (typeof location !== "string") return { ...result, finalUrl: url.toString() };
      url = new URL(location, url);
      if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
        throw new Error("The website redirected to an unsupported URL.");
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
function meta(html: string, key: string, attribute: "name" | "property" = "name") {
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  for (const tag of tags) {
    const attr = tag.match(new RegExp(attribute + "=[\\\"']([^\\\"']+)[\\\"']", "i"));
    if (attr?.[1]?.toLowerCase() === key.toLowerCase()) {
      const content = tag.match(/content=["']([^"']*)["']/i);
      return content ? decode(content[1].trim()) : null;
    }
  }
  return null;
}
function countMatches(value: string, expression: RegExp) { return (value.match(expression) || []).length; }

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
  const canonicalMatch = html.match(/<link\b[^>]*rel=["'][^"']*canonical[^"']*["'][^>]*href=["']([^"']+)["'][^>]*>/i);
  const canonical = canonicalMatch ? new URL(canonicalMatch[1], response.finalUrl).toString() : null;
  const robotsMeta = meta(html, "robots");
  const imageTags = html.match(/<img\b[^>]*>/gi) || [];
  const imagesMissingAlt = imageTags.filter((tag) => !/\balt\s*=\s*["'][^"']*["']/i.test(tag)).length;
  const base = new URL(response.finalUrl);
  const links = (html.match(/<a\b[^>]*href=["'][^"']+["'][^>]*>/gi) || []).map((tag) => tag.match(/href=["']([^"']+)["']/i)?.[1]).filter((v): v is string => !!v);
  let internalLinks = 0, externalLinks = 0;
  for (const href of links) {
    try { if (new URL(href, base).hostname === base.hostname) internalLinks++; else externalLinks++; } catch { /* Ignore malformed links. */ }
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
  if (!/<meta\b[^>]*name=["']viewport["']/i.test(html)) add("accessibility", "medium", "Missing mobile viewport", "Add a responsive viewport meta tag.");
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
  };
}
