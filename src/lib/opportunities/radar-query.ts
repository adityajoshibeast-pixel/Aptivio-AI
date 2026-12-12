import type { NormalizedOpportunity } from "./types";

export type OpportunitySort = "newest" | "salary" | "title";

export interface RadarFilterState {
  keyword: string;
  provider: string;
  country: string;
  category: string;
  employmentType: string;
  remoteEligibility: string;
  experienceLevel: string;
  sort: OpportunitySort;
}

export const DEFAULT_RADAR_FILTERS: RadarFilterState = {
  keyword: "",
  provider: "",
  country: "India",
  category: "",
  employmentType: "",
  remoteEligibility: "",
  experienceLevel: "",
  sort: "newest",
};

/**
 * Builds the query string for GET /api/opportunities. Empty filters are
 * omitted so the API applies its own defaults; the cursor is only sent when
 * a previous page returned a continuation token.
 */
export function buildOpportunitySearchParams(
  filters: RadarFilterState,
  cursor?: string | null
): URLSearchParams {
  const params = new URLSearchParams();
  const trimmedKeyword = filters.keyword.trim();
  const trimmedCountry = filters.country.trim();
  const trimmedCategory = filters.category.trim();
  const trimmedExperience = filters.experienceLevel.trim();
  if (trimmedKeyword) params.set("keyword", trimmedKeyword);
  if (filters.provider) params.set("provider", filters.provider);
  if (trimmedCountry) params.set("country", trimmedCountry);
  if (trimmedCategory) params.set("category", trimmedCategory);
  if (filters.employmentType) params.set("employmentType", filters.employmentType);
  if (filters.remoteEligibility) params.set("remoteEligibility", filters.remoteEligibility);
  if (trimmedExperience) params.set("experienceLevel", trimmedExperience);
  if (cursor) params.set("cursor", cursor);
  params.set("sort", filters.sort);
  return params;
}

/**
 * Appends a page of listings to the ones already on screen, keeping the
 * first occurrence of each provider listing.
 */
export function mergeOpportunityPages(
  current: NormalizedOpportunity[],
  incoming: NormalizedOpportunity[]
): NormalizedOpportunity[] {
  const seen = new Set<string>();
  const merged: NormalizedOpportunity[] = [];
  for (const job of [...current, ...incoming]) {
    const key = `${job.provider}:${job.externalId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(job);
  }
  return merged;
}

/** Unions saved-opportunity IDs across pages without losing earlier ones. */
export function mergeSavedIds(
  current: Iterable<string>,
  incoming: Iterable<string>
): Set<string> {
  const merged = new Set(current);
  for (const id of incoming) merged.add(id);
  return merged;
}
