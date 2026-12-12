export function buildProspectReportSnapshot(input: {
  prospect: object;
  audit: object | null;
  performance: object | null;
  services: object[];
  capturedAt?: Date;
}) {
  const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
  return clone({
    capturedAt: (input.capturedAt ?? new Date()).toISOString(),
    prospect: input.prospect,
    audit: input.audit,
    performance: input.performance,
    services: input.services,
    currency: "ZAR",
    reportFormat: "ekhaya-elevate-prospect-report-v2",
  });
}

export function isProspectConversionEligible(stage: string, convertedBusinessId: string | null | undefined) {
  return !convertedBusinessId && !["converted", "not_interested", "lost"].includes(stage);
}

export function matchesProspectBusinessDomain(websiteUrl: string | null | undefined, businessWebsiteUrl: string | null | undefined) {
  const domainKey = (value: string | null | undefined) => {
    if (!value) return null;
    try {
      const url = new URL(value.includes("://") ? value : "https://" + value);
      if (!["http:", "https:"].includes(url.protocol) || !url.hostname) return null;
      return url.hostname.toLowerCase().replace(/^www\./, "");
    } catch {
      return null;
    }
  };
  const prospectDomain = domainKey(websiteUrl);
  const businessDomain = domainKey(businessWebsiteUrl);
  return Boolean(prospectDomain && businessDomain && prospectDomain === businessDomain);
}
