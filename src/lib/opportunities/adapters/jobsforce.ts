import { fetchProviderJson, safeHttpUrl } from "../http";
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

export function normalizeJobsForce(rawValue: unknown): NormalizedOpportunity {
  const raw = record(rawValue);
  const hiring = record(raw.hiring);
  const location = record(raw.location);
  const salary = record(raw.salary);
  const experience = record(raw.experience);
  const sourceUrl = safeHttpUrl(raw.url) || "";
  const applicationUrl = safeHttpUrl(raw.apply_url) || "";
  const agency = stringValue(hiring.type) === "agency";
  const isConfidential = agency || stringValue(hiring.employer) === "confidential";
  const locationParts = [stringValue(location.city), stringValue(location.state), stringValue(location.country)].filter(Boolean);
  return {
    provider: "jobsforce_india",
    externalId: stringValue(raw.id) || "",
    title: stringValue(raw.title) || "Untitled Job",
    companyName: isConfidential ? null : stringValue(hiring.name) || stringValue(hiring.employer),
    companyDisplayType: isConfidential ? "agency_confidential" : "employer",
    description: sanitizeExternalText(raw.description) || sanitizeExternalText(raw.summary),
    summary: sanitizeExternalText(raw.summary),
    location: locationParts.length ? locationParts.join(", ") : null,
    country: stringValue(location.country),
    remoteEligibility: stringValue(raw.work_mode) === "remote" ? "Remote / Work from home" : stringValue(raw.work_mode),
    employmentType: stringValue(raw.job_type),
    experienceLevel: stringValue(experience.label),
    salaryMin: numberValue(salary.min),
    salaryMax: numberValue(salary.max),
    salaryCurrency: stringValue(salary.currency),
    salaryPeriod: stringValue(salary.period),
    skills: [],
    category: stringValue(raw.category),
    publishedAt: stringValue(raw.posted_date),
    expiresAt: stringValue(raw.valid_through),
    sourceUrl,
    applicationUrl,
    attributionText: "Source: JobsForce India",
    lastVerifiedAt: new Date().toISOString(),
    sourceStatus: "active",
  };
}

export class JobsForceAdapter implements OpportunitySourceAdapter {
  provider = "jobsforce_india" as const;

  normalize(raw: unknown): NormalizedOpportunity {
    return normalizeJobsForce(raw);
  }

  enabled(): boolean {
    // Permission is pending; runtime environment flags cannot activate this source.
    return false;
  }

  async search(params: OpportunitySearchParams): Promise<OpportunitySearchResult> {
    if (!this.enabled()) {
      return {
        jobs: [],
        total: 0,
        hasMore: false,
        nextCursor: null,
        providerStatuses: { jobicy: "disabled", himalayas: "disabled", jobsforce_india: "disabled" },
        stale: false,
      };
    }
    const url = new URL("https://jobsforceindia.com/api/public/v1/jobs");
    if (params.keyword) url.searchParams.set("q", params.keyword);
    if (params.city) url.searchParams.set("city", params.city);
    if (params.category) url.searchParams.set("category", params.category);
    if (params.employmentType) url.searchParams.set("job_type", params.employmentType);
    if (params.remoteEligibility) url.searchParams.set("work_mode", params.remoteEligibility);
    if (params.salaryMin) url.searchParams.set("min_monthly_pay", String(params.salaryMin));
    if (params.experienceLevel) {
      const match = params.experienceLevel.match(/\d+(?:\.\d+)?/);
      if (match) url.searchParams.set("experience_years", match[0]);
    }
    url.searchParams.set("per_page", String(Math.min(params.limit || 20, 20)));
    url.searchParams.set("page", params.cursor || "1");
    const { data } = await fetchProviderJson(url.toString());
    const payload = record(data);
    const jobs = Array.isArray(payload.results)
      ? payload.results.map(normalizeJobsForce).filter((job) => job.externalId && job.sourceUrl)
      : [];
    return {
      jobs,
      total: numberValue(payload.total) || jobs.length,
      hasMore: Boolean(payload.has_more),
      nextCursor: payload.next_page ? String(payload.next_page) : null,
      providerStatuses: { jobicy: "disabled", himalayas: "disabled", jobsforce_india: "ok" },
      stale: false,
    };
  }

  async getJobDetails(externalId: string): Promise<NormalizedOpportunity | null> {
    if (!this.enabled()) return null;
    try {
      const { data } = await fetchProviderJson(`https://jobsforceindia.com/api/public/v1/jobs/${encodeURIComponent(externalId)}`);
      const payload = record(data);
      return payload.id ? normalizeJobsForce(payload) : null;
    } catch (error) {
      if (typeof error === "object" && error && "status" in error && error.status === 410) return null;
      throw error;
    }
  }

  async healthCheck(): Promise<boolean> {
    if (!this.enabled()) return false;
    const { data } = await fetchProviderJson("https://jobsforceindia.com/api/public/v1/catalog");
    return Boolean(record(data).cities || record(data).categories);
  }
}
