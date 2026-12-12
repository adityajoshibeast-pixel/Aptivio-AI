import type {
  CanvaAutofillFieldValue,
  CanvaAutofillJob,
  CanvaBrandTemplateListResponse,
  CanvaCreateDesignResponse,
  CanvaDatasetResponse,
  CanvaDesignListResponse,
  CanvaExportJob,
  CanvaUserCapabilitiesResponse,
} from "./types";

const CANVA_API_BASE = "https://api.canva.com/rest/v1";

export class CanvaApiError extends Error {
  status: number;
  code?: string;
  isExpired?: boolean;

  constructor(
    message: string,
    status: number,
    options?: { code?: string; isExpired?: boolean }
  ) {
    super(message);
    this.name = "CanvaApiError";
    this.status = status;
    this.code = options?.code;
    this.isExpired = options?.isExpired;
  }
}

async function canvaFetch<T>(
  path: string,
  accessToken: string,
  init?: RequestInit
): Promise<T> {
  const response = await fetch(`${CANVA_API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });

  const payload = (await response.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;

  if (!response.ok) {
    const code = typeof payload.code === "string" ? payload.code : undefined;
    const message =
      typeof payload.message === "string"
        ? payload.message
        : `Canva API request failed (${response.status}).`;
    const isExpired =
      response.status === 404 &&
      message.toLowerCase().includes("expired");
    throw new CanvaApiError(message, response.status, { code, isExpired });
  }

  return payload as T;
}

export async function listBrandTemplates(
  accessToken: string,
  params?: {
    query?: string;
    continuation?: string;
    dataset?: "any" | "non_empty";
    limit?: number;
  }
): Promise<CanvaBrandTemplateListResponse> {
  const search = new URLSearchParams();
  if (params?.query?.trim()) search.set("query", params.query.trim());
  if (params?.continuation?.trim()) {
    search.set("continuation", params.continuation.trim());
  }
  if (params?.dataset) search.set("dataset", params.dataset);
  if (params?.limit) search.set("limit", String(Math.min(Math.max(params.limit, 1), 100)));
  const qs = search.toString();
  return canvaFetch<CanvaBrandTemplateListResponse>(
    `/brand-templates${qs ? `?${qs}` : ""}`,
    accessToken
  );
}

export async function getBrandTemplateDataset(
  accessToken: string,
  brandTemplateId: string
): Promise<CanvaDatasetResponse> {
  if (!brandTemplateId.trim()) {
    throw new CanvaApiError("Brand template ID is required.", 400);
  }
  return canvaFetch<CanvaDatasetResponse>(
    `/brand-templates/${encodeURIComponent(brandTemplateId.trim())}/dataset`,
    accessToken
  );
}

export async function getDesignDataset(
  accessToken: string,
  designId: string
): Promise<CanvaDatasetResponse> {
  if (!designId.trim()) {
    throw new CanvaApiError("Design ID is required.", 400);
  }
  return canvaFetch<CanvaDatasetResponse>(
    `/designs/${encodeURIComponent(designId.trim())}/dataset`,
    accessToken
  );
}

export async function listDesigns(
  accessToken: string,
  params?: {
    query?: string;
    continuation?: string;
    limit?: number;
  }
): Promise<CanvaDesignListResponse> {
  const search = new URLSearchParams();
  if (params?.query?.trim()) search.set("query", params.query.trim());
  if (params?.continuation?.trim()) {
    search.set("continuation", params.continuation.trim());
  }
  if (params?.limit) {
    search.set("limit", String(Math.min(Math.max(params.limit, 1), 100)));
  }
  const qs = search.toString();
  return canvaFetch<CanvaDesignListResponse>(
    `/designs${qs ? `?${qs}` : ""}`,
    accessToken
  );
}

export async function getUserCapabilities(
  accessToken: string
): Promise<CanvaUserCapabilitiesResponse> {
  return canvaFetch<CanvaUserCapabilitiesResponse>(
    "/users/me/capabilities",
    accessToken
  );
}

/**
 * Creates an editable copy of an existing design or brand template in the
 * authorizing user's Canva account. Both modes are currently Canva preview
 * features, so callers must handle 403/404/422 responses gracefully.
 */
export async function createDesignCopy(
  accessToken: string,
  params:
    | { designId: string; brandTemplateId?: never }
    | { brandTemplateId: string; designId?: never }
): Promise<CanvaCreateDesignResponse> {
  const body = params.designId
    ? { type: "design" as const, design_id: params.designId.trim() }
    : {
        type: "brand_template" as const,
        brand_template_id: (params.brandTemplateId || "").trim(),
      };
  return canvaFetch<CanvaCreateDesignResponse>("/designs", accessToken, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export interface CreateAutofillJobParams {
  /** "brand_template" (default) or "design". */
  source?: "brand_template" | "design";
  brandTemplateId?: string;
  designId?: string;
  title: string;
  data: Record<string, CanvaAutofillFieldValue>;
}

export async function createAutofillJob(
  accessToken: string,
  params: CreateAutofillJobParams
): Promise<{ job: CanvaAutofillJob }> {
  const useDesign = params.source === "design" || Boolean(params.designId);
  const body = useDesign
    ? {
        type: "create_from_design",
        design_id: (params.designId || "").trim(),
        title: params.title.slice(0, 255),
        data: params.data,
      }
    : {
        type: "create_from_brand_template",
        brand_template_id: (params.brandTemplateId || "").trim(),
        title: params.title.slice(0, 255),
        data: params.data,
      };

  if (useDesign && !body.design_id) {
    throw new CanvaApiError("Design ID is required.", 400);
  }
  if (!useDesign && !body.brand_template_id) {
    throw new CanvaApiError("Brand template ID is required.", 400);
  }

  return canvaFetch<{ job: CanvaAutofillJob }>("/autofills", accessToken, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function getAutofillJob(
  accessToken: string,
  jobId: string
): Promise<{ job: CanvaAutofillJob }> {
  return canvaFetch<{ job: CanvaAutofillJob }>(
    `/autofills/${encodeURIComponent(jobId)}`,
    accessToken
  );
}

export async function createPdfExportJob(
  accessToken: string,
  designId: string
): Promise<{ job: CanvaExportJob }> {
  return canvaFetch<{ job: CanvaExportJob }>("/exports", accessToken, {
    method: "POST",
    body: JSON.stringify({
      design_id: designId,
      format: { type: "pdf" },
    }),
  });
}

export async function getExportJob(
  accessToken: string,
  exportId: string
): Promise<{ job: CanvaExportJob }> {
  return canvaFetch<{ job: CanvaExportJob }>(
    `/exports/${encodeURIComponent(exportId)}`,
    accessToken
  );
}

export async function downloadExportedPdf(exportUrl: string): Promise<Buffer> {
  const response = await fetch(exportUrl, { method: "GET" });
  if (!response.ok) {
    const expired = response.status === 403 || response.status === 404 || response.status === 410;
    throw new CanvaApiError(
      expired
        ? "Canva export download URL has expired. Please run PDF export again."
        : `Failed to download exported PDF (${response.status}).`,
      response.status,
      { isExpired: expired }
    );
  }
  const arrayBuffer = await response.arrayBuffer();
  return Buffer.from(arrayBuffer);
}
