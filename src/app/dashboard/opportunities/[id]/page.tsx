"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { AlertCircle, ArrowLeft, Loader2 } from "lucide-react";
import { ApiError, authorizedFetch } from "@/lib/api-client";
import type { NormalizedOpportunity, PersistedOpportunity } from "@/lib/opportunities/types";
import { buildTrackedApplicationDraft } from "@/lib/opportunities/track-application";
import type { ApplicationRecord } from "@/types";
import { Button } from "@/components/ui/button";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { OpportunityCard } from "@/components/opportunities/opportunity-card";
import { useAuth } from "@/hooks/useAuth";

interface SavedStatusResponse {
  savedIds: string[];
}

interface CreateApplicationResponse {
  application: ApplicationRecord;
}

export default function OpportunityDetailPage() {
  const params = useParams<{ id: string }>();
  const { user, loading: authLoading } = useAuth();
  const rawId = typeof params.id === "string" ? params.id : "";
  // Next.js may hand back either a decoded or an encoded route segment; decode
  // defensively so both UUID and `provider:externalId` lookups are reliable.
  let id = rawId;
  try {
    id = decodeURIComponent(rawId);
  } catch {
    id = rawId;
  }
  const authReady = !authLoading && Boolean(user);
  const [opportunity, setOpportunity] = useState<PersistedOpportunity | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [tracking, setTracking] = useState(false);
  const [trackedApplication, setTrackedApplication] = useState<ApplicationRecord | null>(null);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (!authReady) return;
    let active = true;
    async function load() {
      if (!id) {
        setError("Invalid opportunity ID.");
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const detail = await authorizedFetch<{ opportunity: PersistedOpportunity }>(
          `/api/opportunities/${encodeURIComponent(id)}`
        );
        if (!active) return;
        setOpportunity(detail.opportunity);
        // Saved status is keyed by the persisted UUID; live provider listings
        // have no database row yet, so skip the lookup for composite IDs.
        const databaseId = detail.opportunity.databaseId;
        if (databaseId) {
          try {
            const savedStatus = await authorizedFetch<SavedStatusResponse>(
              `/api/opportunities/saved?ids=${encodeURIComponent(databaseId)}`
            );
            if (active) setSaved(savedStatus.savedIds.includes(databaseId));
          } catch {
            if (active) setSaved(false);
          }
        } else {
          setSaved(false);
        }
      } catch (err) {
        if (!active) return;
        setOpportunity(null);
        setError(err instanceof ApiError ? err.message : "Unable to load this opportunity.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [authReady, id, retryCount]);

  const toggleSaved = useCallback(async (job: NormalizedOpportunity) => {
    const databaseId = job.databaseId;
    if (!databaseId) return;
    setSaving(true);
    setError(null);
    try {
      await authorizedFetch(`/api/opportunities/${databaseId}/save`, {
        method: saved ? "DELETE" : "POST",
      });
      setSaved(!saved);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to update saved opportunity.");
    } finally {
      setSaving(false);
    }
  }, [saved]);

  const addToTracker = useCallback(async () => {
    if (!opportunity) return;
    setTracking(true);
    setTrackError(null);
    try {
      const draft = buildTrackedApplicationDraft(opportunity);
      const result = await authorizedFetch<CreateApplicationResponse>("/api/applications", {
        method: "POST",
        body: JSON.stringify(draft),
      });
      setTrackedApplication(result.application);
    } catch (err) {
      setTrackError(err instanceof ApiError ? err.message : "Unable to add this opportunity to the Application Tracker.");
    } finally {
      setTracking(false);
    }
  }, [opportunity]);

  return (
    <ProtectedRoute>
      <DashboardShell>
        <div className="space-y-5">
          <Button asChild variant="ghost" className="-ml-3">
            <Link href="/dashboard/opportunities"><ArrowLeft className="h-4 w-4" /> Opportunity Radar</Link>
          </Button>
          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
              {!loading && !opportunity && (
                <button type="button" className="ml-auto underline" onClick={() => setRetryCount((count) => count + 1)}>Try again</button>
              )}
            </div>
          )}
          {loading ? (
            <div className="flex min-h-48 items-center justify-center text-sm text-slate-500">
              <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading opportunity...
            </div>
          ) : opportunity ? (
            <div className="space-y-4">
              <OpportunityCard
                opportunity={opportunity}
                saved={saved}
                saving={saving}
                onToggleSave={() => void toggleSaved(opportunity)}
                showDetails
              />
              <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-[#172554]">Track this application</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Adds a saved entry to your Application Tracker. Nothing is sent to the source provider.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {trackedApplication ? (
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/dashboard/applications/${trackedApplication.id}`}>Open in Application Tracker</Link>
                    </Button>
                  ) : (
                    <Button type="button" size="sm" onClick={() => void addToTracker()} disabled={tracking}>
                      {tracking && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      Add to Application Tracker
                    </Button>
                  )}
                </div>
              </div>
              {trackError && (
                <div role="alert" className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {trackError}
                </div>
              )}
            </div>
          ) : !error ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
              This opportunity has expired or is no longer available.
            </div>
          ) : null}
        </div>
      </DashboardShell>
    </ProtectedRoute>
  );
}
