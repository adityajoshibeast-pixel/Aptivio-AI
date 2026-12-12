import { safeHttpUrl } from "./http";
import type { NormalizedOpportunity, OpportunityProvider } from "./types";

export interface FilteredOpportunityJobs {
  jobs: NormalizedOpportunity[];
  skippedCount: number;
  failedCount: number;
  closedCount: number;
  failedReasons: Record<string, number>;
}

function rejectionReason(job: NormalizedOpportunity, provider: OpportunityProvider): string | null {
  if (job.provider !== provider) return "provider_mismatch";
  if (!job.externalId.trim()) return "missing_external_id";
  if (!job.title.trim()) return "missing_title";
  if (job.title.length > 300) return "title_too_long";
  if (!safeHttpUrl(job.sourceUrl)) return "unsafe_source_url";
  if (!safeHttpUrl(job.applicationUrl)) return "unsafe_application_url";
  if (!job.attributionText.trim()) return "missing_attribution";
  if (job.normalizationErrors?.length) return job.normalizationErrors[0];
  if (job.publishedAt !== null && !Number.isFinite(Date.parse(job.publishedAt))) return "invalid_published_date";
  if (job.expiresAt !== null && !Number.isFinite(Date.parse(job.expiresAt))) return "invalid_expiry_date";
  if (job.sourceStatus === "unknown") return "unknown_source_status";
  return null;
}

export function filterNormalizedJobs(
  provider: OpportunityProvider,
  jobs: NormalizedOpportunity[],
  now = Date.now()
): FilteredOpportunityJobs {
  const seen = new Set<string>();
  const result: FilteredOpportunityJobs = {
    jobs: [],
    skippedCount: 0,
    failedCount: 0,
    closedCount: 0,
    failedReasons: {},
  };

  for (const job of jobs) {
    const reason = rejectionReason(job, provider);
    if (reason) {
      result.failedCount += 1;
      result.failedReasons[reason] = (result.failedReasons[reason] || 0) + 1;
      continue;
    }

    if (job.sourceStatus === "closed") {
      result.closedCount += 1;
      result.skippedCount += 1;
      continue;
    }

    if (job.sourceStatus === "expired" || (job.expiresAt && Date.parse(job.expiresAt) <= now)) {
      result.skippedCount += 1;
      continue;
    }

    const key = `${job.provider}:${job.externalId}`;
    if (seen.has(key)) {
      result.skippedCount += 1;
      continue;
    }

    seen.add(key);
    result.jobs.push(job);
  }

  return result;
}
