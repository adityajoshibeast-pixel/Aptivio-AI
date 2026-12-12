import { safeHttpUrl } from "./http";
import type { NormalizedOpportunity } from "./types";

export type TrackedWorkArrangement = "Remote" | "Hybrid" | "On-site" | "Not specified";
export type TrackedEmploymentType = "Full-time" | "Part-time" | "Internship" | "Apprenticeship" | "Other";

export interface TrackedApplicationDraft {
  companyName: string;
  roleTitle: string;
  opportunityUrl: string | null;
  jobDescription: string | null;
  location: string | null;
  workArrangement: TrackedWorkArrangement;
  employmentType: TrackedEmploymentType | null;
  applicationStatus: "saved";
}

const MAX_COMPANY_LENGTH = 160;
const MAX_ROLE_LENGTH = 160;
const MAX_DESCRIPTION_LENGTH = 12_000;
const MAX_LOCATION_LENGTH = 200;

function cleanText(value: string | null | undefined, max: number): string {
  const normalized = (value || "").replace(/\s+/g, " ").trim();
  return normalized.slice(0, max);
}

function safeOpportunityUrl(value: string): string | null {
  const safe = safeHttpUrl(value);
  if (!safe) return null;
  const parsed = new URL(safe);
  return parsed.username || parsed.password ? null : safe;
}

export function mapTrackedEmploymentType(value: string | null): TrackedEmploymentType | null {
  if (!value) return null;
  const normalized = value.toLowerCase();
  if (/intern/.test(normalized)) return "Internship";
  if (/apprentice/.test(normalized)) return "Apprenticeship";
  if (/part[-\s]?time/.test(normalized)) return "Part-time";
  if (/full[-\s]?time/.test(normalized)) return "Full-time";
  if (/contract|freelance|temporary|seasonal|other/.test(normalized)) return "Other";
  return null;
}

export function mapTrackedWorkArrangement(job: NormalizedOpportunity): TrackedWorkArrangement {
  const haystack = `${job.remoteEligibility || ""} ${job.location || ""}`;
  if (/hybrid/i.test(haystack)) return "Hybrid";
  if (/remote|work from home|worldwide|anywhere/i.test(haystack)) return "Remote";
  if (/on[-\s]?site|in[-\s]?office/i.test(haystack)) return "On-site";
  return "Not specified";
}

export function trackedCompanyName(job: NormalizedOpportunity): string {
  if (job.companyDisplayType === "agency_confidential") return "Confidential employer";
  return cleanText(job.companyName, MAX_COMPANY_LENGTH) || "Employer not provided";
}

/**
 * Builds the Application Tracker payload for one opportunity. This runs only
 * after an explicit user action; nothing is submitted to the source provider.
 */
export function buildTrackedApplicationDraft(job: NormalizedOpportunity): TrackedApplicationDraft {
  const description = cleanText(job.description || job.summary, MAX_DESCRIPTION_LENGTH);
  return {
    companyName: trackedCompanyName(job),
    roleTitle: cleanText(job.title, MAX_ROLE_LENGTH) || "Untitled role",
    opportunityUrl: safeOpportunityUrl(job.sourceUrl),
    jobDescription: description || null,
    location: cleanText(job.location, MAX_LOCATION_LENGTH) || null,
    workArrangement: mapTrackedWorkArrangement(job),
    employmentType: mapTrackedEmploymentType(job.employmentType),
    applicationStatus: "saved",
  };
}
