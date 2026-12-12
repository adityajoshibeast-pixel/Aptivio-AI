import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAdmin } from "../supabase/admin";
import { opportunityAdapters } from "./adapters";
import { sanitizeExternalText } from "./sanitize";
import { safeHttpUrl } from "./http";
import type {
  NormalizedOpportunity,
  OpportunityProvider,
  OpportunitySearchResult,
  OpportunitySourceAdapter,
} from "./types";

const INGESTION_PROVIDERS = ["jobicy", "himalayas"] as const;
const MAX_PAGES_PER_PROVIDER = 10;
const UPSERT_BATCH_SIZE = 50;
const RUN_STALE_AFTER_MS = 60 * 60 * 1000;
const RETRY_ATTEMPTS = 2;
const MAX_RETRY_AFTER_MS = 120_000;

const normalizedOpportunitySchema = z.object({
  provider: z.enum(["jobicy", "himalayas"]),
  externalId: z.string().trim().min(1).max(300),
  title: z.string().trim().min(1).max(300),
  companyName: z.string().max(300).nullable(),
  companyDisplayType: z.enum(["employer", "agency_confidential", "unknown"]),
  description: z.string().max(20_000).nullable(),
  summary: z.string().max(20_000).nullable(),
  location: z.string().max(2_000).nullable(),
  country: z.string().max(500).nullable(),
  remoteEligibility: z.string().max(2_000).nullable(),
  employmentType: z.string().max(100).nullable(),
  experienceLevel: z.string().max(100).nullable(),
  salaryMin: z.number().finite().nullable(),
  salaryMax: z.number().finite().nullable(),
  salaryCurrency: z.string().max(20).nullable(),
  salaryPeriod: z.string().max(50).nullable(),
  skills: z.array(z.string().max(100)).max(100),
  category: z.string().max(200).nullable(),
  publishedAt: z.string().datetime({ offset: true }).nullable(),
  expiresAt: z.string().datetime({ offset: true }).nullable(),
  sourceUrl: z.string().url(),
  applicationUrl: z.string().url(),
  attributionText: z.string().trim().min(1).max(300),
  lastVerifiedAt: z.string().datetime({ offset: true }),
  sourceStatus: z.enum(["active", "closed", "expired", "unknown"]),
  timezoneRestrictions: z.array(z.number().finite()).nullable().optional(),
  locationRestrictions: z.array(z.string().max(200)).nullable().optional(),
});

type IngestionDatabase = SupabaseClient;
type IngestionProvider = Extract<OpportunityProvider, "jobicy" | "himalayas">;
type IngestionAdapter = Pick<OpportunitySourceAdapter, "search">;
type SourcePermission = {
  id: IngestionProvider;
  permission_status: string;
  ingestion_enabled: boolean;
};

export interface ProviderIngestionCounts {
  fetched: number;
  inserted: number;
  updated: number;
  skipped: number;
  failed: number;
  rejectedByReason: Record<string, number>;
  closed: number;
  pages: number;
}

export interface ProviderIngestionResult {
  provider: IngestionProvider;
  status: "succeeded" | "partial" | "failed" | "disabled";
  counts: ProviderIngestionCounts;
  error: string | null;
  nextCursor: string | null;
}

export interface OpportunityIngestionReport {
  locked: boolean;
  dryRun: boolean;
  providers: ProviderIngestionResult[];
}

export interface IngestionDependencies {
  supabase?: IngestionDatabase;
  adapters?: Pick<Record<IngestionProvider, IngestionAdapter>, IngestionProvider>;
  dryRun?: boolean;
  maxPages?: number;
  retryAttempts?: number;
  retryDelayMs?: number;
  pageDelayMs?: number;
  sleep?: (milliseconds: number) => Promise<void>;
  now?: () => Date;
}

declare global {
  var __aptivioOpportunityIngestionRunning: boolean | undefined;
}

function createCounts(): ProviderIngestionCounts {
  return {
    fetched: 0,
    inserted: 0,
    updated: 0,
    skipped: 0,
    failed: 0,
    rejectedByReason: {},
    closed: 0,
    pages: 0,
  };
}

