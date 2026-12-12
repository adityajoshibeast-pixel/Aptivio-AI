import { safeHttpUrl } from "./http";
import { sanitizeExternalText } from "./sanitize";
import type { NormalizedOpportunity, PersistedOpportunity } from "./types";

type OpportunityRow = Record<string, unknown>;

const ATTRIBUTION: Record<"jobicy" | "himalayas", string> = {
  jobicy: "Source: Jobicy - original listing",
  himalayas: "Source: Himalayas",
};

export const OPPORTUNITY_DISPLAY_COLUMNS =
  "id,source_id,external_id,title,company_name,company_display_type,description,summary,location,country,remote_eligibility,employment_type,experience_level,salary_min,salary_max,salary_currency,salary_period,skills,category,published_at,expires_at,source_url,application_url,attribution_text,last_verified_at,source_status";

function text(value: unknown): string | null {
  return sanitizeExternalText(value);
}

function safeDate(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string" && !(value instanceof Date)) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function safeUrl(value: unknown): string | null {
  if (typeof value !== "string" || !safeHttpUrl(value)) return null;
  try {
    const parsed = new URL(value);
    return parsed.username || parsed.password ? null : value;
  } catch {
    return null;
  }
}

function finiteNumber(value: unknown): number | null {
  const number = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(number) ? number : null;
}

export function toDisplayOpportunity(value: unknown, now = new Date()): PersistedOpportunity | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as OpportunityRow;
  const provider = row.source_id;
  if (provider !== "jobicy" && provider !== "himalayas") return null;
  if (row.source_status !== "active") return null;

  const expiresAt = safeDate(row.expires_at);
  if (row.expires_at !== null && row.expires_at !== undefined && !expiresAt) return null;
  if (expiresAt && Date.parse(expiresAt) <= now.getTime()) return null;

  const id = typeof row.id === "string" ? row.id : null;
  const externalId = typeof row.external_id === "string" ? row.external_id : null;
  const title = text(row.title);
  const sourceUrl = safeUrl(row.source_url);
  const applicationUrl = safeUrl(row.application_url);
  const attributionText = text(row.attribution_text);
  const lastVerifiedAt = safeDate(row.last_verified_at);
  if (!id || !externalId || !title || !sourceUrl || !applicationUrl || !lastVerifiedAt ||
    attributionText !== ATTRIBUTION[provider] ||
    (provider === "jobicy" && sourceUrl !== applicationUrl)) {
    return null;
  }

  const companyDisplayType = row.company_display_type === "employer" ||
    row.company_display_type === "agency_confidential"
    ? row.company_display_type
    : "unknown";
  const skills = Array.isArray(row.skills)
    ? row.skills.map(text).filter((value): value is string => Boolean(value))
    : [];
  const opportunity: NormalizedOpportunity = {
    provider,
    externalId,
    title,
    companyName: text(row.company_name),
    companyDisplayType,
    description: text(row.description),
    summary: text(row.summary),
    location: text(row.location),
    country: text(row.country),
    remoteEligibility: text(row.remote_eligibility),
    employmentType: text(row.employment_type),
    experienceLevel: text(row.experience_level),
    salaryMin: finiteNumber(row.salary_min),
    salaryMax: finiteNumber(row.salary_max),
    salaryCurrency: text(row.salary_currency),
    salaryPeriod: text(row.salary_period),
    skills,
    category: text(row.category),
    publishedAt: safeDate(row.published_at),
    expiresAt,
    sourceUrl,
    applicationUrl,
    attributionText,
    lastVerifiedAt,
    sourceStatus: "active",
  };
  return { id, ...opportunity, databaseId: id };
}
