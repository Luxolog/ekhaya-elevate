export const PROSPECT_STAGES = [
  "new_lead","researching","audit_completed","report_sent","contacted",
  "meeting_scheduled","proposal_sent","negotiation","converted","not_interested","lost",
] as const;

export function normalizeProspectDomain(value?: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value.includes("://") ? value : "https://" + value);
    if (!["http:", "https:"].includes(url.protocol) || !url.hostname) return null;
    return url.hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
}
