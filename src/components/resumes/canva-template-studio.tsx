"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileText,
  ImageOff,
  Link2,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  Unlink2,
  Wand2,
} from "lucide-react";
import { authorizedFetch, ApiError } from "@/lib/api-client";
import { getFirebaseAuth } from "@/lib/firebase";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  CANVA_CANONICAL_FIELDS,
  CANVA_CANONICAL_FIELD_LABELS,
} from "@/lib/canva/types";

interface CanvaDesignSummary {
  resumeId: string;
  brandTemplateId: string;
  brandTemplateTitle: string | null;
  jobId: string;
  status: "in_progress" | "success" | "failed";
  designId: string | null;
  editUrl: string | null;
  viewUrl: string | null;
  exportId: string | null;
  exportStatus: "in_progress" | "success" | "failed" | null;
  exportCompletedAt: string | null;
  errorMessage: string | null;
  updatedAt: string;
}

interface CanvaStatusResponse {
  configured: boolean;
  missingEnvVars: string[];
  connected: boolean;
  tokenExpired: boolean;
  connectedAt: string | null;
  persistenceMode: string;
  design: CanvaDesignSummary | null;
}

interface StarterTemplate {
  id: string;
  title: string;
  category: string;
  description: string;
  previewPath: string;
  expectedFields: string[];
  kind: "brand_template" | "design";
  canvaId: string | null;
  useTemplateUrl: string | null;
  configured: boolean;
}

interface TemplateListItem {
  id: string;
  title: string;
  thumbnail: { url: string; width: number | null; height: number | null } | null;
  viewUrl: string | null;
  designTypes: string[];
  updatedAt: number | null;
}

interface TemplatesResponse {
  configured: boolean;
  missingEnvVars: string[];
  connected: boolean;
  capabilities: string[] | null;
  catalogStatus: {
    configured: boolean;
    configuredCount: number;
    totalCount: number;
    error: string | null;
  };
  starters: StarterTemplate[];
  items: TemplateListItem[];
  continuation: string | null;
  datasetFilter: string;
  brandTemplatesError: string | null;
}

interface MappingResponse {
  templateId: string;
  source: "brand_template" | "design";
  valid: boolean;
  mappedFields: string[];
  missingTemplateFields: string[];
  mismatchedFieldTypes: Array<{
    field: string;
    expectedType: "text";
    actualType: string;
  }>;
  datasetFields: Array<{ name: string; type: string }>;
  fieldMap: Record<string, string>;
  unmappedDatasetFields: string[];
  emptyFields: string[];
  coverage: number;
  previewData: Record<string, { type: "text"; text: string }>;
  warnings: string[];
}

interface DetectResponse extends Omit<MappingResponse, "templateId" | "source"> {
  designId: string;
  sourceDesignId: string;
  copied: boolean;
  title: string | null;
}

interface SelectedTemplate {
  source: "preset" | "brand_template" | "design";
  templateId: string;
  presetId?: string;
  title: string;
  previewUrl: string | null;
  kind: "brand_template" | "design";
}

interface JobResponse {
  job: {
    id: string;
    status: "in_progress" | "success" | "failed";
    error?: { message?: string };
    result?: { design?: { id?: string; urls?: { edit_url?: string } } };
  };
}

interface CanvaTemplateStudioProps {
  resumeId?: string;
  resumeTitle: string;
}

function formatStatus(value: string): string {
  return value.replace(/_/g, " ");
}

