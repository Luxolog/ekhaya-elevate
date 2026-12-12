import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import type { IncomingHttpHeaders } from "node:http";

const MAX_BYTES = 1_000_000;
const REQUEST_TIMEOUT_MS = 8_000;
const MAX_PAGES = 5;
const MAX_REDIRECTS = 3;
const USER_AGENT = "EkhayaElevateWebsiteAudit/1.0 (+https://ekhayatech.co.za)";

type Address = { address: string; family: number };
type FetchResult = { url: string; status: number; headers: IncomingHttpHeaders; body: string };
export type WebsiteIssue = { severity: "critical" | "important" | "minor"; category: string; title: string; detail: string; evidence: string };
export type WebsiteScanResult = {
  requestedUrl: string; finalUrl: string; scannedAt: string; score: number; pagesScanned: number;
  issues: WebsiteIssue[];
  pages: Array<{ url: string; status: number; title: string | null; metaDescription: string | null; h1Count: number; h2Count: number; imageCount: number; imagesMissingAlt: number; canonical: string | null; robots: string | null; hasStructuredData: boolean; internalLinks: string[]; textLength: number }>;
  signals: Record<string, unknown>;
  robotsTxt: { available: boolean; status: number | null; sitemapUrls: string[]; disallowAll: boolean };
  sitemap: { available: boolean; status: number | null; urlsFound: number };
};

function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if ( family === 4) {
    const octets = address.split(".").map(Number);
    if (octets.length !== 4 || octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
    const [a, b, c] = octets;
    if (a === 0 || a === 10 || a === 127 || a >= 224) return false;
    if (a === 100 && b >= 64 && b <= 127) return false;
    if (a === 169 && b === 254) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && (b === 168 || (b === 0 && (c === 0 || c === 2)))) return false;
    if (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) return false;
    if (a === 203 && b === 0 && c === 113) return false;
    return true;
  }
  if (family === 6) {
    const value = address.toLowerCase().split("%")[0];
    if (value === "::" || value === "::1" || value.startsWith("::ffff:")) return false;
    const first = parseInt(value.split(":")[0] || "0", 16);
    if (!Number.isFinite(first) || first < 0x2000 || first > 0x3fff) return false;
    if (value.startsWith("2001:db8:") || value.startsWith("2001:0:") || value.startsWith("2001:10:") || value.startsWith("2001:20:") || value.startsWith("2002:")) return false;
    return true;
  }
  return false;
}

export function normalizePublicWebsiteUrl(input: string): URL {
  if (typeof input !== "string" || input.length > 2048) throw new Error("Enter a valid website URL.");
  let url: URL;
  try { url = new URL(input.trim().includes("://") ? input.trim() : "https://" + input.trim()); }
  catch { throw new Error("Enter a valid website URL, such as https://example.co.za."); }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("Only public HTTP and HTTPS websites can be scanned.");
  if (url.username || url.password) throw new Error("Website URLs must not contain login credentials.");
  if (url.port && !((url.protocol === "http:" && url.port === "80") || (url.protocol === "https:" && url.port === "443"))) throw new Error("Custom ports are not supported for website scans.");
  const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!hostname || hostname === "localhost" || hostname.endsWith(".localhost") || hostname.endsWith(".local") || hostname.endsWith(".internal") || hostname === "metadata.google.internal" || hostname === "metadata") throw new Error("This hostname is not eligible for a public website scan.");
  if (isIP(hostname)) throw new Error("Use a public website hostname rather than an IP address.");
  url.hash = "";
  return url;
}

async function resolvePublicHost(hostname: string): Promise<Address> {
  const records = await lookup(hostname, { all: true, verbatim: true });
  if (!records.length || records.some((record) => !isPublicAddress(record.address))) throw new Error("The website hostname does not resolve exclusively to public IP addresses.");
  return records[0];
}

