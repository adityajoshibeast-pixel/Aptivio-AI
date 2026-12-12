import crypto from "node:crypto";
import {
  CANVA_REQUIRED_ENV_VARS,
  CANVA_REQUIRED_SCOPES,
  type CanvaConfig,
  type CanvaConfigStatus,
  type CanvaTokenSet,
} from "./types";

const CANVA_AUTH_BASE_URL = "https://www.canva.com/api/oauth/authorize";
const CANVA_TOKEN_URL = "https://api.canva.com/rest/v1/oauth/token";
const CANVA_REVOKE_URL = "https://api.canva.com/rest/v1/oauth/revoke";

export class CanvaConfigError extends Error {
  missingEnvVars: string[];
  constructor(missingEnvVars: string[]) {
    super(
      `Canva integration is not configured. Missing environment variable(s): ${missingEnvVars.join(", ")}.`
    );
    this.name = "CanvaConfigError";
    this.missingEnvVars = missingEnvVars;
  }
}

export class CanvaAuthError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status = 401, code?: string) {
    super(message);
    this.name = "CanvaAuthError";
    this.status = status;
    this.code = code;
  }
}

export function getCanvaConfigStatus(
  env: Record<string, string | undefined> = process.env
): CanvaConfigStatus {
  const missingEnvVars = CANVA_REQUIRED_ENV_VARS.filter(
    (name) => !env[name] || !env[name]?.trim()
  );
  return {
    configured: missingEnvVars.length === 0,
    missingEnvVars: [...missingEnvVars],
  };
}

export function getCanvaConfig(
  env: Record<string, string | undefined> = process.env
): CanvaConfig {
  const status = getCanvaConfigStatus(env);
  if (!status.configured) {
    throw new CanvaConfigError(status.missingEnvVars);
  }
  return {
    clientId: env.CANVA_CLIENT_ID!.trim(),
    clientSecret: env.CANVA_CLIENT_SECRET!.trim(),
    redirectUri: env.CANVA_REDIRECT_URI!.trim(),
    encryptionKey: env.CANVA_ENCRYPTION_KEY!.trim(),
  };
}

/**
 * Derives a 32-byte AES-256 key from CANVA_ENCRYPTION_KEY.
 * Accepts a 64-character hex string, a 32-byte base64 string, or hashes arbitrary strong text via SHA-256.
 */
function deriveEncryptionKey(rawKey: string): Buffer {
  if (/^[0-9a-fA-F]{64}$/.test(rawKey)) {
    return Buffer.from(rawKey, "hex");
  }
  try {
    const b64 = Buffer.from(rawKey, "base64");
    if (b64.length === 32) return b64;
  } catch {
    // Fall through to SHA-256 derivation
  }
  return crypto.createHash("sha256").update(rawKey, "utf8").digest();
}

export function encryptToken(plaintext: string, rawKey: string): string {
  const key = deriveEncryptionKey(rawKey);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

export function decryptToken(payload: string, rawKey: string): string {
  const parts = payload.split(".");
  if (parts.length !== 3) {
    throw new Error("Malformed encrypted token payload.");
  }
  const [ivB64, tagB64, dataB64] = parts;
  const key = deriveEncryptionKey(rawKey);
  const iv = Buffer.from(ivB64, "base64url");
  const tag = Buffer.from(tagB64, "base64url");
  const data = Buffer.from(dataB64, "base64url");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString(
    "utf8"
  );
}

export function generatePkcePair(): {
  codeVerifier: string;
  codeChallenge: string;
} {
  const codeVerifier = crypto.randomBytes(64).toString("base64url");
  const codeChallenge = crypto
    .createHash("sha256")
    .update(codeVerifier)
    .digest("base64url");
  return { codeVerifier, codeChallenge };
}

export function generateOAuthState(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function buildCanvaAuthorizationUrl(params: {
  clientId: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
  scopes?: readonly string[];
}): string {
  const url = new URL(CANVA_AUTH_BASE_URL);
  url.searchParams.set("code_challenge", params.codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set(
    "scope",
    (params.scopes ?? CANVA_REQUIRED_SCOPES).join(" ")
  );
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", params.clientId);
  url.searchParams.set("state", params.state);
  url.searchParams.set("redirect_uri", params.redirectUri);
  return url.toString();
}

function buildBasicAuthHeader(clientId: string, clientSecret: string): string {
  return `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`;
}

export async function exchangeAuthorizationCode(params: {
  config: CanvaConfig;
  code: string;
  codeVerifier: string;
}): Promise<CanvaTokenSet> {
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code: params.code,
    code_verifier: params.codeVerifier,
    redirect_uri: params.config.redirectUri,
  });

  const response = await fetch(CANVA_TOKEN_URL, {
    method: "POST",
    headers: {
      Authorization: buildBasicAuthHeader(
        params.config.clientId,
        params.config.clientSecret
      ),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });

  const json = (await response.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;

  if (!response.ok || typeof json.access_token !== "string") {
    throw new CanvaAuthError(
      typeof json.error_description === "string"
        ? json.error_description
        : "Failed to exchange Canva authorization code.",
      response.status || 502,
      typeof json.error === "string" ? json.error : undefined
    );
  }

  const expiresInSec =
    typeof json.expires_in === "number" ? json.expires_in : 14400;
  return {
    accessToken: json.access_token,
    refreshToken:
      typeof json.refresh_token === "string" ? json.refresh_token : "",
    expiresAt: Date.now() + expiresInSec * 1000,
    scope: typeof json.scope === "string" ? json.scope : undefined,
    tokenType:
      typeof json.token_type === "string" ? json.token_type : "Bearer",
  };
}

export async function refreshAccessToken(params: {
  config: CanvaConfig;
  refreshToken: string;
}): Promise<CanvaTokenSet> {
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: params.refreshToken,
  });

  const response = await fetch(CANVA_TOKEN_URL, {
    method: "POST",
    headers: {
      Authorization: buildBasicAuthHeader(
        params.config.clientId,
        params.config.clientSecret
      ),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });

  const json = (await response.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;

  if (!response.ok || typeof json.access_token !== "string") {
    throw new CanvaAuthError(
      typeof json.error_description === "string"
        ? json.error_description
        : "Failed to refresh Canva access token. Please reconnect your Canva account.",
      response.status || 401,
      typeof json.error === "string" ? json.error : undefined
    );
  }

  const expiresInSec =
    typeof json.expires_in === "number" ? json.expires_in : 14400;
  return {
    accessToken: json.access_token,
    refreshToken:
      typeof json.refresh_token === "string"
        ? json.refresh_token
        : params.refreshToken,
    expiresAt: Date.now() + expiresInSec * 1000,
    scope: typeof json.scope === "string" ? json.scope : undefined,
    tokenType:
      typeof json.token_type === "string" ? json.token_type : "Bearer",
  };
}

export async function revokeCanvaToken(params: {
  config: CanvaConfig;
  token: string;
}): Promise<void> {
  const body = new URLSearchParams({
    token: params.token,
  });

  const response = await fetch(CANVA_REVOKE_URL, {
    method: "POST",
    headers: {
      Authorization: buildBasicAuthHeader(
        params.config.clientId,
        params.config.clientSecret
      ),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });

  if (!response.ok && response.status !== 400) {
    throw new CanvaAuthError(
      "Failed to revoke Canva token.",
      response.status || 502
    );
  }
}

export function isTokenExpired(expiresAt: number, skewMs = 60_000): boolean {
  return Date.now() + skewMs >= expiresAt;
}