function addRejectedCount(counts: ProviderIngestionCounts, reason: string, count = 1): void {
  counts.rejectedByReason[reason] = (counts.rejectedByReason[reason] || 0) + count;
}

function safeError(error: unknown): string {
  if (typeof error === "object" && error !== null && "status" in error &&
    typeof error.status === "number") {
    return `Provider request failed with HTTP ${error.status}.`;
  }
  return "Provider request failed.";
}

function retryStatus(error: unknown): number | null {
  return typeof error === "object" && error !== null && "status" in error &&
    typeof error.status === "number" ? error.status : null;
}

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function retryRequest<T>(
  operation: () => Promise<T>,
  attempts: number,
  baseDelayMs: number,
  sleep: (milliseconds: number) => Promise<void>
): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      const status = retryStatus(error);
      const transient = status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
      if (!transient || attempt >= attempts) throw error;

      const retryAfter = typeof error === "object" && error !== null &&
        "retryAfterSeconds" in error && typeof error.retryAfterSeconds === "number"
        ? error.retryAfterSeconds * 1000
        : null;
      if (retryAfter !== null && retryAfter > MAX_RETRY_AFTER_MS) throw error;
      await sleep(retryAfter ?? baseDelayMs * (2 ** attempt));
    }
  }
}

function validHttpUrl(value: string): boolean {
  return Boolean(safeHttpUrl(value));
}

function toDatabaseRow(job: NormalizedOpportunity, provider: IngestionProvider) {
  return {
    source_id: provider,
    external_id: job.externalId,
    title: sanitizeExternalText(job.title) || "",
    company_name: sanitizeExternalText(job.companyName),
    company_display_type: job.companyDisplayType,
    description: sanitizeExternalText(job.description),
    summary: sanitizeExternalText(job.summary),
    location: sanitizeExternalText(job.location),
    country: sanitizeExternalText(job.country),
    remote_eligibility: sanitizeExternalText(job.remoteEligibility),
    employment_type: sanitizeExternalText(job.employmentType),
    experience_level: sanitizeExternalText(job.experienceLevel),
    salary_min: job.salaryMin,
    salary_max: job.salaryMax,
    salary_currency: sanitizeExternalText(job.salaryCurrency),
    salary_period: sanitizeExternalText(job.salaryPeriod),
    skills: job.skills.map((skill) => sanitizeExternalText(skill)).filter((skill): skill is string => Boolean(skill)),
    category: sanitizeExternalText(job.category),
    published_at: job.publishedAt,
    expires_at: job.expiresAt,
    source_url: job.sourceUrl,
    application_url: job.applicationUrl,
    attribution_text: sanitizeExternalText(job.attributionText) || "",
    last_verified_at: job.lastVerifiedAt,
    source_status: job.sourceStatus,
    raw_provider_fields: provider === "himalayas"
      ? {
          locationRestrictions: job.locationRestrictions?.map((value) => sanitizeExternalText(value)).filter((value): value is string => Boolean(value)) ?? null,
          timezoneRestrictions: job.timezoneRestrictions ?? null,
        }
      : null,
  };
}

function parseCursor(errorSummary: unknown): string | null {
  if (typeof errorSummary !== "string") return null;
  try {
    const value: unknown = JSON.parse(errorSummary);
    if (!value || typeof value !== "object" || !("nextCursor" in value)) return null;
    return typeof value.nextCursor === "string" && value.nextCursor.length > 0 && value.nextCursor.length <= 2_000
      ? value.nextCursor
      : null;
  } catch {
    return null;
  }
}

function runSummary(
  counts: ProviderIngestionCounts,
  errors: string[],
  nextCursor: string | null,
  dryRun: boolean
): string {
  return JSON.stringify({
    counts,
    errors: errors.slice(0, 10),
    nextCursor,
    dryRun,
  }).slice(0, 8_000);
}

