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

function stringValue(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function numberValue(value: unknown): number | null {
  const number = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(number) ? number : null;
}

function unixDate(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) {
    const parsedDate = new Date(value);
    return Number.isNaN(parsedDate.getTime()) ? null : parsedDate.toISOString();
  }
  const number = numberValue(value);
  if (number === null) return null;
  const date = new Date(number * (number < 10_000_000_000 ? 1000 : 1));
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function isExpired(date: string | null): boolean {
  return date !== null && Date.parse(date) <= Date.now();
}

const taxonomyCache = new Map<string, { values: Array<{ name: string; slug: string }>; expiresAt: number }>();

async function taxonomySlug(kind: "locations" | "industries" | "levels" | "types", value: string): Promise<string | null> {
  const cached = taxonomyCache.get(kind);
  let values = cached && cached.expiresAt > Date.now() ? cached.values : null;
  if (!values) {
    const url = new URL("https://jobicy.com/api/jobs");
    url.searchParams.set("get", kind);
    const { data } = await fetchProviderJson(url.toString());
    const payload = record(data);
    const entries = payload[kind];
    if (!Array.isArray(entries)) throw new ProviderHttpError("Malformed Jobicy taxonomy response.", 502);
    values = entries.flatMap((entry) => {
      const item = record(entry);
      const name = stringValue(item.geoName ?? item.industryName ?? item.levelName ?? item.typeName);
      const slug = stringValue(item.geoSlug ?? item.industrySlug ?? item.levelSlug ?? item.typeSlug);
      return name && slug ? [{ name, slug }] : [];
    });
    taxonomyCache.set(kind, { values, expiresAt: Date.now() + 6 * 60 * 60 * 1000 });
  }
  const normalized = value.trim().toLowerCase();
  return values.find((item) => item.slug.toLowerCase() === normalized || item.name.toLowerCase() === normalized)?.slug || null;
}

export function normalizeJobicy(rawValue: unknown): NormalizedOpportunity {
  const raw = record(rawValue);
  const now = new Date().toISOString();
  const sourceUrl = typeof raw.url === "string" && safeHttpUrl(raw.url) ? raw.url : "";
  const description = sanitizeExternalText(raw.jobDescription) || sanitizeExternalText(raw.jobExcerpt);
  const industries = Array.isArray(raw.jobIndustry) ? raw.jobIndustry.filter((v): v is string => typeof v === "string") : [];
  const types = Array.isArray(raw.jobType) ? raw.jobType.filter((v): v is string => typeof v === "string") : [];
  const levels = Array.isArray(raw.jobLevelSlugs) ? raw.jobLevelSlugs.filter((v): v is string => typeof v === "string") : [];
  const rawPublishedAt = raw.jobPostedAt ?? raw.pubDate;
  const publishedAt = unixDate(rawPublishedAt);
  const rawExpiresAt = raw.jobExpiresAt ?? raw.expiryDate ?? raw.expiresAt;
  const expiresAt = unixDate(rawExpiresAt);
  const normalizationErrors = [
    rawPublishedAt != null && publishedAt === null ? "invalid_published_date" : null,
    rawExpiresAt != null && expiresAt === null ? "invalid_expiry_date" : null,
  ].filter((error): error is string => error !== null);
  const salaryCurrency = stringValue(raw.jobSalaryCurrency) || stringValue(raw.salaryCurrency);
  const salaryPeriod = stringValue(raw.jobSalaryPeriod) || stringValue(raw.salaryPeriod);
  return {
    provider: "jobicy",
    externalId: String(raw.id ?? ""),
    title: stringValue(raw.jobTitle) || "",
    companyName: stringValue(raw.companyName),
    companyDisplayType: stringValue(raw.companyName) ? "employer" : "unknown",
    description,
    summary: sanitizeExternalText(raw.jobExcerpt),
    location: stringValue(raw.jobGeo),
    country: null,
    remoteEligibility: null,
    employmentType: types[0] || null,
    experienceLevel: levels[0] || stringValue(raw.jobLevel),
    salaryMin: numberValue(raw.jobSalaryMin ?? raw.salaryMin),
    salaryMax: numberValue(raw.jobSalaryMax ?? raw.salaryMax),
    salaryCurrency,
    salaryPeriod,
    skills: [],
    category: industries[0] || null,
    publishedAt,
    expiresAt,
    sourceUrl,
    applicationUrl: sourceUrl,
    attributionText: "Source: Jobicy - original listing",
    lastVerifiedAt: now,
    sourceStatus: (rawPublishedAt != null && publishedAt === null) || (rawExpiresAt != null && expiresAt === null)
      ? "unknown"
      : isExpired(expiresAt) ? "expired" : "active",
    ...(normalizationErrors.length ? { normalizationErrors } : {}),
  };
}

export class JobicyAdapter implements OpportunitySourceAdapter {
  provider = "jobicy" as const;

  normalize(raw: unknown): NormalizedOpportunity {
    return normalizeJobicy(raw);
  }

  async search(params: OpportunitySearchParams): Promise<OpportunitySearchResult> {
    const url = new URL("https://jobicy.com/api/jobs");
    url.searchParams.set("count", String(Math.min(params.limit || 20, 100)));
    if (params.cursor) url.searchParams.set("cursor", params.cursor);
    if (params.keyword) url.searchParams.set("tag", params.keyword);
    const [geo, industry, type, level] = await Promise.all([
      params.country ? taxonomySlug("locations", params.country) : null,
      params.category ? taxonomySlug("industries", params.category) : null,
      params.employmentType ? taxonomySlug("types", params.employmentType) : null,
      params.experienceLevel ? taxonomySlug("levels", params.experienceLevel) : null,
    ]);
    if (geo) url.searchParams.set("geo", geo);
    if (industry) url.searchParams.set("industry", industry);
    if (type) url.searchParams.set("type", type);
    if (level) url.searchParams.set("level", level);
    if (params.sort === "title") url.searchParams.set("order", "title-az");
    const { data } = await fetchProviderJson(url.toString());
    const payload = record(data);
    if (!Array.isArray(payload.jobs)) throw new ProviderHttpError("Malformed Jobicy jobs response.", 502);
    const filtered = filterNormalizedJobs("jobicy", payload.jobs.map(normalizeJobicy));
    return {
      jobs: filtered.jobs,
      total: numberValue(payload.jobCount) || filtered.jobs.length,
      hasMore: Boolean(payload.hasMore),
      nextCursor: stringValue(payload.nextCursor),
      skippedCount: filtered.skippedCount,
      failedCount: filtered.failedCount,
      failedReasons: filtered.failedReasons,
      closedCount: filtered.closedCount,
      providerStatuses: { jobicy: "ok", himalayas: "disabled", jobsforce_india: "disabled" },
      stale: false,
    };
  }

  async getJobDetails(externalId: string): Promise<NormalizedOpportunity | null> {
    if (!/^\d+$/.test(externalId)) return null;
    const statusResult = await fetchProviderJson(`https://jobicy.com/api/jobs/status?ids=${encodeURIComponent(externalId)}`);
    const statusPayload = record(statusResult.data);
    const statusJob = Array.isArray(statusPayload.jobs) ? statusPayload.jobs.find((item) => record(item).id === Number(externalId)) : null;
    if (statusJob && record(statusJob).status === "closed") return null;
    const url = new URL("https://jobicy.com/api/jobs");
    url.searchParams.set("jobId", externalId);
    const { data } = await fetchProviderJson(url.toString());
    const payload = record(data);
    if (!Array.isArray(payload.jobs)) throw new ProviderHttpError("Malformed Jobicy jobs response.", 502);
    const job = payload.jobs[0];
    if (!job) return null;
    const normalized = normalizeJobicy(job);
    return filterNormalizedJobs("jobicy", [normalized]).jobs[0] || null;
  }

  async healthCheck(): Promise<boolean> {
    const { data } = await fetchProviderJson("https://jobicy.com/api/jobs?count=1");
    return Array.isArray(record(data).jobs);
  }
}
