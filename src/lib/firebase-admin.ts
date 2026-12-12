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

function resolveServiceAccount(): ServiceAccount {
  const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
  if (serviceAccountPath) {
    const resolved = path.isAbsolute(serviceAccountPath)
      ? serviceAccountPath
      : path.resolve(process.cwd(), serviceAccountPath);

    if (!fs.existsSync(resolved)) {
      throw new Error(
        `Firebase service account file not found at ${resolved}.`
      );
    }

    const raw = fs.readFileSync(resolved, "utf-8");
    return JSON.parse(raw) as ServiceAccount;
  }

  const projectId =
    process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");

  if (!projectId || !clientEmail || !privateKey) {
    throw new Error(
      "Firebase Admin credentials are missing. Configure FIREBASE_SERVICE_ACCOUNT_PATH or FIREBASE_CLIENT_EMAIL/FIREBASE_PRIVATE_KEY."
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
  return initializeApp({
    credential: cert(serviceAccount),
  });
}

export function getFirebaseAdminAuth(): Auth {
  if (typeof window !== "undefined") {
    throw new Error("Firebase Admin SDK cannot be used in browser code.");
  }
  return getAuth(getFirebaseAdminApp());
}
