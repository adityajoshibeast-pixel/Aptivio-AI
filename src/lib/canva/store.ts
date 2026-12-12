import crypto from "node:crypto";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type {
  CanvaStoredConnection,
  CanvaStoredDesign,
  CanvaStoredOAuthState,
} from "./types";

const STATE_TTL_MS = 10 * 60 * 1000;

export class CanvaStorageError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.name = "CanvaStorageError";
    this.status = status;
  }
}

export function hashOAuthState(rawState: string): string {
  return crypto.createHash("sha256").update(rawState, "utf8").digest("hex");
}

function handleDbError(error: { code?: string; message?: string }, fallback: string): never {
  if (error.code === "PGRST205" || error.code === "42P01") {
    throw new CanvaStorageError(
      "Canva database migration is missing. Apply supabase/migrations/012_canva_integration.sql.",
      503
    );
  }
  throw new CanvaStorageError(fallback, 500);
}

interface ConnectionRow {
  firebase_uid: string;
  encrypted_access_token: string;
  encrypted_refresh_token: string;
  token_expires_at: string;
  scope: string | null;
  token_version: number;
  connected_at: string;
  updated_at: string;
}

interface OAuthStateRow {
  state_hash: string;
  firebase_uid: string;
  encrypted_code_verifier: string;
  redirect_uri: string;
  expires_at: string;
  created_at: string;
}

interface DesignRow {
  id: string;
  firebase_uid: string;
  resume_id: string;
  brand_template_id: string;
  brand_template_title: string | null;
  autofill_job_id: string;
  generation_status: "in_progress" | "success" | "failed";
  canva_design_id: string | null;
  edit_url: string | null;
  view_url: string | null;
  export_job_id: string | null;
  export_status: "in_progress" | "success" | "failed" | null;
  export_completed_at: string | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

function mapConnectionRow(row: ConnectionRow): CanvaStoredConnection {
  return {
    firebaseUid: row.firebase_uid,
    encryptedAccessToken: row.encrypted_access_token,
    encryptedRefreshToken: row.encrypted_refresh_token,
    expiresAt: new Date(row.token_expires_at).getTime(),
    scope: row.scope ?? undefined,
    tokenVersion: row.token_version,
    connectedAt: row.connected_at,
    updatedAt: row.updated_at,
  };
}

function mapDesignRow(row: DesignRow): CanvaStoredDesign {
  return {
    id: row.id,
    firebaseUid: row.firebase_uid,
    resumeId: row.resume_id,
    brandTemplateId: row.brand_template_id,
    brandTemplateTitle: row.brand_template_title ?? undefined,
    jobId: row.autofill_job_id,
    status: row.generation_status,
    designId: row.canva_design_id ?? undefined,
    editUrl: row.edit_url ?? undefined,
    viewUrl: row.view_url ?? undefined,
    exportId: row.export_job_id ?? undefined,
    exportStatus: row.export_status ?? undefined,
    exportCompletedAt: row.export_completed_at ?? undefined,
    errorMessage: row.error_message ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function saveOAuthState(params: {
  rawState: string;
  firebaseUid: string;
  encryptedCodeVerifier: string;
  redirectUri: string;
  ttlMs?: number;
}): Promise<CanvaStoredOAuthState> {
  const supabase = getSupabaseAdmin();
  const stateHash = hashOAuthState(params.rawState);
  const expiresAt = new Date(Date.now() + (params.ttlMs ?? STATE_TTL_MS)).toISOString();

  // Opportunistically clean up expired rows
  await supabase
    .from("canva_oauth_states")
    .delete()
    .lt("expires_at", new Date().toISOString());

  const { data, error } = await supabase
    .from("canva_oauth_states")
    .insert({
      state_hash: stateHash,
      firebase_uid: params.firebaseUid,
      encrypted_code_verifier: params.encryptedCodeVerifier,
      redirect_uri: params.redirectUri,
      expires_at: expiresAt,
    })
    .select("*")
    .single();

  if (error || !data) {
    handleDbError(error ?? {}, "Failed to persist Canva OAuth state.");
  }

  const row = data as OAuthStateRow;
  return {
    stateHash: row.state_hash,
    firebaseUid: row.firebase_uid,
    encryptedCodeVerifier: row.encrypted_code_verifier,
    redirectUri: row.redirect_uri,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
  };
}

/**
 * Atomically consumes a single-use OAuth state record bound to the user.
 * Uses DELETE ... RETURNING so concurrent replay attempts can never both succeed.
 */
export async function consumeOAuthState(params: {
  rawState: string;
  expectedRedirectUri?: string;
}): Promise<CanvaStoredOAuthState | null> {
  const supabase = getSupabaseAdmin();
  const stateHash = hashOAuthState(params.rawState);

  const { data, error } = await supabase
    .from("canva_oauth_states")
    .delete()
    .eq("state_hash", stateHash)
    .select("*")
    .maybeSingle();

  if (error) {
    handleDbError(error, "Failed to validate Canva OAuth state.");
  }

  if (!data) return null;
  const row = data as OAuthStateRow;

  if (new Date(row.expires_at).getTime() <= Date.now()) {
    return null;
  }

  if (
    params.expectedRedirectUri &&
    row.redirect_uri !== params.expectedRedirectUri
  ) {
    return null;
  }

  return {
    stateHash: row.state_hash,
    firebaseUid: row.firebase_uid,
    encryptedCodeVerifier: row.encrypted_code_verifier,
    redirectUri: row.redirect_uri,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
  };
}

export async function saveCanvaConnection(params: {
  firebaseUid: string;
  encryptedAccessToken: string;
  encryptedRefreshToken: string;
  expiresAt: number;
  scope?: string;
  expectedPreviousVersion?: number;
}): Promise<CanvaStoredConnection> {
  const supabase = getSupabaseAdmin();
  const now = new Date().toISOString();
  const expiresIso = new Date(params.expiresAt).toISOString();

  if (typeof params.expectedPreviousVersion === "number") {
    const { data, error } = await supabase
      .from("user_canva_connections")
      .update({
        encrypted_access_token: params.encryptedAccessToken,
        encrypted_refresh_token: params.encryptedRefreshToken,
        token_expires_at: expiresIso,
        scope: params.scope ?? null,
        token_version: params.expectedPreviousVersion + 1,
        updated_at: now,
      })
      .eq("firebase_uid", params.firebaseUid)
      .eq("token_version", params.expectedPreviousVersion)
      .select("*")
      .maybeSingle();

    if (error) {
      handleDbError(error, "Failed to update rotated Canva token.");
    }
    if (data) {
      return mapConnectionRow(data as ConnectionRow);
    }
    // Concurrent writer already rotated token; re-read latest state
    const latest = await getCanvaConnection(params.firebaseUid);
    if (!latest) {
      throw new CanvaStorageError("Canva connection was removed during refresh.", 401);
    }
    return latest;
  }

  const { data, error } = await supabase
    .from("user_canva_connections")
    .upsert(
      {
        firebase_uid: params.firebaseUid,
        encrypted_access_token: params.encryptedAccessToken,
        encrypted_refresh_token: params.encryptedRefreshToken,
        token_expires_at: expiresIso,
        scope: params.scope ?? null,
        token_version: 1,
        connected_at: now,
        updated_at: now,
      },
      { onConflict: "firebase_uid" }
    )
    .select("*")
    .single();

  if (error || !data) {
    handleDbError(error ?? {}, "Failed to save Canva connection.");
  }

  return mapConnectionRow(data as ConnectionRow);
}

export async function getCanvaConnection(
  firebaseUid: string
): Promise<CanvaStoredConnection | null> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("user_canva_connections")
    .select("*")
    .eq("firebase_uid", firebaseUid)
    .maybeSingle();

  if (error) {
    handleDbError(error, "Failed to load Canva connection.");
  }
  return data ? mapConnectionRow(data as ConnectionRow) : null;
}

export async function deleteCanvaConnection(
  firebaseUid: string
): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from("user_canva_connections")
    .delete()
    .eq("firebase_uid", firebaseUid);

  if (error) {
    handleDbError(error, "Failed to remove Canva connection.");
  }
}

export async function saveCanvaDesign(params: {
  firebaseUid: string;
  resumeId: string;
  brandTemplateId: string;
  brandTemplateTitle?: string;
  jobId: string;
  status: "in_progress" | "success" | "failed";
  designId?: string;
  editUrl?: string;
  viewUrl?: string;
  exportId?: string;
  exportStatus?: "in_progress" | "success" | "failed";
  exportCompletedAt?: string;
  errorMessage?: string;
}): Promise<CanvaStoredDesign> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("resume_canva_designs")
    .upsert(
      {
        firebase_uid: params.firebaseUid,
        resume_id: params.resumeId,
        brand_template_id: params.brandTemplateId,
        brand_template_title: params.brandTemplateTitle ?? null,
        autofill_job_id: params.jobId,
        generation_status: params.status,
        canva_design_id: params.designId ?? null,
        edit_url: params.editUrl ?? null,
        view_url: params.viewUrl ?? null,
        export_job_id: params.exportId ?? null,
        export_status: params.exportStatus ?? null,
        export_completed_at: params.exportCompletedAt ?? null,
        error_message: params.errorMessage ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "firebase_uid,resume_id" }
    )
    .select("*")
    .single();