async function closeInterruptedRuns(
  supabase: IngestionDatabase,
  provider: IngestionProvider,
  now: Date
): Promise<void> {
  const staleBefore = new Date(now.getTime() - RUN_STALE_AFTER_MS).toISOString();
  const { data, error } = await supabase.from("opportunity_ingestion_runs")
    .select("id")
    .eq("source_id", provider)
    .eq("status", "running")
    .lt("started_at", staleBefore)
    .limit(50);
  if (error) throw new Error("Could not inspect previous ingestion runs.");

  for (const run of data || []) {
    const { error: updateError } = await supabase.from("opportunity_ingestion_runs")
      .update({
        status: "failed",
        completed_at: now.toISOString(),
        error_summary: JSON.stringify({ interrupted: true, reason: "Run exceeded the one-hour execution window." }),
      })
      .eq("id", run.id);
    if (updateError) throw new Error("Could not close an interrupted ingestion run.");
  }
}

async function getResumeCursor(
  supabase: IngestionDatabase,
  provider: IngestionProvider
): Promise<string | null> {
  const { data, error } = await supabase.from("opportunity_ingestion_runs")
    .select("error_summary")
    .eq("source_id", provider)
    .in("status", ["succeeded", "partial", "failed"])
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error("Could not load the provider pagination checkpoint.");
  return parseCursor(data?.error_summary);
}

async function recordRunStart(
  supabase: IngestionDatabase,
  provider: IngestionProvider,
  now: Date
): Promise<string> {
  const { data, error } = await supabase.from("opportunity_ingestion_runs")
    .insert({
      source_id: provider,
      started_at: now.toISOString(),
      status: "running",
      fetched_count: 0,
      upserted_count: 0,
      closed_count: 0,
    })
    .select("id")
    .single();
  if (error || !data?.id) throw new Error("Could not record the ingestion run.");
  return data.id as string;
}

async function finishRun(
  supabase: IngestionDatabase,
  runId: string,
  status: "succeeded" | "partial" | "failed",
  counts: ProviderIngestionCounts,
  errors: string[],
  nextCursor: string | null,
  now: Date,
  dryRun: boolean
): Promise<void> {
  const { error } = await supabase.from("opportunity_ingestion_runs")
    .update({
      completed_at: now.toISOString(),
      status,
      fetched_count: counts.fetched,
      upserted_count: counts.inserted + counts.updated,
      closed_count: counts.closed,
      error_summary: runSummary(counts, errors, nextCursor, dryRun),
    })
    .eq("id", runId);
  if (error) throw new Error("Could not finalize the ingestion run.");
}

async function upsertBatch(
  supabase: IngestionDatabase,
  provider: IngestionProvider,
  rows: ReturnType<typeof toDatabaseRow>[],
  counts: ProviderIngestionCounts
): Promise<string | null> {
  const externalIds = rows.map((row) => row.external_id);
  const { ids: existing, error: existingError } = await readExistingIds(supabase, provider, externalIds);
  if (existingError) {
    counts.failed += rows.length;
    return "Could not check existing opportunity records.";
  }

  const { data, error } = await supabase.from("opportunities")
    .upsert(rows, { onConflict: "source_id,external_id" })
    .select("external_id");
  if (error || !Array.isArray(data)) {
    counts.failed += rows.length;
    return "Could not upsert opportunity records.";
  }

  for (const row of data as Array<{ external_id: string }>) {
    if (existing.has(row.external_id)) counts.updated += 1;
    else counts.inserted += 1;
  }
  if (data.length !== rows.length) {
    counts.failed += rows.length - data.length;
    return "The database returned an incomplete upsert result.";
  }
  return null;
}

async function readExistingIds(
  supabase: IngestionDatabase,
  provider: IngestionProvider,
  externalIds: string[]
): Promise<{ ids: Set<string>; error: boolean }> {
  const { data: existingRows, error } = await supabase.from("opportunities")
    .select("external_id")
    .eq("source_id", provider)
    .in("external_id", externalIds);
  return {
    ids: new Set((existingRows || []).map((row: { external_id: string }) => row.external_id)),
    error: Boolean(error),
  };
}

