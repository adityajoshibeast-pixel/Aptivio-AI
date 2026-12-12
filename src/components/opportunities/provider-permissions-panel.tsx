"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Loader2, ShieldCheck } from "lucide-react";
import { ApiError, authorizedFetch } from "@/lib/api-client";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

interface SourceStatusItem {
  id: string;
  name: string;
  status: "active" | "disabled";
  attributionText: string;
  permissions: string;
}

interface SourcesResponse {
  sources: SourceStatusItem[];
}

export function ProviderPermissionsPanel() {
  const [sources, setSources] = useState<SourceStatusItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await authorizedFetch<SourcesResponse>("/api/opportunities/sources");
      setSources(result.sources);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to load provider permissions.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Card className="min-w-0 overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-sm">
      <CardContent className="space-y-3 p-4">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-[#172554]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
          Data sources &amp; permissions
        </h2>

        {loading ? (
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Checking provider status...
          </div>
        ) : error ? (
          <div role="alert" className="flex items-center gap-2 text-xs text-red-700">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">{error}</span>
            <button type="button" className="shrink-0 font-medium underline" onClick={() => void load()}>
              Retry
            </button>
          </div>
        ) : (
          <div className="grid min-w-0 gap-2.5 md:grid-cols-3">
            {sources.map((source) => (
              <div
                key={source.id}
                className="flex min-w-0 flex-col justify-between gap-2 rounded-lg border border-slate-200/80 bg-slate-50/70 p-3 text-xs"
              >
                <div className="flex min-w-0 items-start justify-between gap-2">
                  <p className="truncate font-semibold text-[#172554]">{source.name}</p>
                  <Badge
                    variant={source.status === "active" ? "success" : "secondary"}
                    className="shrink-0 px-2 py-0.5 text-[10px]"
                  >
                    {source.status === "active" ? "Active" : "Disabled"}
                  </Badge>
                </div>
                <p className="text-[11px] leading-relaxed text-slate-500 break-words [overflow-wrap:anywhere]">
                  {source.permissions}
                </p>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