  if (error || !data) {
    handleDbError(error ?? {}, "Failed to persist Canva design metadata.");
  }

  return mapDesignRow(data as DesignRow);
}

export async function getCanvaDesign(
  firebaseUid: string,
  resumeId: string
): Promise<CanvaStoredDesign | null> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("resume_canva_designs")
    .select("*")
    .eq("firebase_uid", firebaseUid)
    .eq("resume_id", resumeId)
    .maybeSingle();

  if (error) {
    handleDbError(error, "Failed to load Canva design record.");
  }
  return data ? mapDesignRow(data as DesignRow) : null;
}

export async function getCanvaDesignByJobId(
  firebaseUid: string,
  jobId: string
): Promise<CanvaStoredDesign | null> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("resume_canva_designs")
    .select("*")
    .eq("firebase_uid", firebaseUid)
    .eq("autofill_job_id", jobId)
    .maybeSingle();

  if (error) {
    handleDbError(error, "Failed to load Canva Autofill job.");
  }
  return data ? mapDesignRow(data as DesignRow) : null;
}

export async function getCanvaDesignByExportId(
  firebaseUid: string,
  exportId: string
): Promise<CanvaStoredDesign | null> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("resume_canva_designs")
    .select("*")
    .eq("firebase_uid", firebaseUid)
    .eq("export_job_id", exportId)
    .maybeSingle();

  if (error) {
    handleDbError(error, "Failed to load Canva export job.");
  }
  return data ? mapDesignRow(data as DesignRow) : null;
}
