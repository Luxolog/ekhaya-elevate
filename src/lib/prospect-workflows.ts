import { normalizeProspectDomain } from "@/lib/prospect-domain";

export function buildProspectReportSnapshot(input: {
  prospect: Record<string, unknown>;
  audit: Record<string, unknown> | null;
  services: Array<Record<string, unknown>>;
  capturedAt?: Date;
}) {
  const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
  return clone({
    capturedAt: (input.capturedAt ?? new Date()).toISOString(),
    prospect: input.prospect,
    audit: input.audit,
    services: input.services,
    currency: "ZAR",
    reportFormat: "ekhaya-elevate-prospect-report-v1",
  });
}

export function isProspectConversionEligible(stage: string, convertedBusinessId: string | null | undefined) {
  return !convertedBusinessId && !["converted", "not_interested", "lost"].includes(stage);
}

export function matchesProspectBusinessDomain(websiteUrl: string | null | undefined, businessWebsiteUrl: string | null | undefined) {
  const prospectDomain = normalizeProspectDomain(websiteUrl);
  const businessDomain = normalizeProspectDomain(businessWebsiteUrl);
  return Boolean(prospectDomain && businessDomain && prospectDomain === businessDomain);
}
