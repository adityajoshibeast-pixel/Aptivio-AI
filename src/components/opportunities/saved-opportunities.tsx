"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, Bookmark, Loader2 } from "lucide-react";
import { ApiError, authorizedFetch } from "@/lib/api-client";
import type { PersistedOpportunity } from "@/lib/opportunities/types";
import { Button } from "@/components/ui/button";
import { OpportunityCard } from "@/components/opportunities/opportunity-card";

interface SavedOpportunityEntry {
  savedId: string;
  opportunityId: string;
  savedAt: string;
  status: "saved";
  opportunity: PersistedOpportunity | null;
  unavailableTitle: string | null;
}

interface SavedOpportunitiesResponse {
  savedOpportunities: SavedOpportunityEntry[];
  total: number;
  hasMore: boolean;
}

const PAGE_SIZE = 20;

export function SavedOpportunities() {
  const [entries, setEntries] = useState<SavedOpportunityEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadPage = useCallback(async (offset: number, append: boolean) => {
    setError(null);
    if (append) setLoadingMore(true);
    else setLoading(true);
    try {
      const query = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(offset) });
      const result = await authorizedFetch<SavedOpportunitiesResponse>(`/api/opportunities/saved?${query}`);
      setEntries((current) => append ? [...current, ...result.savedOpportunities] : result.savedOpportunities);
      setTotal(result.total);
      setHasMore(result.hasMore);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to load saved opportunities.");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    void loadPage(0, false);
  }, [loadPage]);

  const removeSaved = useCallback(async (opportunityId: string) => {
    setRemovingId(opportunityId);
    setError(null);
    try {
      await authorizedFetch(`/api/opportunities/${opportunityId}/save`, { method: "DELETE" });
      setEntries((current) => current.filter((entry) => entry.opportunityId !== opportunityId));
      setTotal((current) => Math.max(0, current - 1));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to remove this saved opportunity.");
    } finally {
      setRemovingId(null);
    }
  }, []);

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Button asChild variant="ghost" className="-ml-3 mb-2">
            <Link href="/dashboard/opportunities"><ArrowLeft className="h-4 w-4" /> Opportunity Radar</Link>
          </Button>
          <h1 className="text-2xl font-bold text-[#172554]">Saved opportunities</h1>
          <p className="mt-1 text-sm text-slate-500">{total} saved {total === 1 ? "opportunity" : "opportunities"}</p>
        </div>
      </header>

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      {loading ? (
        <div className="flex min-h-48 items-center justify-center text-sm text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading saved opportunities...
        </div>
      ) : entries.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <Bookmark className="mx-auto h-8 w-8 text-slate-300" />
          <h2 className="mt-3 font-semibold text-[#172554]">No saved opportunities yet</h2>
          <p className="mt-1 text-sm text-slate-500">Save a listing in Opportunity Radar to keep it here.</p>
          <Button asChild className="mt-4"><Link href="/dashboard/opportunities">Browse opportunities</Link></Button>
        </div>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {entries.map((entry) => entry.opportunity ? (
              <OpportunityCard
                key={entry.savedId}
                opportunity={entry.opportunity}
                saved
                saving={removingId === entry.opportunityId}
                onToggleSave={() => void removeSaved(entry.opportunityId)}
              />
            ) : (
              <div key={entry.savedId} className="flex min-h-44 flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
                <div>
                  <p className="text-sm font-semibold text-[#172554]">
                    {entry.unavailableTitle || "Opportunity no longer available"}
                  </p>
                  <p className="mt-2 text-sm text-slate-500">
                    This listing has expired or is no longer available from its approved source.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-4 self-start"
                  disabled={removingId === entry.opportunityId}
                  onClick={() => void removeSaved(entry.opportunityId)}
                >
                  {removingId === entry.opportunityId && <Loader2 className="h-4 w-4 animate-spin" />}
                  Remove saved item
                </Button>
              </div>
            ))}
          </div>
          {hasMore && (
            <div className="flex justify-center">
              <Button
                type="button"
                variant="outline"
                onClick={() => void loadPage(entries.length, true)}
                disabled={loadingMore}
              >
                {loadingMore && <Loader2 className="h-4 w-4 animate-spin" />}
                Load more
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