function prepareOpportunity(
  value: NormalizedOpportunity,
  provider: IngestionProvider,
  now: Date
): NormalizedOpportunity | "skip" | null {
  const parsed = normalizedOpportunitySchema.safeParse(value);
  if (!parsed.success || parsed.data.provider !== provider) return null;
  const raw = parsed.data as NormalizedOpportunity;
  const job: NormalizedOpportunity = {
    ...raw,
    title: sanitizeExternalText(raw.title) || "",
    companyName: sanitizeExternalText(raw.companyName),
    description: sanitizeExternalText(raw.description),
    summary: sanitizeExternalText(raw.summary),
    location: sanitizeExternalText(raw.location),
    country: sanitizeExternalText(raw.country),
    remoteEligibility: sanitizeExternalText(raw.remoteEligibility),
    employmentType: sanitizeExternalText(raw.employmentType),
    experienceLevel: sanitizeExternalText(raw.experienceLevel),
    salaryCurrency: sanitizeExternalText(raw.salaryCurrency),
    salaryPeriod: sanitizeExternalText(raw.salaryPeriod),
    skills: raw.skills.map((skill) => sanitizeExternalText(skill)).filter((skill): skill is string => Boolean(skill)),
    category: sanitizeExternalText(raw.category),
    attributionText: sanitizeExternalText(raw.attributionText) || "",
    locationRestrictions: raw.locationRestrictions?.map((item) => sanitizeExternalText(item)).filter((item): item is string => Boolean(item)) ?? null,
  };
  if (!job.title) return null;
  if (!validHttpUrl(job.sourceUrl) || !validHttpUrl(job.applicationUrl)) return null;
  if (provider === "jobicy" && job.sourceUrl !== job.applicationUrl) return null;
  if (!job.attributionText.toLowerCase().includes(provider === "jobicy" ? "jobicy" : "himalayas")) return null;
  if (job.sourceStatus === "closed" || job.sourceStatus === "expired" ||
    (job.expiresAt !== null && Date.parse(job.expiresAt) <= now.getTime())) return "skip";
  if (job.sourceStatus !== "active") return null;
  return job;
}

