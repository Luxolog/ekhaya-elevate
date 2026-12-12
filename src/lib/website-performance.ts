import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { isBlockedAddress } from "@/lib/website-audit";
export type PerformanceMetric = { value: number | null; displayValue: string | null; category: "good" | "needs-improvement" | "poor" | "unavailable"; source: "field" | "lab" };
export type DevicePerformance = {
  strategy: "mobile" | "desktop";
  performanceScore: number | null;
  firstContentfulPaint: PerformanceMetric;
  largestContentfulPaint: PerformanceMetric;
  cumulativeLayoutShift: PerformanceMetric;
  interactionToNextPaint: PerformanceMetric;
  fieldLargestContentfulPaint: PerformanceMetric;
  fieldCumulativeLayoutShift: PerformanceMetric;
  totalBlockingTime: PerformanceMetric;
  speedIndex: PerformanceMetric;
  fieldDataAvailable: boolean;
  fieldDataLevel: "page" | "origin" | "unavailable";
  opportunities: { title: string; description: string; savings: string | null }[];
  reportUrl: string | null;
  fetchTime: string | null;
};
export type WebsitePerformanceResult = {
  provider: "Google PageSpeed Insights / Lighthouse";
  websiteUrl: string;
  scannedAt: string;
  mobile: DevicePerformance;
  desktop: DevicePerformance;
  notes: string[];
};

type PsiMetric = { percentile?: number; category?: string };
type PsiAudit = { numericValue?: number; displayValue?: string; score?: number | null; title?: string; description?: string; details?: { overallSavingsMs?: number; overallSavingsBytes?: number } };
type PsiResponse = {
  id?: string;
  loadingExperience?: { metrics?: Record<string, PsiMetric> };
  originLoadingExperience?: { metrics?: Record<string, PsiMetric> };
  lighthouseResult?: {
    categories?: { performance?: { score?: number | null } };
    audits?: Record<string, PsiAudit>;
    finalDisplayedUrl?: string;
    fetchTime?: string;
  };
};

