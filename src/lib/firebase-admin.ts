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

export class FirebaseAdminConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FirebaseAdminConfigError";
  }
}

function normalizePrivateKey(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  let value = raw.trim();
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1);
  }
  return value.replace(/\\n/g, "\n");
}

function resolveServiceAccount(): ServiceAccount {
  const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH?.trim();
  if (serviceAccountPath) {
    const resolved = path.isAbsolute(serviceAccountPath)
      ? serviceAccountPath
      : path.resolve(process.cwd(), serviceAccountPath);

    if (fs.existsSync(resolved)) {
      const raw = fs.readFileSync(resolved, "utf-8");
      return JSON.parse(raw) as ServiceAccount;
    }

    // If the file is missing (e.g. on serverless deployments where local JSON
    // files are gitignored), fall through to inline env var credentials.
  }

  const projectId =
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = normalizePrivateKey(process.env.FIREBASE_PRIVATE_KEY);

  if (!projectId || !clientEmail || !privateKey) {
    const missing: string[] = [];
    if (!projectId) missing.push("FIREBASE_PROJECT_ID");
    if (!clientEmail) missing.push("FIREBASE_CLIENT_EMAIL");
    if (!privateKey) missing.push("FIREBASE_PRIVATE_KEY");
    throw new FirebaseAdminConfigError(
      `Firebase Admin credentials are missing (${missing.join(", ")}).`
    );
  }

  return {
    projectId,
    clientEmail,
    privateKey,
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
    throw new FirebaseAdminConfigError(
      err instanceof Error
        ? `Firebase Admin initialization failed: ${err.message}`
        : "Firebase Admin initialization failed."
    );
  }
}

export function getFirebaseAdminAuth(): Auth {
  if (typeof window !== "undefined") {
    throw new FirebaseAdminConfigError("Firebase Admin SDK cannot be used in browser code.");
  }
  return getAuth(getFirebaseAdminApp());
}