async function ingestProvider(
  provider: IngestionProvider,
  supabase: IngestionDatabase,
  adapter: IngestionAdapter,
  options: Required<Pick<IngestionDependencies, "dryRun" | "maxPages" | "retryAttempts" | "retryDelayMs" | "pageDelayMs" | "sleep" | "now">>
): Promise<ProviderIngestionResult> {
  const counts = createCounts();
  const errors: string[] = [];
  let nextCursor: string | null = null;
  let runId: string | null = null;
  let requestFailed = false;
  const dryRun = options.dryRun;

  try {
    const { data: source, error: sourceError } = await supabase.from("opportunity_sources")
      .select("id,permission_status,ingestion_enabled")
      .eq("id", provider)
      .maybeSingle();
    if (sourceError || !source) throw new Error("Could not verify the provider source record.");

    if (source.permission_status !== "approved" || source.ingestion_enabled !== true) {
      counts.skipped += 1;
      return { provider, status: "disabled", counts, error: null, nextCursor: null };
    }

    if (!dryRun) {
      await closeInterruptedRuns(supabase, provider, options.now());
      runId = await recordRunStart(supabase, provider, options.now());
    }

    const cursor = dryRun ? null : await getResumeCursor(supabase, provider);
    nextCursor = cursor;
    const seen = new Set<string>();
    let pages = 0;
    let completed = false;

    while (pages < options.maxPages) {
      let page: OpportunitySearchResult;
      try {
        page = await retryRequest(
          () => adapter.search({
            limit: provider === "jobicy" ? 100 : 20,
            cursor: nextCursor || undefined,
          }),
          options.retryAttempts,
          options.retryDelayMs,
          options.sleep
        );
      } catch (error) {
        if (nextCursor && retryStatus(error) === 400) {
          nextCursor = null;
          try {
            page = await retryRequest(
              () => adapter.search({ limit: provider === "jobicy" ? 100 : 20 }),
              options.retryAttempts,
              options.retryDelayMs,
              options.sleep
            );
          } catch (restartError) {
            counts.failed += 1;
            errors.push(safeError(restartError));
            requestFailed = true;
            break;
          }
        } else {
          counts.failed += 1;
          errors.push(safeError(error));
          requestFailed = true;
          break;
        }
      }

      if (!Array.isArray(page.jobs)) {
        counts.failed += 1;
        errors.push("Provider returned an invalid jobs list.");
        requestFailed = true;
        break;
      }

      pages += 1;
      counts.pages = pages;
      counts.fetched += page.jobs.length + (page.skippedCount || 0) + (page.failedCount || 0);
      counts.skipped += page.skippedCount || 0;
      counts.failed += page.failedCount || 0;
      const categorizedFailures = Object.entries(page.failedReasons || {});
      for (const [reason, count] of categorizedFailures) addRejectedCount(counts, reason, count);
      const unclassifiedFailures = Math.max(
        (page.failedCount || 0) - categorizedFailures.reduce((total, [, count]) => total + count, 0),
        0
      );
      if (unclassifiedFailures) addRejectedCount(counts, "unclassified_adapter_validation", unclassifiedFailures);
      counts.closed += page.closedCount || 0;
      const requestCursor = nextCursor;
      const rows: ReturnType<typeof toDatabaseRow>[] = [];

      for (const value of page.jobs) {
        const job = prepareOpportunity(value, provider, options.now());
        if (job === "skip") {
          counts.skipped += 1;
          continue;
        }
        if (!job) {
          counts.failed += 1;
          addRejectedCount(counts, "invalid_normalized_record");
          continue;
        }
        if (seen.has(job.externalId)) {
          counts.skipped += 1;
          continue;
        }
        seen.add(job.externalId);
        rows.push(toDatabaseRow(job, provider));
      }

      if (!dryRun) {
        let writeFailed = false;
        for (let index = 0; index < rows.length; index += UPSERT_BATCH_SIZE) {
          const error = await upsertBatch(
            supabase,
            provider,
            rows.slice(index, index + UPSERT_BATCH_SIZE),
            counts
          );
          if (error) {
            errors.push(error);
            writeFailed = true;
          }
        }
        if (writeFailed) {
          nextCursor = requestCursor;
          requestFailed = true;
          break;
        }
      } else {
        for (let index = 0; index < rows.length; index += UPSERT_BATCH_SIZE) {
          const batch = rows.slice(index, index + UPSERT_BATCH_SIZE);
          const existingResult = await readExistingIds(
            supabase,
            provider,
            batch.map((row) => row.external_id)
          );
          if (existingResult.error) {
            counts.failed += batch.length;
            errors.push("Could not check existing opportunity records.");
          } else {
            for (const row of batch) {
              if (existingResult.ids.has(row.external_id)) counts.updated += 1;
              else counts.inserted += 1;
            }
          }
        }
      }

      if (!page.hasMore) {
        nextCursor = null;
        completed = true;
        break;
      }
      if (!page.nextCursor || page.nextCursor.length > 2_000) {
        counts.failed += 1;
        errors.push("Provider pagination returned an invalid continuation cursor.");
        requestFailed = true;
        break;
      }
      nextCursor = page.nextCursor;
      if (pages < options.maxPages && options.pageDelayMs > 0) {
        await options.sleep(options.pageDelayMs);
      }
    }

    const reachedPageLimit = !completed && pages >= options.maxPages && nextCursor !== null;
    const status = requestFailed && counts.inserted + counts.updated === 0
      ? "failed"
      : requestFailed || counts.failed > 0 || errors.length > 0 || reachedPageLimit ? "partial" : "succeeded";
    if (runId) {
      await finishRun(supabase, runId, status, counts, errors, completed ? null : nextCursor, options.now(), dryRun);
    }
    return {
      provider,
      status,
      counts,
      error: errors.length ? errors.join(" ").slice(0, 500) : null,
      nextCursor: completed ? null : nextCursor,
    };
  } catch (error) {
    counts.failed += 1;
    const message = safeError(error);
    if (runId) {
      try {
        await finishRun(supabase, runId, "failed", counts, [message], nextCursor, options.now(), dryRun);
      } catch {
        return { provider, status: "failed", counts, error: "Run failed and could not be finalized.", nextCursor };
      }
    }
    return { provider, status: "failed", counts, error: message, nextCursor };
  }
}

