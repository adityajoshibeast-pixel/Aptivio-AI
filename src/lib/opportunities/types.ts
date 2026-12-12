export type OpportunityProvider = "jobicy" | "himalayas" | "jobsforce_india";
export type SourceStatus = "active" | "closed" | "expired" | "unknown";

export interface NormalizedOpportunity {
  databaseId?: string | null;
  provider: OpportunityProvider;
  externalId: string;
  title: string;
  companyName: string | null;
  companyDisplayType: "employer" | "agency_confidential" | "unknown";
  description: string | null;
  summary: string | null;
  location: string | null;
  country: string | null;
  remoteEligibility: string | null;
  employmentType: string | null;
  experienceLevel: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  salaryPeriod: string | null;
  skills: string[];
  category: string | null;
  publishedAt: string | null;
  expiresAt: string | null;
  sourceUrl: string;
  applicationUrl: string;
  attributionText: string;
  lastVerifiedAt: string;
  sourceStatus: SourceStatus;
  timezoneRestrictions?: number[] | null;
  locationRestrictions?: string[] | null;
  normalizationErrors?: string[];
}

export type PersistedOpportunity = NormalizedOpportunity & { id: string };

export interface OpportunitySearchParams {
  keyword?: string;
  country?: string;
  city?: string;
  category?: string;
  employmentType?: string;
  remoteEligibility?: string;
  experienceLevel?: string;
  timezone?: string;
  provider?: OpportunityProvider;
  salaryMin?: number;
  salaryMax?: number;
  limit?: number;
  cursor?: string;
  sort?: "newest" | "salary" | "title";
}

export interface OpportunitySearchResult {
  jobs: NormalizedOpportunity[];
  total: number;
  hasMore: boolean;
  nextCursor: string | null;
  skippedCount?: number;
  failedCount?: number;
  failedReasons?: Record<string, number>;
  closedCount?: number;
  providerStatuses: Record<OpportunityProvider, "ok" | "unavailable" | "disabled">;
  stale: boolean;
}

export interface OpportunitySourceAdapter {
  provider: OpportunityProvider;
  search(params: OpportunitySearchParams): Promise<OpportunitySearchResult>;
  getJobDetails(externalId: string): Promise<NormalizedOpportunity | null>;
  normalize(raw: unknown): NormalizedOpportunity;
  healthCheck(): Promise<boolean>;
}
