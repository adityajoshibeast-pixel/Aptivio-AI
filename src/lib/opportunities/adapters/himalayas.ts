import { fetchProviderJson, ProviderHttpError, safeHttpUrl } from "../http";
import { filterNormalizedJobs } from "../filter-normalized-jobs";
import { sanitizeExternalText } from "../sanitize";
import type {
  NormalizedOpportunity,
  OpportunitySearchParams,
  OpportunitySearchResult,
  OpportunitySourceAdapter,
} from "../types";

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? value as Record<string, unknown> : {};
}
function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}
function stringValue(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}
function numberValue(value: unknown): number | null {
  const number = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(number) ? number : null;
}

function unixDate(value: unknown): string | null {
  const number = numberValue(value);
  if (number === null) return null;
  const date = new Date(number * (number < 10_000_000_000 ? 1000 : 1));
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function isExpired(date: string | null): boolean {
  return date !== null && Date.parse(date) <= Date.now();
}

export function normalizeHimalayas(rawValue: unknown): NormalizedOpportunity {
  const raw = record(rawValue);
  const guid = typeof raw.guid === "string" && safeHttpUrl(raw.guid) ? raw.guid : "";
  const applicationUrl = typeof raw.applicationLink === "string" && safeHttpUrl(raw.applicationLink) ? raw.applicationLink : "";
  const locationRestrictions = strings(raw.locationRestrictions);
  const timezoneRestrictions = Array.isArray(raw.timezoneRestrictions)
    ? raw.timezoneRestrictions.filter((value): value is number => typeof value === "number")
    : null;
  const indiaEligible = locationRestrictions.length === 0 || locationRestrictions.some((item) => /india/i.test(item));
  const rawPublishedAt = raw.pubDate;
  const publishedAt = unixDate(rawPublishedAt);
  const rawExpiresAt = raw.expiryDate;
  const expiresAt = unixDate(rawExpiresAt);
  const normalizationErrors = [
    rawPublishedAt != null && publishedAt === null ? "invalid_published_date" : null,
    rawExpiresAt != null && expiresAt === null ? "invalid_expiry_date" : null,
  ].filter((error): error is string => error !== null);
  return {
    provider: "himalayas",
    externalId: guid,
    title: stringValue(raw.title) || "",
    companyName: stringValue(raw.companyName),
    companyDisplayType: stringValue(raw.companyName) ? "employer" : "unknown",
    description: sanitizeExternalText(raw.description),
    summary: sanitizeExternalText(raw.excerpt),
    location: locationRestrictions.length ? locationRestrictions.join(", ") : "Remote worldwide",
    country: locationRestrictions.length ? locationRestrictions.join(", ") : null,
    remoteEligibility: indiaEligible
      ? (locationRestrictions.length ? "India eligibility permitted by source restrictions" : "Remote worldwide")
      : "Not marked as India-eligible",
    employmentType: stringValue(raw.employmentType),
    experienceLevel: strings(raw.seniority)[0] || null,
    salaryMin: numberValue(raw.minSalary),
    salaryMax: numberValue(raw.maxSalary),
    salaryCurrency: stringValue(raw.currency),
    salaryPeriod: stringValue(raw.salaryPeriod),
    skills: [],
    category: strings(raw.categories)[0] || strings(raw.parentCategories)[0] || null,
    publishedAt,
    expiresAt,
    sourceUrl: guid,
    applicationUrl,
    attributionText: "Source: Himalayas",
    lastVerifiedAt: new Date().toISOString(),
    sourceStatus: (rawPublishedAt != null && publishedAt === null) || (rawExpiresAt != null && expiresAt === null)
      ? "unknown"
      : isExpired(expiresAt) ? "expired" : "active",
    timezoneRestrictions,
    locationRestrictions,
    ...(normalizationErrors.length ? { normalizationErrors } : {}),
  };
}

export class HimalayasAdapter implements OpportunitySourceAdapter {
  provider = "himalayas" as const;

  normalize(raw: unknown): NormalizedOpportunity {
    return normalizeHimalayas(raw);
  }

  private headers(): HeadersInit {
    const key = process.env.HIMALAYAS_API_KEY;
    return key ? { Authorization: `Bearer ${key}` } : {};
  }

  async search(params: OpportunitySearchParams): Promise<OpportunitySearchResult> {
    const browse = !params.keyword && !params.country && !params.category &&
      !params.employmentType && !params.experienceLevel && !params.remoteEligibility;
    const url = new URL(browse ? "https://himalayas.app/jobs/api" : "https://himalayas.app/jobs/api/search");
    const limit = Math.min(params.limit || 20, 20);
    url.searchParams.set("limit", String(limit));
    if (browse && params.cursor) {
      url.searchParams.set("cursor", params.cursor);
    } else {
      if (params.keyword) url.searchParams.set("q", params.keyword);
      if (params.country) url.searchParams.set("country", params.country);
      if (params.category) url.searchParams.set("q", [params.keyword, params.category].filter(Boolean).join(" "));
      if (params.employmentType) url.searchParams.set("employment_type", params.employmentType);
      if (params.experienceLevel) url.searchParams.set("seniority", params.experienceLevel);
      if (params.timezone) url.searchParams.set("timezone", params.timezone);
      if (params.remoteEligibility === "worldwide") url.searchParams.set("worldwide", "true");
      if (params.remoteEligibility === "india") url.searchParams.set("country", "India");
      if (params.cursor) url.searchParams.set("page", params.cursor);
    }
    const { data } = await fetchProviderJson(url.toString(), { headers: this.headers() });
    const payload = record(data);
    if (!Array.isArray(payload.jobs)) throw new ProviderHttpError("Malformed Himalayas jobs response.", 502);
    const filtered = filterNormalizedJobs("himalayas", payload.jobs.map(normalizeHimalayas));
    const jobs = filtered.jobs;
    const total = numberValue(payload.totalCount) || jobs.length;
    const currentPage = Number(params.cursor || 1);
    const hasMore = browse
      ? Boolean(stringValue(payload.nextCursor))
      : total > currentPage * 20;
    return {
      jobs,
      total,
      hasMore,
      nextCursor: browse
        ? stringValue(payload.nextCursor)
        : hasMore ? String(currentPage + 1) : null,
      skippedCount: filtered.skippedCount,
      failedCount: filtered.failedCount,
      failedReasons: filtered.failedReasons,
      closedCount: filtered.closedCount,
      providerStatuses: { jobicy: "disabled", himalayas: "ok", jobsforce_india: "disabled" },
      stale: false,
    };
  }

  async getJobDetails(externalId: string): Promise<NormalizedOpportunity | null> {
    let guid: string;
    try {
      guid = new URL(externalId).toString();
    } catch {
      return null;
    }
    const parsed = new URL(guid);
    if (parsed.origin !== "https://himalayas.app") return null;
    const parts = parsed.pathname.replace(/^\/|\/$/g, "").split("/");
    if (parts[0] !== "companies" || parts[2] !== "jobs" || !parts[3]) return null;
    const url = `https://himalayas.app/jobs/api/companies/${encodeURIComponent(parts[1])}/jobs/${encodeURIComponent(parts[3])}`;
    try {
      const { data } = await fetchProviderJson(url, { headers: this.headers() });
      const payload = record(data);
      const job = record(payload.job);
      if (!job.title) return null;
      return filterNormalizedJobs("himalayas", [normalizeHimalayas(job)]).jobs[0] || null;
    } catch (error) {
      if (typeof error === "object" && error && "status" in error && error.status === 410) return null;
      throw error;
    }
  }

  async healthCheck(): Promise<boolean> {
    const { data } = await fetchProviderJson("https://himalayas.app/jobs/api?limit=1", { headers: this.headers() });
    return Array.isArray(record(data).jobs);
  }
}