async function loadSourcePermissions(
  supabase: IngestionDatabase
): Promise<Set<IngestionProvider>> {
  const { data, error } = await supabase.from("opportunity_sources")
    .select("id,permission_status,ingestion_enabled")
    .in("id", [...INGESTION_PROVIDERS]);
  if (error || !Array.isArray(data)) {
    throw new Error("Could not verify the provider source records.");
  }

  const sources = new Map(
    (data as SourcePermission[]).map((source) => [source.id, source])
  );
  if (INGESTION_PROVIDERS.some((provider) => !sources.has(provider))) {
    throw new Error("Could not verify the provider source records.");
  }
  return new Set(INGESTION_PROVIDERS.filter((provider) => {
    const source = sources.get(provider);
    return source?.permission_status === "approved" && source.ingestion_enabled === true;
  }));
}

export async function runOpportunityIngestion(
  dependencies: IngestionDependencies = {}
): Promise<OpportunityIngestionReport> {
  if (globalThis.__aptivioOpportunityIngestionRunning) {
    return { locked: true, dryRun: dependencies.dryRun !== false, providers: [] };
  }
  const dryRun = dependencies.dryRun !== false;
  if (!dryRun && process.env.OPPORTUNITY_INGESTION_WRITE_ENABLED !== "true") {
    throw new Error("Write execution is disabled. Set OPPORTUNITY_INGESTION_WRITE_ENABLED=true explicitly.");
  }

  globalThis.__aptivioOpportunityIngestionRunning = true;
  let lockOwnerToken: string | null = null;
  let supabase: IngestionDatabase | null = null;
  try {
    const client = dependencies.supabase || getSupabaseAdmin();
    supabase = client;
    const adapters = dependencies.adapters || {
      jobicy: opportunityAdapters.jobicy,
      himalayas: opportunityAdapters.himalayas,
    };
    const options = {
      dryRun,
      maxPages: Math.min(Math.max(dependencies.maxPages ?? MAX_PAGES_PER_PROVIDER, 1), 100),
      retryAttempts: Math.min(Math.max(dependencies.retryAttempts ?? RETRY_ATTEMPTS, 0), 5),
      retryDelayMs: Math.max(dependencies.retryDelayMs ?? 1_000, 0),
      pageDelayMs: Math.max(dependencies.pageDelayMs ?? 1_000, 0),
      sleep: dependencies.sleep || wait,
      now: dependencies.now || (() => new Date()),
    };
    const enabledProviders = await loadSourcePermissions(client);
    if (!dryRun && enabledProviders.size > 0) {
      const ownerToken = randomUUID();
      const { data, error } = await client.rpc(
        "try_acquire_opportunity_ingestion_lock",
        { p_owner_token: ownerToken }
      );
      if (error) throw new Error("Could not acquire the cross-host ingestion lock.");
      if (data !== true) return { locked: true, dryRun, providers: [] };
      lockOwnerToken = ownerToken;
    }

    const providers = await Promise.all(INGESTION_PROVIDERS.map((provider) =>
      ingestProvider(provider, client, adapters[provider], options)
    ));
    return { locked: false, dryRun, providers };
  } finally {
    try {
      if (lockOwnerToken && supabase) {
        const { data, error } = await supabase.rpc(
          "release_opportunity_ingestion_lock",
          { p_owner_token: lockOwnerToken }
        );
        if (error || data !== true) {
          throw new Error("Could not release the cross-host ingestion lock.");
        }
      }
    } finally {
      globalThis.__aptivioOpportunityIngestionRunning = false;
    }
  }
}

export function summarizeIngestionReport(report: OpportunityIngestionReport): string {
  if (report.locked) return "Ingestion skipped: another run is already active.";
  const prefix = report.dryRun ? "DRY RUN - " : "";
  return report.providers.map(({ provider, status, counts, error, nextCursor }) => {
    const rejectionSummary = Object.entries(counts.rejectedByReason)
      .map(([reason, count]) => `${reason}:${count}`)
      .join(",");
    const errorSummary = error ? `; error=${error}` : "";
    return `${prefix}${provider}: ${status}; fetched=${counts.fetched}, pages=${counts.pages}, inserted=${counts.inserted}, updated=${counts.updated}, skipped=${counts.skipped}, failed=${counts.failed}, continuation=${Boolean(nextCursor)}, rejectionReasons=${rejectionSummary || "none"}${errorSummary}`;
  }
  ).join("\n");
}