export function CanvaTemplateStudio({
  resumeId,
  resumeTitle,
}: CanvaTemplateStudioProps) {
  const [status, setStatus] = useState<CanvaStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [templatesData, setTemplatesData] = useState<TemplatesResponse | null>(
    null
  );
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const searchQueryRef = useRef("");
  const [tab, setTab] = useState<"starters" | "mine" | "design">("starters");
  const [category, setCategory] = useState("All");
  const [brokenThumbnails, setBrokenThumbnails] = useState<Set<string>>(
    () => new Set()
  );

  const [selection, setSelection] = useState<SelectedTemplate | null>(null);
  const [mapping, setMapping] = useState<MappingResponse | null>(null);
  const [overrides, setOverrides] = useState<Record<string, string | null>>({});

  const [designInput, setDesignInput] = useState("");
  const [copyDesign, setCopyDesign] = useState(false);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const query = resumeId
        ? `?resumeId=${encodeURIComponent(resumeId)}`
        : "";
      const data = await authorizedFetch<CanvaStatusResponse>(
        `/api/canva/status${query}`
      );
      setStatus(data);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to load Canva status."
      );
    } finally {
      setLoading(false);
    }
  }, [resumeId]);

  const fetchTemplates = useCallback(
    async (opts?: {
      append?: boolean;
      continuation?: string | null;
      query?: string;
    }) => {
      setLoadingTemplates(true);
      setError("");
      try {
        const params = new URLSearchParams();
        params.set("dataset", "non_empty");
        const query = opts?.query ?? searchQueryRef.current;
        if (query.trim()) params.set("query", query.trim());
        if (opts?.append && opts.continuation) {
          params.set("continuation", opts.continuation);
        }
        const data = await authorizedFetch<TemplatesResponse>(
          `/api/canva/templates?${params.toString()}`
        );
        setTemplatesData((previous) => {
          if (!opts?.append || !previous) return data;
          return {
            ...data,
            items: [...previous.items, ...data.items],
          };
        });
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err.message
            : "Unable to load Canva templates."
        );
      } finally {
        setLoadingTemplates(false);
      }
    },
    []
  );

  useEffect(() => {
    void loadStatus();
    void fetchTemplates();
  }, [loadStatus, fetchTemplates]);

  const connectCanva = async () => {
    setBusyAction("connect");
    setError("");
    setNotice("");
    try {
      const { authorizationUrl } = await authorizedFetch<{
        authorizationUrl: string;
      }>("/api/canva/connect", { method: "POST" });
      window.location.href = authorizationUrl;
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to start Canva authorization."
      );
    } finally {
      setBusyAction(null);
    }
  };

  const disconnectCanva = async () => {
    setBusyAction("disconnect");
    setError("");
    setNotice("");
    try {
      await authorizedFetch<{ disconnected: boolean }>("/api/canva/disconnect", {
        method: "POST",
      });
      setSelection(null);
      setMapping(null);
      setOverrides({});
      setNotice("Canva account disconnected.");
      await Promise.all([loadStatus(), fetchTemplates()]);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to disconnect Canva account."
      );
    } finally {
      setBusyAction(null);
    }
  };

  const validateSelection = useCallback(
    async (
      target: SelectedTemplate,
      nextOverrides: Record<string, string | null>
    ) => {
      if (!resumeId) {
        setMapping(null);
        return;
      }
      setBusyAction("validate");
      setError("");
      try {
        const result = await authorizedFetch<MappingResponse>(
          `/api/canva/templates/${encodeURIComponent(target.templateId)}/validate`,
          {
            method: "POST",
            body: JSON.stringify({
              resumeId,
              source: target.kind,
              overrides: nextOverrides,
            }),
          }
        );
        setMapping(result);
        if (result.mappedFields.length === 0) {
          setError(
            "No resume fields matched this template. Pick a field manually below or choose another template."
          );
        }
      } catch (err) {
        setMapping(null);
        setError(
          err instanceof ApiError
            ? err.message
            : "Failed to map this template's Canva fields."
        );
      } finally {
        setBusyAction(null);
      }
    },
    [resumeId]
  );

  const selectPreset = (preset: StarterTemplate) => {
    setError("");
    setNotice("");
    if (!preset.configured || !preset.canvaId) {
      setNotice(
        "This curated template is not published yet. An Aptivio administrator needs to connect it to a Canva template or design ID."
      );
      return;
    }
    if (!status?.connected) {
      setNotice("Connect Canva to use this template.");
      return;
    }
    const target: SelectedTemplate = {
      source: "preset",
      templateId: preset.canvaId,
      presetId: preset.id,
      title: preset.title,
      previewUrl: preset.previewPath,
      kind: preset.kind,
    };
    setSelection(target);
    setOverrides({});
    setMapping(null);
    void validateSelection(target, {});
  };

  const selectBrandTemplate = (item: TemplateListItem) => {
    setError("");
    setNotice("");
    if (!status?.connected) {
      setNotice("Connect Canva to use this template.");
      return;
    }
    const target: SelectedTemplate = {
      source: "brand_template",
      templateId: item.id,
      title: item.title,
      previewUrl: item.thumbnail?.url ?? null,
      kind: "brand_template",
    };
    setSelection(target);
    setOverrides({});
    setMapping(null);
    void validateSelection(target, {});
  };

  const updateOverride = (field: string, value: string) => {
    const next: Record<string, string | null> = {
      ...overrides,
      [field]: value === "" ? null : value,
    };
    setOverrides(next);
    if (selection) {
      void validateSelection(selection, next);
    }
  };

  const detectDesign = async () => {
    if (!designInput.trim()) {
      setError("Paste a Canva design link or ID first.");
      return;
    }
    setBusyAction("detect");
    setError("");
    setNotice("");
    try {
      const result = await authorizedFetch<DetectResponse>(
        "/api/canva/templates/detect",
        {
          method: "POST",
          body: JSON.stringify({
            designUrl: designInput.trim(),
            resumeId,
            copy: copyDesign,
          }),
        }
      );
      const target: SelectedTemplate = {
        source: "design",
        templateId: result.designId,
        title: result.title || `Canva design ${result.designId}`,
        previewUrl: null,
        kind: "design",
      };
      setSelection(target);
      setOverrides({});
      setMapping({
        ...result,
        templateId: result.designId,
        source: "design",
      });
      setNotice(
        result.copied
          ? "Created an editable copy in your Canva account and detected its fields."
          : `Detected ${result.datasetFields.length} Autofill field(s) on this design.`
      );
      if (result.mappedFields.length === 0) {
        setError(
          "The design has Autofill fields, but none matched your resume automatically. Map fields manually below."
        );
      }
    } catch (err) {
      setMapping(null);
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to inspect that Canva design."
      );
    } finally {
      setBusyAction(null);
    }
  };

  const generateDesign = async () => {
    if (!resumeId) {
      setError("Save this resume before generating a Canva design.");
      return;
    }
    if (!selection) {
      setError("Choose a Canva template first.");
      return;
    }
    if (!mapping || mapping.mappedFields.length === 0) {
      setError("Map at least one resume field before generating.");
      return;
    }

    setBusyAction("generate");
    setError("");
    setNotice("");
    try {
      const payload =
        selection.source === "preset"
          ? {
              resumeId,
              source: "preset",
              presetId: selection.presetId,
              overrides,
            }
          : selection.source === "design"
            ? {
                resumeId,
                source: "design",
                designId: selection.templateId,
                brandTemplateTitle: selection.title,
                overrides,
              }
            : {
                resumeId,
                source: "brand_template",
                brandTemplateId: selection.templateId,
                brandTemplateTitle: selection.title,
                overrides,
              };

      const result = await authorizedFetch<JobResponse>("/api/canva/autofill", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setNotice(
        result.job.status === "success"
          ? "Canva design generated."
          : "Canva Autofill job started. Checking status..."
      );
      if (result.job.status === "in_progress") {
        await pollAutofill(result.job.id);
      } else {
        await loadStatus();
      }
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to generate Canva resume."
      );
    } finally {
      setBusyAction(null);
    }
  };

  const pollAutofill = async (jobId: string) => {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      await new Promise((resolve) => window.setTimeout(resolve, 1500));
      const res = await authorizedFetch<JobResponse>(
        `/api/canva/autofill/${encodeURIComponent(jobId)}`
      );
      if (res.job.status === "success") {
        setNotice("Canva design is ready. Edit it in Canva or export a PDF.");
        await loadStatus();
        return;
      }
      if (res.job.status === "failed") {
        setError(res.job.error?.message || "Canva Autofill job failed.");
        await loadStatus();
        return;
      }
    }
    setNotice("Autofill is still running. Refresh status shortly.");
    await loadStatus();
  };

  const exportCanvaPdf = async () => {
    const designId = status?.design?.designId;
    if (!resumeId || !designId) {
      setError("Generate a Canva design first.");
      return;
    }
    setBusyAction("export");
    setError("");
    setNotice("");
    try {
      const { job } = await authorizedFetch<{
        job: { id: string; status: "in_progress" | "success" | "failed" };
      }>("/api/canva/exports", {
        method: "POST",
        body: JSON.stringify({ resumeId, designId }),
      });
      setNotice("PDF export started...");
      await pollAndDownloadExport(job.id);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to export PDF from Canva."
      );
    } finally {
      setBusyAction(null);
    }
  };

  const pollAndDownloadExport = async (exportId: string) => {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      await new Promise((resolve) => window.setTimeout(resolve, 1500));
      const res = await authorizedFetch<{
        job: {
          status: "in_progress" | "success" | "failed";
          error?: { message?: string };
        };
      }>(`/api/canva/exports/${encodeURIComponent(exportId)}`);

      if (res.job.status === "success") {
        const user = getFirebaseAuth().currentUser;
        if (!user) throw new Error("Signed-in session required.");
        const token = await user.getIdToken();
        const download = await fetch(
          `/api/canva/exports/${encodeURIComponent(exportId)}?download=1`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (!download.ok) {
          throw new Error("Could not download exported PDF from Canva.");
        }
        const blob = await download.blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `${
          resumeTitle
            .replace(/[^a-z0-9-_ ]/gi, "")
            .trim()
            .replace(/\s+/g, "-") || "canva-resume"
        }.pdf`;
        link.click();
        URL.revokeObjectURL(url);
        setNotice("PDF exported from Canva and downloaded.");
        await loadStatus();
        return;
      }

      if (res.job.status === "failed") {
        setError(res.job.error?.message || "Canva PDF export failed.");
        await loadStatus();
        return;
      }
    }
    setNotice("Export is still processing. Check status again shortly.");
    await loadStatus();
  };

  const categories = useMemo(() => {
    const values = new Set(
      (templatesData?.starters || []).map((preset) => preset.category)
    );
    return ["All", ...Array.from(values)];
  }, [templatesData]);

  const visibleStarters = useMemo(() => {
    const starters = templatesData?.starters || [];
    return category === "All"
      ? starters
      : starters.filter((preset) => preset.category === category);
  }, [templatesData, category]);

  const brandTemplates = templatesData?.items || [];
  const capabilities = templatesData?.capabilities;
  const autofillCapability =
    !capabilities || capabilities.includes("autofill");
  const configuredStarters = templatesData?.catalogStatus.configuredCount ?? 0;
  const totalStarters = templatesData?.catalogStatus.totalCount ?? 0;
  const selectedFieldMap = mapping?.fieldMap || {};

  return (
    <Card>
      <CardHeader className="space-y-2 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-[#7557E8]" />
            Canva Resume Studio
          </CardTitle>
          {loading ? (
            <Badge variant="outline">Checking...</Badge>
          ) : !status?.configured ? (
            <Badge variant="demo">Not configured</Badge>
          ) : status.connected ? (
            <Badge variant="success">Connected</Badge>
          ) : (
            <Badge variant="outline">Disconnected</Badge>
          )}
        </div>
        <CardDescription className="text-xs">
          Pick a professionally designed template, fill it with{" "}
          <span className="font-medium text-[#172554]">
            {resumeTitle || "this resume"}
          </span>
          , then refine and export it in Canva.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-3 text-xs">
        {!loading && status && !status.configured && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">
            <p className="font-semibold">Canva setup required</p>
            <p className="mt-1 text-[11px] leading-relaxed">
              Missing server env var(s):{" "}
              <span className="font-mono">
                {status.missingEnvVars.join(", ")}
              </span>
              . Autofill requires Canva Pro (including Education and
              Nonprofits), Teams, or Enterprise, with MFA enabled on the
              authorizing account.
            </p>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-2.5 text-red-700"
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-emerald-800"
          >
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {status?.connected && capabilities && !autofillCapability && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900">
            Your Canva account does not report the <code>autofill</code>{" "}
            capability. Autofill needs Canva Pro, Teams, or Enterprise with MFA
            enabled. You can still browse and connect templates, but generation
            may fail until the plan is upgraded.
          </div>
        )}

        {status?.connected ? (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1.5">
            <span className="text-[11px] text-slate-600">
              Canva account connected
              {status.connectedAt
                ? ` · ${new Date(status.connectedAt).toLocaleDateString()}`
                : ""}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void disconnectCanva()}
              disabled={busyAction !== null}
              className="h-7 gap-1 px-2 text-[11px]"
            >
              {busyAction === "disconnect" ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Unlink2 className="h-3 w-3" />
              )}
              Disconnect
            </Button>
          </div>
        ) : (
          <Button
            type="button"
            variant="violet"
            size="sm"
            onClick={() => void connectCanva()}
            disabled={loading || !status?.configured || busyAction !== null}
            className="w-full gap-1.5"
          >
            {busyAction === "connect" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Link2 className="h-3.5 w-3.5" />
            )}
            Connect Canva
          </Button>
        )}

        {/* Template browser */}
        {status?.configured && (
          <div className="space-y-2.5 border-t border-slate-100 pt-3">
            <div className="flex rounded-lg bg-slate-100 p-0.5">
              {(
                [
                  ["starters", "Ready-made"],
                  ["mine", "My Canva templates"],
                  ["design", "Use a design"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setTab(value)}
                  aria-pressed={tab === value}
                  className={`flex-1 rounded-md px-2 py-1.5 text-[11px] font-medium transition-colors ${
                    tab === value
                      ? "bg-white text-[#172554] shadow-sm"
                      : "text-slate-600 hover:text-[#172554]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {tab === "starters" && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-1">
                  {categories.map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setCategory(value)}
                      aria-pressed={category === value}
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-medium transition-colors ${
                        category === value
                          ? "border-[#7557E8] bg-[#F4F1FE] text-[#5B3FC4]"
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                      }`}
                    >
                      {value}
                    </button>
                  ))}
                </div>

                {configuredStarters < totalStarters && (
                  <p className="rounded-lg border border-dashed border-slate-200 px-2.5 py-2 text-[10px] leading-relaxed text-slate-500">
                    {configuredStarters} of {totalStarters} presets are
                    connected to Canva. Ask an administrator to set{" "}
                    <span className="font-mono">CANVA_STARTER_TEMPLATES</span>{" "}
                    to publish the rest. You can still use your own Canva
                    templates below.
                  </p>
                )}

                <div className="grid grid-cols-2 gap-2">
                  {visibleStarters.map((preset) => {
                    const selected =
                      selection?.source === "preset" &&
                      selection.presetId === preset.id;
                    return (
                      <div
                        key={preset.id}
                        className={`overflow-hidden rounded-lg border bg-white ${
                          selected
                            ? "border-[#7557E8] ring-1 ring-[#7557E8]/30"
                            : "border-slate-200"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => selectPreset(preset)}
                          className="block w-full text-left"
                          aria-pressed={selected}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={preset.previewPath}
                            alt={`${preset.title} resume template preview`}
                            className="h-32 w-full border-b border-slate-100 bg-slate-50 object-contain p-1"
                          />
                          <div className="space-y-0.5 p-2">
                            <div className="flex items-start justify-between gap-1">
                              <p className="text-[11px] font-semibold leading-tight text-[#172554]">
                                {preset.title}
                              </p>
                              <Badge
                                variant="secondary"
                                className="shrink-0 px-1.5 py-0 text-[9px]"
                              >
                                {preset.category}
                              </Badge>
                            </div>
                            <p className="line-clamp-2 text-[10px] leading-snug text-slate-500">
                              {preset.description}
                            </p>
                          </div>
                        </button>
                        <div className="px-2 pb-2">
                          {preset.configured ? (
                            selected ? (
                              <Badge variant="violet" className="w-full justify-center">
                                Selected
                              </Badge>
                            ) : (
                              <span className="text-[10px] text-emerald-700">
                                Ready to use
                              </span>
                            )
                          ) : (
                            <div className="space-y-1">
                              <Badge variant="demo">Setup needed</Badge>
                              {preset.useTemplateUrl && (
                                <a
                                  href={preset.useTemplateUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex items-center gap-1 text-[10px] font-medium text-[#7557E8] hover:underline"
                                >
                                  <ExternalLink className="h-3 w-3" />
                                  Open in Canva
                                </a>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {tab === "mine" && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Input
                    value={searchQuery}
                    onChange={(event) => {
                      setSearchQuery(event.target.value);
                      searchQueryRef.current = event.target.value;
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        void fetchTemplates();
                      }
                    }}
                    placeholder="Search your Canva Brand Templates..."
                    aria-label="Search Canva Brand Templates"
                    className="h-8 text-xs"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void fetchTemplates()}
                    disabled={loadingTemplates}
                    className="h-8 shrink-0 gap-1"
                  >
                    {loadingTemplates ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Search className="h-3.5 w-3.5" />
                    )}
                    Browse
                  </Button>
                </div>

                {templatesData?.brandTemplatesError && (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[10px] text-amber-900">
                    {templatesData.brandTemplatesError}
                  </p>
                )}

                {!loadingTemplates &&
                  brandTemplates.length === 0 &&
                  !templatesData?.brandTemplatesError && (
                    <p className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-[11px] text-slate-500">
                      No Autofill-enabled Brand Templates found. Brand Templates
                      are created in Canva and shared with your team; they need
                      tagged data fields. You can also paste a design link in
                      the next tab.
                    </p>
                  )}

                <div className="max-h-64 space-y-2 overflow-y-auto pr-0.5">
                  {brandTemplates.map((item) => {
                    const selected =
                      selection?.source === "brand_template" &&
                      selection.templateId === item.id;
                    const showThumb =
                      Boolean(item.thumbnail?.url) &&
                      !brokenThumbnails.has(item.id);
                    return (
                      <button
                        type="button"
                        key={item.id}
                        onClick={() => selectBrandTemplate(item)}
                        aria-pressed={selected}
                        className={`flex w-full items-center gap-2.5 rounded-lg border p-2 text-left transition-colors ${
                          selected
                            ? "border-[#7557E8] bg-[#F4F1FE]"
                            : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <div className="flex h-12 w-10 shrink-0 items-center justify-center overflow-hidden rounded border border-slate-200 bg-slate-100">
                          {showThumb ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={item.thumbnail!.url}
                              alt=""
                              onError={() =>
                                setBrokenThumbnails((previous) => {
                                  const next = new Set(previous);
                                  next.add(item.id);
                                  return next;
                                })
                              }
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <ImageOff className="h-4 w-4 text-slate-400" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[11px] font-semibold text-[#172554]">
                            {item.title}
                          </p>
                          <p className="mt-0.5 text-[10px] text-slate-500">
                            {item.designTypes.length > 0
                              ? item.designTypes.join(", ")
                              : "Autofill-ready Brand Template"}
                          </p>
                        </div>
                        {selected && (
                          <Badge variant="violet" className="shrink-0">
                            Selected
                          </Badge>
                        )}
                      </button>
                    );
                  })}
                </div>

                {templatesData?.continuation && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      void fetchTemplates({
                        append: true,
                        continuation: templatesData.continuation,
                      })
                    }
                    disabled={loadingTemplates}
                    className="w-full text-xs"
                  >
                    {loadingTemplates ? "Loading..." : "Load more templates"}
                  </Button>
                )}
              </div>
            )}

            {tab === "design" && (
              <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
                <p className="text-[11px] leading-relaxed text-slate-600">
                  Already have a Canva resume template? Open it in Canva, click{" "}
                  <span className="font-medium">Use template</span>, then paste
                  the new design link here. Aptivio reads its Autofill fields and
                  fills them automatically.
                </p>
                <Input
                  value={designInput}
                  onChange={(event) => setDesignInput(event.target.value)}
                  placeholder="https://www.canva.com/design/..."
                  aria-label="Canva design link"
                  className="h-8 text-xs"
                />
                <label className="flex items-start gap-2 text-[10px] text-slate-600">
                  <input
                    type="checkbox"
                    checked={copyDesign}
                    onChange={(event) => setCopyDesign(event.target.checked)}
                    className="mt-0.5 h-3 w-3 rounded border-slate-300"
                  />
                  <span>
                    Create an editable copy in my Canva account before
                    detecting fields (Canva preview capability; may be
                    unavailable).
                  </span>
                </label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void detectDesign()}
                  disabled={busyAction !== null || !designInput.trim()}
                  className="w-full gap-1.5"
                >
                  {busyAction === "detect" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <FileText className="h-3.5 w-3.5" />
                  )}
                  Detect Autofill fields
                </Button>
                <p className="text-[10px] leading-relaxed text-slate-500">
                  Only designs with tagged data fields can be autofilled. Canva
                  does not let apps fill ordinary, untagged designs.
                </p>
              </div>
            )}

            {/* Selection + field mapping */}
            {selection && (
              <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-2.5">
                <div className="flex items-start gap-2">
                  {selection.previewUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={selection.previewUrl}
                      alt=""
                      className="h-14 w-11 shrink-0 rounded border border-slate-200 object-cover object-top"
                    />
                  ) : (
                    <div className="flex h-14 w-11 shrink-0 items-center justify-center rounded border border-slate-200 bg-slate-100">
                      <FileText className="h-5 w-5 text-slate-400" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] font-semibold text-[#172554]">
                      {selection.title}
                    </p>
                    <p className="mt-0.5 text-[10px] text-slate-500">
                      {selection.source === "preset"
                        ? "Aptivio curated template"
                        : selection.source === "brand_template"
                          ? "Your Canva Brand Template"
                          : "Your Canva design"}
                    </p>
                    {mapping && (
                      <div className="mt-1 flex flex-wrap items-center gap-1">
                        <Badge
                          variant={mapping.valid ? "success" : "demo"}
                          className="px-1.5 py-0 text-[9px]"
                        >
                          {mapping.mappedFields.length} field(s) mapped
                        </Badge>
                        <Badge
                          variant="outline"
                          className="px-1.5 py-0 text-[9px]"
                        >
                          {Math.round((mapping.coverage || 0) * 100)}% coverage
                        </Badge>
                      </div>
                    )}
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      void validateSelection(selection, overrides)
                    }
                    disabled={busyAction !== null || !resumeId}
                    className="h-7 shrink-0 gap-1 px-2 text-[10px]"
                    aria-label="Refresh field mapping"
                  >
                    {busyAction === "validate" ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3 w-3" />
                    )}
                  </Button>
                </div>

                {!resumeId && (
                  <p className="rounded border border-dashed border-slate-200 px-2 py-1.5 text-[10px] text-slate-500">
                    Save this resume once to map its content into the template.
                  </p>
                )}

                {mapping && mapping.datasetFields.length > 0 && (
                  <div className="space-y-1.5 border-t border-slate-100 pt-2">
                    <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
                      Field mapping
                    </p>
                    <div className="max-h-56 space-y-1 overflow-y-auto pr-0.5">
                      {mapping.datasetFields.map((field) => {
                        const isText = field.type === "text";
                        const mappedValue = Object.hasOwn(
                          overrides,
                          field.name
                        )
                          ? overrides[field.name] || ""
                          : selectedFieldMap[field.name] || "";
                        return (
                          <div
                            key={field.name}
                            className="flex items-center gap-2 rounded border border-slate-100 px-1.5 py-1"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-mono text-[10px] text-[#172554]">
                                {field.name}
                              </p>
                              <p className="text-[9px] uppercase text-slate-400">
                                {field.type}
                              </p>
                            </div>
                            {isText ? (
                              <select
                                value={mappedValue}
                                onChange={(event) =>
                                  updateOverride(field.name, event.target.value)
                                }
                                aria-label={`Map ${field.name}`}
                                className="h-7 w-36 shrink-0 rounded border border-slate-200 bg-white px-1 text-[10px] text-slate-700"
                              >
                                <option value="">Leave unchanged</option>
                                {mappedValue &&
                                  !(
                                    CANVA_CANONICAL_FIELDS as readonly string[]
                                  ).includes(mappedValue) && (
                                    <option value={mappedValue}>
                                      Custom: {mappedValue}
                                    </option>
                                  )}
                                {CANVA_CANONICAL_FIELDS.map((key) => (
                                  <option key={key} value={key}>
                                    {CANVA_CANONICAL_FIELD_LABELS[key]}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <Badge
                                variant="secondary"
                                className="shrink-0 px-1.5 py-0 text-[9px]"
                              >
                                skipped
                              </Badge>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {mapping.missingTemplateFields.length > 0 && (
                      <p className="text-[10px] text-amber-800">
                        No template slot for:{" "}
                        {mapping.missingTemplateFields.join(", ")}
                      </p>
                    )}
                    {mapping.mismatchedFieldTypes.length > 0 && (
                      <p className="text-[10px] text-amber-800">
                        Left unchanged (non-text fields):{" "}
                        {mapping.mismatchedFieldTypes
                          .map((item) => item.field)
                          .join(", ")}
                      </p>
                    )}
                    {mapping.warnings.length > 0 && (
                      <ul className="list-disc space-y-0.5 pl-4 text-[10px] text-amber-900">
                        {mapping.warnings.slice(0, 4).map((warning, index) => (
                          <li key={index}>{warning}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                <Button
                  type="button"
                  variant="violet"
                  size="sm"
                  onClick={() => void generateDesign()}
                  disabled={
                    !resumeId ||
                    !mapping ||
                    mapping.mappedFields.length === 0 ||
                    busyAction !== null
                  }
                  className="w-full gap-1.5"
                >
                  {busyAction === "generate" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Wand2 className="h-3.5 w-3.5" />
                  )}
                  Generate Canva resume
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Result / export */}
        {status?.design && (
          <div className="space-y-2 border-t border-slate-100 pt-3">
            {status.design.brandTemplateTitle && (
              <p className="truncate text-[11px] text-slate-500">
                Template:{" "}
                <span className="font-medium text-[#172554]">
                  {status.design.brandTemplateTitle}
                </span>
              </p>
            )}
            <div className="flex items-center justify-between text-[11px] text-slate-600">
              <span>Generation status</span>
              <Badge
                variant={
                  status.design.status === "success"
                    ? "success"
                    : status.design.status === "failed"
                      ? "outline"
                      : "demo"
                }
                className={
                  status.design.status === "failed"
                    ? "border-red-200 bg-red-50 text-red-700"
                    : ""
                }
              >
                {formatStatus(status.design.status)}
              </Badge>
            </div>

            {status.design.exportStatus && (
              <div className="flex items-center justify-between text-[11px] text-slate-600">
                <span>PDF export status</span>
                <Badge
                  variant={
                    status.design.exportStatus === "success"
                      ? "success"
                      : status.design.exportStatus === "failed"
                        ? "outline"
                        : "demo"
                  }
                >
                  {formatStatus(status.design.exportStatus)}
                </Badge>
              </div>
            )}

            {status.design.errorMessage && (
              <p className="text-[10px] text-red-700">
                {status.design.errorMessage}
              </p>
            )}

            {status.design.editUrl && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                asChild
                className="w-full gap-1.5"
              >
                <a
                  href={status.design.editUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Edit in Canva
                </a>
              </Button>
            )}

            {status.design.designId && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void exportCanvaPdf()}
                disabled={busyAction !== null}
                className="w-full gap-1.5"
              >
                {busyAction === "export" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                Export PDF from Canva
              </Button>
            )}

            {status.design.viewUrl && (
              <a
                href={status.design.viewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-1 text-[10px] text-slate-500 hover:text-[#172554]"
              >
                <Copy className="h-3 w-3" />
                Open view-only link
              </a>
            )}
          </div>
        )}

        <p className="border-t border-slate-100 pt-2 text-[10px] leading-relaxed text-slate-400">
          Canva requires Autofill-capable plans and MFA. Templates must be Brand
          Templates or designs that contain tagged data fields; Aptivio cannot
          copy templates from Canva&apos;s public template library.
        </p>
      </CardContent>
    </Card>
  );
}
