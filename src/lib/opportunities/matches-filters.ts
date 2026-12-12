import type { NormalizedOpportunity, OpportunitySearchParams } from "./types";

/**
 * Applies user-facing search filters to a normalized listing.
 *
 * Provider APIs only loosely honor some filters (notably country and remote
 * eligibility), so the same matcher is applied to search results and to
 * recommendations to keep both surfaces consistent.
 */
export function matchesOpportunityFilters(
  job: NormalizedOpportunity,
  params: OpportunitySearchParams
): boolean {
  const includes = (value: string | null | undefined, query: string | undefined) =>
    !query || (value || "").toLowerCase().includes(query.toLowerCase());
  const normalizeType = (value: string | null | undefined) =>
    (value || "").toLowerCase().replace(/[-_\s]+/g, " ").trim();
  if (!includes(job.location, params.city)) return false;
  if (!includes(job.category, params.category)) return false;
  if (params.employmentType && !normalizeType(job.employmentType).includes(normalizeType(params.employmentType))) return false;
  if (!includes(job.experienceLevel, params.experienceLevel)) return false;
  if (params.country) {
    const countryMatches = includes(job.country, params.country) || includes(job.location, params.country);
    const worldwide = /worldwide|anywhere/i.test(`${job.remoteEligibility || ""} ${job.location || ""}`);
    if (!countryMatches && !worldwide) return false;
  }
  if (params.remoteEligibility === "india" &&
    !/india|worldwide/i.test(`${job.remoteEligibility || ""} ${job.country || ""} ${job.location || ""}`)) return false;
  if (params.remoteEligibility === "worldwide" &&
    !/worldwide|anywhere/i.test(`${job.remoteEligibility || ""} ${job.location || ""}`)) return false;
  if (params.salaryMin !== undefined && (job.salaryMax ?? job.salaryMin ?? -1) < params.salaryMin) return false;
  if (params.salaryMax !== undefined && (job.salaryMin ?? job.salaryMax ?? Number.MAX_SAFE_INTEGER) > params.salaryMax) return false;
  return true;
}