function requestPinned(url: URL, address: Address): Promise<FetchResult> {
  return new Promise((resolve, reject) => {
    const transport = url.protocol === "https:" ? httpsRequest : httpRequest;
    const req = transport(url, {
      method: "GET",
      headers: { "user-agent": USER_AGENT, accept: "text/html,application/xhtml+xml,application/xml;q=0.9,text/plain;q=0.7", "accept-encoding": "identity" },
      timeout: REQUEST_TIMEOUT_MS,
      maxHeaderSize: 16_384,
      lookup: (_hostname, _options, callback) => callback(null, address.address, address.family),
    }, (res) => {
      const chunks: Buffer[] = [];
      let size = 0;
      res.on("data", (chunk: Buffer | string) => {
        const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        size += buffer.length;
        if (size > MAX_BYTES) { req.destroy(new Error("The website response exceeded the scan size limit.")); return; }
        chunks.push(buffer);
      });
      res.on("end", () => resolve({ url: url.toString(), status: res.statusCode || 0, headers: res.headers, body: Buffer.concat(chunks).toString("utf8") }));
      res.on("error", reject);
    });
    req.on("timeout", () => req.destroy(new Error("The website did not respond before the scan timeout.")));
    req.on("error", reject);
    req.end();
  });
}

async function safeGet(input: URL, redirects = 0): Promise<FetchResult> {
  const url = normalizePublicWebsiteUrl(input.toString());
  const address = await resolvePublicHost(url.hostname);
  const response = await requestPinned(url, address);
  if ([301, 302, 303, 307, 308].includes(response.status)) {
    if (redirects >= MAX_REDIRECTS) throw new Error("The website redirected too many times.");
    const location = response.headers.location;
    if (!location) throw new Error("The website returned an invalid redirect.");
    return safeGet(new URL(location, url), redirects + 1);
  }
  return response;
}