function metric(value: number | null | undefined, displayValue: string | null | undefined, category: string | undefined, source: "field" | "lab"): PerformanceMetric {
  const normalized = category?.toLowerCase().replaceAll("_", "-");
  const allowed = normalized === "good" || normalized === "fast" ? "good" :
    normalized === "needs-improvement" || normalized === "average" ? "needs-improvement" :
    normalized === "poor" || normalized === "slow" ? "poor" : "unavailable";
  return { value: value ?? null, displayValue: displayValue ?? null, category: allowed, source };
}
function labMetric(audits: Record<string, PsiAudit>, id: string): PerformanceMetric {
  const item = audits[id];
  const score = item?.score;
  const category = typeof score === "number" ? score >= 0.9 ? "good" : score >= 0.5 ? "needs-improvement" : "poor" : undefined;
  return metric(item?.numericValue, item?.displayValue, category, "lab");
}
function fieldMetric(metrics: Record<string, PsiMetric> | undefined, key: string, scale = 1): PerformanceMetric {
  const item = metrics?.[key];
  if (!item || typeof item.percentile !== "number") return metric(null, null, undefined, "field");
  return metric(item.percentile / scale, String(item.percentile / scale), item.category, "field");
}
function opportunities(audits: Record<string, PsiAudit>) {
  return Object.values(audits)
    .filter((item) => item.score !== null && item.score !== undefined && item.score < 0.9 && item.title && item.description)
    .filter((item) => item.details?.overallSavingsMs || item.details?.overallSavingsBytes)
    .sort((a,b) => (b.details?.overallSavingsMs || 0) - (a.details?.overallSavingsMs || 0))
    .slice(0,8)
    .map((item) => ({
      title: item.title!,
      description: item.description!.replace(/\[.*?\]\(.*?\)/g, "").slice(0,420),
      savings: item.details?.overallSavingsMs ? Math.round(item.details.overallSavingsMs) + " ms potential savings" :
        item.details?.overallSavingsBytes ? Math.round(item.details.overallSavingsBytes / 1024) + " KB potential savings" : null,
    }));
}
async function runStrategy(websiteUrl: string, strategy: "mobile" | "desktop"): Promise<DevicePerformance> {
  const endpoint = new URL("https://pagespeedonline.googleapis.com/pagespeedonline/v5/runPagespeed");
  endpoint.searchParams.set("url", websiteUrl);
  endpoint.searchParams.set("strategy", strategy);
  endpoint.searchParams.append("category", "performance");
  const key = process.env.GOOGLE_PAGESPEED_API_KEY?.trim();
  if (key) endpoint.searchParams.set("key", key);
  const response = await fetch(endpoint, { signal: AbortSignal.timeout(90_000), headers: { accept: "application/json" }, cache: "no-store" });
  if (!response.ok) {
    if (response.status === 429) throw new Error("Google PageSpeed is temporarily rate-limiting requests. Try again later.");
    if (response.status === 400) throw new Error("Google PageSpeed could not analyse this URL. Check that it is publicly accessible.");
    throw new Error("Google PageSpeed returned HTTP " + response.status + ".");
  }
  const data = await response.json() as PsiResponse;
  const lighthouse = data.lighthouseResult;
  if (!lighthouse?.audits) throw new Error("Google PageSpeed returned an incomplete Lighthouse report.");
  const field = data.loadingExperience?.metrics;
  const originField = data.originLoadingExperience?.metrics;
  const fieldMetrics = field || originField;
  const fieldDataLevel: DevicePerformance["fieldDataLevel"] = field ? "page" : originField ? "origin" : "unavailable";
  return {
    strategy,
    performanceScore: typeof lighthouse.categories?.performance?.score === "number" ? Math.round(lighthouse.categories.performance.score * 100) : null,
    firstContentfulPaint: labMetric(lighthouse.audits, "first-contentful-paint"),
    largestContentfulPaint: labMetric(lighthouse.audits, "largest-contentful-paint"),
    cumulativeLayoutShift: labMetric(lighthouse.audits, "cumulative-layout-shift"),
    interactionToNextPaint: fieldMetric(fieldMetrics, "INTERACTION_TO_NEXT_PAINT"),
    fieldLargestContentfulPaint: fieldMetric(fieldMetrics, "LARGEST_CONTENTFUL_PAINT_MS"),
    fieldCumulativeLayoutShift: fieldMetric(fieldMetrics, "CUMULATIVE_LAYOUT_SHIFT_SCORE", 100),
    totalBlockingTime: labMetric(lighthouse.audits, "total-blocking-time"),
    speedIndex: labMetric(lighthouse.audits, "speed-index"),
    fieldDataAvailable: !!fieldMetrics,
    fieldDataLevel,
    opportunities: opportunities(lighthouse.audits),
    reportUrl: "https://pagespeed.web.dev/analysis?url=" + encodeURIComponent(websiteUrl),
    fetchTime: lighthouse.fetchTime || null,
  };
}
export async function auditWebsitePerformance(websiteUrl: string): Promise<WebsitePerformanceResult> {
  const normalized = new URL(websiteUrl);
  if (!["http:", "https:"].includes(normalized.protocol) || normalized.username || normalized.password ||
      (normalized.port && !["80", "443"].includes(normalized.port))) {
    throw new Error("Enter a valid public website URL.");
  }
  const resolved = isIP(normalized.hostname)
    ? [{ address: normalized.hostname }]
    : await lookup(normalized.hostname, { all: true, verbatim: true });
  if (!resolved.length || resolved.some((record) => isBlockedAddress(record.address))) {
    throw new Error("The website now resolves to a private or reserved network address and cannot be sent to the performance provider.");
  }
  const [mobile, desktop] = await Promise.all([
    runStrategy(normalized.toString(), "mobile"),
    runStrategy(normalized.toString(), "desktop"),
  ]);
  return {
    provider: "Google PageSpeed Insights / Lighthouse",
    websiteUrl: normalized.toString(),
    scannedAt: new Date().toISOString(),
    mobile,
    desktop,
    notes: [
      "Performance scores and lab metrics come from Lighthouse simulations, not real visitor sessions.",
      "INP is shown only when Google returns sufficient field data; it is never estimated from lab measurements.",
      "Field data, when available, represents a rolling 28-day Chrome UX Report sample and may be page-level or origin-level.",
      "Lighthouse mobile and desktop runs are separate tests and may vary between runs.",
    ],
  };
}
