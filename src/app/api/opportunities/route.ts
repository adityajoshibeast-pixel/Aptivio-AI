import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthVerificationError, verifyFirebaseToken } from "@/lib/server/verify-firebase-token";
import { opportunityAdapters } from "@/lib/opportunities/adapters";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { readOpportunityCache, writeOpportunityCache } from "@/lib/opportunities/cache";
import { matchesOpportunityFilters } from "@/lib/opportunities/matches-filters";
import type { NormalizedOpportunity, OpportunityProvider, OpportunitySearchParams, OpportunitySearchResult } from "@/lib/opportunities/types";

const querySchema = z.object({
  keyword: z.string().trim().min(1).max(140).optional(),
  country: z.string().trim().max(80).optional(),
  city: z.string().trim().max(80).optional(),
  category: z.string().trim().max(80).optional(),
  employmentType: z.string().trim().max(40).optional(),
  remoteEligibility: z.string().trim().max(80).optional(),
  experienceLevel: z.string().trim().max(40).optional(),
  timezone: z.string().trim().max(20).optional(),
  provider: z.enum(["jobicy", "himalayas"]).optional(),
  salaryMin: z.coerce.number().int().min(0).optional(),
  salaryMax: z.coerce.number().int().min(0).optional(),
  limit: z.coerce.number().int().min(1).max(20).default(20),
  cursor: z.string().trim().max(500).optional(),
  sort: z.enum(["newest", "salary", "title"]).default("newest"),
}).refine((value) => value.salaryMin === undefined || value.salaryMax === undefined || value.salaryMin <= value.salaryMax);

type ProviderCursorState = Partial<Record<OpportunityProvider, string | null>>;

function decodeCursor(cursor: string): ProviderCursorState | null {
  try {
    const value: unknown = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const input = value as Record<string, unknown>;
    if (input.version !== 1 || !input.cursors || typeof input.cursors !== "object") return null;
    const cursors = input.cursors as Record<string, unknown>;
    const result: ProviderCursorState = {};
    for (const [provider, token] of Object.entries(cursors)) {
      if (!["jobicy", "himalayas"].includes(provider)) return null;
      if (token !== null && typeof token !== "string") return null;
      result[provider as OpportunityProvider] = token;
    }
    return result;
  } catch {
    return null;
  }
}

function encodeCursor(cursors: ProviderCursorState): string {
  return Buffer.from(JSON.stringify({ version: 1, cursors })).toString("base64url");
}

export async function GET(request: NextRequest) {
  try {
    await verifyFirebaseToken(request);
    const parsed = querySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid opportunity filters." }, { status: 400 });
    }
    const params: OpportunitySearchParams = parsed.data;
    if (params.cursor && !params.provider && !decodeCursor(params.cursor)) {
      return NextResponse.json({ error: "Invalid opportunity cursor." }, { status: 400 });
    }
    const cursorState = params.cursor
      ? params.provider ? { [params.provider]: params.cursor } : decodeCursor(params.cursor) || {}
      : {};
    const cacheKey = `opportunities:${JSON.stringify(params)}`;
    const cached = readOpportunityCache<OpportunitySearchResult>(cacheKey);
    if (cached) return NextResponse.json({ ...cached, cached: true });

    const enabledProviders: OpportunityProvider[] = params.provider
      ? [params.provider]
      : ["jobicy", "himalayas"];

    const activeProviders = enabledProviders.filter((provider) =>
      !Object.prototype.hasOwnProperty.call(cursorState, provider) || cursorState[provider] !== null
    );
    const results = await Promise.allSettled(activeProviders.map((provider) => {
      const providerParams = {
        ...params,
        cursor: params.provider ? params.cursor : cursorState[provider] || undefined,
      };
      return opportunityAdapters[provider].search(providerParams);
    }));
    const providerStatuses: OpportunitySearchResult["providerStatuses"] = {
      jobicy: "disabled",
      himalayas: "disabled",
      jobsforce_india: "disabled",
    };
    const jobs: NormalizedOpportunity[] = [];
    let hasMore = false;
    const nextCursors: ProviderCursorState = { ...cursorState };
    let stale = false;
    results.forEach((result, index) => {
      const provider = activeProviders[index];
      if (result.status === "fulfilled") {
        jobs.push(...result.value.jobs);
        providerStatuses[provider] = result.value.providerStatuses[provider];
        nextCursors[provider] = result.value.hasMore ? result.value.nextCursor : null;
      } else {
        providerStatuses[provider] = "unavailable";
        nextCursors[provider] = cursorState[provider] || "";
        stale = true;
      }
    });
    for (const provider of enabledProviders) {
      if (!activeProviders.includes(provider)) providerStatuses[provider] = "ok";
    }

    const deduplicated = new Map<string, NormalizedOpportunity>();
    for (const job of jobs) {
      if (!matchesOpportunityFilters(job, params)) continue;
      deduplicated.set(`${job.provider}:${job.externalId}`, job);
    }
    const filteredJobs = [...deduplicated.values()];
    const nextCursor = params.provider
      ? typeof nextCursors[params.provider] === "string" ? nextCursors[params.provider] ?? null : null
      : Object.values(nextCursors).some((cursor) => typeof cursor === "string")
        ? encodeCursor(nextCursors)
        : null;
    hasMore = nextCursor !== null;

    if (params.sort === "title") filteredJobs.sort((a, b) => a.title.localeCompare(b.title));
    if (params.sort === "salary") {
      filteredJobs.sort((a, b) => (b.salaryMax ?? b.salaryMin ?? 0) - (a.salaryMax ?? a.salaryMin ?? 0));
    }
    const databaseIds = new Map<string, string>();
    const externalIds = [...new Set(filteredJobs.map((job) => job.externalId))];
    if (externalIds.length > 0) {
      const { data: storedRows, error: storedError } = await getSupabaseAdmin()
        .from("opportunities")
        .select("id,source_id,external_id,source_status,expires_at")
        .in("source_id", ["jobicy", "himalayas"])
        .in("external_id", externalIds)
        .eq("source_status", "active");
      if (storedError) {
        return NextResponse.json({ error: "Could not resolve saved opportunity records." }, { status: 500 });
      }
      const now = Date.now();
      for (const row of storedRows || []) {
        const provider = row.source_id;
        const externalId = row.external_id;
        const expiry = row.expires_at === null ? null : Date.parse(String(row.expires_at));
        if ((provider === "jobicy" || provider === "himalayas") &&
          typeof externalId === "string" &&
          (expiry === null || (Number.isFinite(expiry) && expiry > now))) {
          databaseIds.set(`${provider}:${externalId}`, String(row.id));
        }
      }
    }
    const response: OpportunitySearchResult & { cached: boolean } = {
      jobs: filteredJobs.slice(0, params.limit).map((job) => ({
        ...job,
        databaseId: databaseIds.get(`${job.provider}:${job.externalId}`) || null,
      })),
      total: filteredJobs.length,
      hasMore,
      nextCursor,
      providerStatuses,
      stale,
      cached: false,
    };
    writeOpportunityCache(cacheKey, response, 300);
    return NextResponse.json(response);
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Unexpected error loading opportunities." }, { status: 500 });
  }
}
