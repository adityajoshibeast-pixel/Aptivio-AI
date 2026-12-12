import fs from "node:fs";
import path from "node:path";
import {
  cert,
  getApp,
  getApps,
  initializeApp,
  type App,
  type ServiceAccount,
} from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";

export type FirebaseAdminInitStage =
  | "service_account_path"
  | "inline_env_validation"
  | "private_key_format"
  | "initialize_app"
  | "browser_guard";

export class FirebaseAdminConfigError extends Error {
  readonly stage: FirebaseAdminInitStage;
  readonly details: Record<string, string | number | boolean | string[] | null>;

  constructor(
    message: string,
    stage: FirebaseAdminInitStage,
    details: Record<string, string | number | boolean | string[] | null> = {}
  ) {
    super(message);
    this.name = "FirebaseAdminConfigError";
    this.stage = stage;
    this.details = details;
  }
}

export function normalizePrivateKey(raw: string | undefined): {
  value: string | undefined;
  meta: {
    hadSurroundingQuotes: boolean;
    hadTrailingComma: boolean;
    hadDoubleEscapedNewline: boolean;
    hadEscapedNewline: boolean;
    hasBeginMarker: boolean;
    hasEndMarker: boolean;
    lineCount: number;
  };
} {
  const emptyMeta = {
    hadSurroundingQuotes: false,
    hadTrailingComma: false,
    hadDoubleEscapedNewline: false,
    hadEscapedNewline: false,
    hasBeginMarker: false,
    hasEndMarker: false,
    lineCount: 0,
  };
  if (!raw) return { value: undefined, meta: emptyMeta };

  let value = raw.trim();
  const hadTrailingComma = value.endsWith(",");
  if (hadTrailingComma) {
    value = value.slice(0, -1).trim();
  }

  const hadSurroundingQuotes =
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"));
  if (hadSurroundingQuotes) {
    value = value.slice(1, -1).trim();
  }

  const hadDoubleEscapedNewline = value.includes("\\\\n");
  if (hadDoubleEscapedNewline) {
    value = value.replace(/\\\\n/g, "\n");
  }

  const hadEscapedNewline = value.includes("\\n");
  if (hadEscapedNewline) {
    value = value.replace(/\\n/g, "\n");
  }

  value = value.replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();

  const hasBeginMarker = value.includes("-----BEGIN PRIVATE KEY-----");
  const hasEndMarker = value.includes("-----END PRIVATE KEY-----");
  const lineCount = value.length > 0 ? value.split("\n").length : 0;

  return {
    value,
    meta: {
      hadSurroundingQuotes,
      hadTrailingComma,
      hadDoubleEscapedNewline,
      hadEscapedNewline,
      hasBeginMarker,
      hasEndMarker,
      lineCount,
    },
  };
}

function resolveServiceAccount(): ServiceAccount {
  const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH?.trim();
  let serviceAccountFileExists: boolean | null = null;

  if (serviceAccountPath) {
    const resolved = path.isAbsolute(serviceAccountPath)
      ? serviceAccountPath
      : path.resolve(process.cwd(), serviceAccountPath);

    serviceAccountFileExists = fs.existsSync(resolved);
    if (serviceAccountFileExists) {
      try {
        const raw = fs.readFileSync(resolved, "utf-8");
        return JSON.parse(raw) as ServiceAccount;
      } catch {
        throw new FirebaseAdminConfigError(
          "Firebase service account JSON file could not be read or parsed.",
          "service_account_path",
          { serviceAccountFileExists: true }
        );
      }
    }

    // If the file is missing (e.g. on serverless deployments where local JSON
    // files are gitignored), fall through to inline env var credentials.
  }

  const serverProjectId = process.env.FIREBASE_PROJECT_ID?.trim();
  const clientProjectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  const projectId = serverProjectId || clientProjectId;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const normalizedKey = normalizePrivateKey(process.env.FIREBASE_PRIVATE_KEY);
  const privateKey = normalizedKey.value;

  const missing: string[] = [];
  if (!projectId) missing.push("FIREBASE_PROJECT_ID");
  if (!clientEmail) missing.push("FIREBASE_CLIENT_EMAIL");
  if (!privateKey) missing.push("FIREBASE_PRIVATE_KEY");

  if (missing.length > 0) {
    throw new FirebaseAdminConfigError(
      `Firebase Admin credentials are missing (${missing.join(", ")}).`,
      "inline_env_validation",
      {
        missing,
        serviceAccountPathConfigured: Boolean(serviceAccountPath),
        serviceAccountFileExists,
        clientProjectIdPresent: Boolean(clientProjectId),
        serverProjectIdPresent: Boolean(serverProjectId),
      }
    );
  }

  if (!normalizedKey.meta.hasBeginMarker || !normalizedKey.meta.hasEndMarker) {
    throw new FirebaseAdminConfigError(
      "FIREBASE_PRIVATE_KEY is missing expected PEM header/footer markers.",
      "private_key_format",
      {
        hasBeginMarker: normalizedKey.meta.hasBeginMarker,
        hasEndMarker: normalizedKey.meta.hasEndMarker,
        lineCount: normalizedKey.meta.lineCount,
        hadSurroundingQuotes: normalizedKey.meta.hadSurroundingQuotes,
        hadTrailingComma: normalizedKey.meta.hadTrailingComma,
        hadDoubleEscapedNewline: normalizedKey.meta.hadDoubleEscapedNewline,
        hadEscapedNewline: normalizedKey.meta.hadEscapedNewline,
        projectIdMatchesClient:
          serverProjectId && clientProjectId
            ? serverProjectId === clientProjectId
            : null,
      }
    );
  }

  return {
    projectId: projectId!,
    clientEmail: clientEmail!,
    privateKey: privateKey!,
  };
}

function getFirebaseAdminApp(): App {
  if (getApps().length > 0) {
    return getApp();
  }

  const serviceAccount = resolveServiceAccount();
  try {
    return initializeApp({
      credential: cert(serviceAccount),
    });
  } catch (err) {
    const serverProjectId = process.env.FIREBASE_PROJECT_ID?.trim();
    const clientProjectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim();
    const errorCode =
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      typeof (err as { code?: unknown }).code === "string"
        ? (err as { code: string }).code
        : null;
    throw new FirebaseAdminConfigError(
      "Firebase Admin initialization failed.",
      "initialize_app",
      {
        errorName: err instanceof Error ? err.name : "UnknownError",
        errorCode,
        projectIdMatchesClient:
          serverProjectId && clientProjectId
            ? serverProjectId === clientProjectId
            : null,
      }
    );
  }
}

export function getFirebaseAdminAuth(): Auth {
  if (typeof window !== "undefined") {
    throw new FirebaseAdminConfigError(
      "Firebase Admin SDK cannot be used in browser code.",
      "browser_guard"
    );
  }
  return getAuth(getFirebaseAdminApp());
}