function decodeEntities(value: string): string {
  return value.replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_match, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_match, code: string) => String.fromCodePoint(parseInt(code, 16)));
}
function plainText(html: string): string {
  return decodeEntities(html.replace(/<(script|style|noscript|svg)[^>]*>[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")).trim();
}
function attribute(tag: string, name: string): string | null {
  const match = tag.match(new RegExp("\\b" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))", "i"));
  return match ? decodeEntities(match[1] ?? match[2] ?? match[3] ?? "").trim() : null;
}
function analysePage(html: string, pageUrl: URL, status: number) {
  const titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? plainText(titleMatch[1]) : null;
  const metaTags = html.match(/<meta\b[^>]*>/gi) || [];
  const descriptionTag = metaTags.find((tag) => (attribute(tag, "name") || "").toLowerCase() === "description");
  const robotsTag = metaTags.find((tag) => (attribute(tag, "name") || "").toLowerCase() === "robots");
  const description = descriptionTag ? attribute(descriptionTag, "content") : null;
  const robots = robotsTag ? attribute(robotsTag, "content") : null;
  const canonicalTag = (html.match(/<link\b[^>]*>/gi) || []).find((tag) => (attribute(tag, "rel") || "").toLowerCase().split(/\s+/).includes("canonical"));
  const canonicalValue = canonicalTag ? attribute(canonicalTag, "href") : null;
  let canonical: string | null = null;
  try { canonical = canonicalValue ? new URL(canonicalValue, pageUrl).toString() : null; } catch { canonical = null; }
  const h1Count = (html.match(/<h1\b/gi) || []).length;
  const h2Count = (html.match(/<h2\b/gi) || []).length;
  const imageTags = html.match(/<img\b[^>]*>/gi) || [];
  const imagesMissingAlt = imageTags.filter((tag) => attribute(tag, "alt") === null).length;
  const hasStructuredData = /<script\b[^>]*type\s*=\s*["']application\/ld\+json["']/i.test(html);
  const internalLinks = new Set<string>();
  for (const tag of html.match(/<a\b[^>]*>/gi) || []) {
    const href = attribute(tag, "href");
    if (!href || /^(mailto:|tel:|javascript:|data:|#)/i.test(href)) continue;
    try { const target = new URL(href, pageUrl); if (target.origin === pageUrl.origin && ["http:", "https:"].includes(target.protocol)) { target.hash = ""; internalLinks.add(target.toString()); } } catch { /* malformed link */ }
  }
  return { url: pageUrl.toString(), status, title, metaDescription: description, h1Count, h2Count, imageCount: imageTags.length, imagesMissingAlt, canonical, robots, hasStructuredData, internalLinks: [...internalLinks].slice(0, 30), textLength: plainText(html).length };
}
function issue(severity: WebsiteIssue["severity"], category: string, title: string, detail: string, evidence: string): WebsiteIssue { return { severity, category, title, detail, evidence }; }

export async function runWebsiteScan(input: string): Promise<WebsiteScanResult> {
  const requested = normalizePublicWebsiteUrl(input);
  const homepage = await safeGet(requested);
  const finalUrl = new URL(homepage.url);
  const contentType = String(homepage.headers["content-type"] || "").toLowerCase();
  if (homepage.status < 200 || homepage.status >= 400) throw new Error("The website returned HTTP " + homepage.status + ".");
  if (contentType && !contentType.includes("text/html") && !contentType.includes("application/xhtml+xml")) throw new Error("The supplied URL did not return an HTML webpage.");
  const pages = [analysePage(homepage.body, finalUrl, homepage.status)];
  const visited = new Set([finalUrl.toString()]);
  for (const link of pages[0].internalLinks) {
    if (pages.length >= MAX_PAGES) break;
    if (visited.has(link)) continue;
    const candidate = new URL(link);
    if (/\.(pdf|jpg|jpeg|png|webp|svg|zip)$/i.test(candidate.pathname)) continue;
    visited.add(link);
    try {
      const result = await safeGet(candidate);
      const type = String(result.headers["content-type"] || "").toLowerCase();
      if (result.status >= 200 && result.status < 400 && (!type || type.includes("text/html") || type.includes("application/xhtml+xml"))) {
        pages.push(analysePage(result.body, new URL(result.url), result.status));
      } else if (result.status >= 400) {
        pages.push({ url: result.url, status: result.status, title: null, metaDescription: null, h1Count: 0, h2Count: 0, imageCount: 0, imagesMissingAlt: 0, canonical: null, robots: null, hasStructuredData: false, internalLinks: [], textLength: 0 });
      }
    } catch {
      pages.push({ url: link, status: 0, title: null, metaDescription: null, h1Count: 0, h2Count: 0, imageCount: 0, imagesMissingAlt: 0, canonical: null, robots: null, hasStructuredData: false, internalLinks: [], textLength: 0 });
    }
  }
  const origin = finalUrl.origin;
  let robotsResponse: FetchResult | null = null;
  let sitemapResponse: FetchResult | null = null;
  try { robotsResponse = await safeGet(new URL("/robots.txt", origin)); } catch { /* unavailable */ }
  const robotsText = robotsResponse?.body || "";
  const sitemapUrls = [...robotsText.matchAll(/^\s*Sitemap:\s*(\S+)/gim)].map((match) => match[1]).slice(0, 5);
  const disallowAll = /^\s*Disallow:\s*\/\s*$/im.test(robotsText);
  try { sitemapResponse = await safeGet(new URL(sitemapUrls[0] || "/sitemap.xml", origin)); } catch { /* unavailable */ }
  const sitemapCount = sitemapResponse ? (sitemapResponse.body.match(/<loc[\s>]/gi) || []).length : 0;
  const home = pages[0];
  const issues: WebsiteIssue[] = [];
  if (finalUrl.protocol !== "https:") issues.push(issue("critical", "security", "Website does not use HTTPS", "The homepage loaded over HTTP. Enable HTTPS and redirect visitors securely.", finalUrl.protocol));
  if (disallowAll) issues.push(issue("critical", "indexability", "Robots rules block all crawlers", "The robots.txt file contains a rule that appears to disallow every crawler from the entire site.", "Disallow: /"));
  if (!home.title) issues.push(issue("important", "seo", "Homepage title is missing", "Add a unique page title that describes the business and its main service.", "No title element found."));
  else if (home.title.length < 20 || home.title.length > 65) issues.push(issue("minor", "seo", "Homepage title length needs review", "The title is " + home.title.length + " characters. Review it for clarity and search-result usefulness.", home.title));
  if (!home.metaDescription) issues.push(issue("important", "seo", "Meta description is missing", "Write a unique summary that explains the business offer and gives searchers a reason to visit.", "No meta description found."));
  else if (home.metaDescription.length < 70 || home.metaDescription.length > 170) issues.push(issue("minor", "seo", "Meta description length needs review", "The description is " + home.metaDescription.length + " characters. Review it for clarity and completeness.", home.metaDescription));
  if (home.h1Count === 0) issues.push(issue("important", "content", "Homepage has no H1 heading", "Add one clear main heading that explains what the business offers.", "0 H1 headings found."));
  if (home.h1Count > 1) issues.push(issue("minor", "content", "Homepage has multiple H1 headings", "Review the heading hierarchy and use one primary page heading where practical.", home.h1Count + " H1 headings found."));
  if (home.imagesMissingAlt > 0) issues.push(issue("important", "accessibility", "Some images are missing alt text", "Add meaningful alternative text to informative images. Use empty alt text only for decorative images.", home.imagesMissingAlt + " of " + home.imageCount + " images lack an alt attribute."));
  if (!home.canonical) issues.push(issue("minor", "seo", "Canonical URL is missing", "Add a canonical link to help search engines identify the preferred page URL.", "No canonical link found."));
  if (!home.hasStructuredData) issues.push(issue("minor", "seo", "Structured data was not detected", "Consider valid relevant schema such as Organization, LocalBusiness or Product where appropriate.", "No JSON-LD script detected."));
  if (!robotsResponse || robotsResponse.status < 200 || robotsResponse.status >= 300) issues.push(issue("minor", "crawlability", "Robots.txt is unavailable", "Publish a valid robots.txt file so crawler guidance is explicit.", "robots.txt unavailable or non-success status."));
  if (!sitemapResponse || sitemapResponse.status < 200 || sitemapResponse.status >= 300 || sitemapCount === 0) issues.push(issue("important", "crawlability", "XML sitemap was not found", "Publish an XML sitemap and reference it from robots.txt.", "No usable sitemap URL list detected."));
  const failedPages = pages.filter((page) => page.status === 0 || page.status >= 400);
  if (failedPages.length) issues.push(issue("important", "links", "Some sampled internal pages could not be reached", "Review the sampled internal URLs and fix unavailable pages or broken links.", failedPages.map((page) => page.url).join(", ")));
  if (pages.length < 2) issues.push(issue("minor", "crawlability", "Few internal pages could be sampled", "Add clear internal links to important service, product and contact pages.", "Only the homepage was successfully sampled."));
  const score = Math.max(0, 100 - issues.reduce((sum, item) => sum + (item.severity === "critical" ? 18 : item.severity === "important" ? 9 : 3), 0));
  return {
    requestedUrl: requested.toString(), finalUrl: finalUrl.toString(), scannedAt: new Date().toISOString(), score, pagesScanned: pages.length, issues, pages,
    signals: { https: finalUrl.protocol === "https:", homepageTitle: !!home.title, metaDescription: !!home.metaDescription, h1Count: home.h1Count, imagesMissingAlt: home.imagesMissingAlt, canonicalPresent: !!home.canonical, structuredDataPresent: home.hasStructuredData, robotsAvailable: !!robotsResponse && robotsResponse.status >= 200 && robotsResponse.status < 300, sitemapAvailable: !!sitemapResponse && sitemapResponse.status >= 200 && sitemapResponse.status < 300 && sitemapCount > 0, scoreMethod: "deterministic-crawl-v1", limitations: ["This is a bounded HTML crawl, not a browser-rendered audit.", "Mobile layout and Core Web Vitals are not measured by this scan.", "Search rankings, traffic, impressions and clicks are not inferred."] },
    robotsTxt: { available: !!robotsResponse && robotsResponse.status >= 200 && robotsResponse.status < 300, status: robotsResponse?.status ?? null, sitemapUrls, disallowAll },
    sitemap: { available: !!sitemapResponse && sitemapResponse.status >= 200 && sitemapResponse.status < 300 && sitemapCount > 0, status: sitemapResponse?.status ?? null, urlsFound: sitemapCount },
  };
}
