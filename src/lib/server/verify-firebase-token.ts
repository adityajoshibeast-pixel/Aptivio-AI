import type { NextRequest } from "next/server";
import {
  FirebaseAdminConfigError,
  getFirebaseAdminAuth,
} from "@/lib/firebase-admin";

export interface VerifiedFirebaseUser {
  uid: string;
  email: string | null;
  name: string | null;
  emailVerified: boolean;
}

export class AuthVerificationError extends Error {
  status: number;

  constructor(message: string, status = 401) {
    super(message);
    this.name = "AuthVerificationError";
    this.status = status;
  }
}

/**
 * Verifies the Firebase ID token from the Authorization Bearer header.
 * Never trusts any UID supplied in the request body or query params.
 */
export async function verifyFirebaseToken(
  request: NextRequest
): Promise<VerifiedFirebaseUser> {
  const authHeader = request.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new AuthVerificationError(
      "Missing or malformed Authorization Bearer token.",
      401
    );
  }

  const idToken = authHeader.slice(7).trim();
  if (!idToken) {
    throw new AuthVerificationError("Authentication token is empty.", 401);
  }

  let adminAuth;
  try {
    adminAuth = getFirebaseAdminAuth();
  } catch (error) {
    if (error instanceof FirebaseAdminConfigError) {
      console.error("[verifyFirebaseToken] Admin configuration error.", {
        name: error.name,
        stage: error.stage,
        ...error.details,
      });
      throw new AuthVerificationError(
        "Server authentication service is not properly configured.",
        503
      );
    }
    throw new AuthVerificationError(
      "Server authentication service is unavailable.",
      503
    );
  }

  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    return {
      uid: decoded.uid,
      email: decoded.email ?? null,
      name: typeof decoded.name === "string" ? decoded.name : null,
      emailVerified: Boolean(decoded.email_verified),
    };
  } catch (error) {
    const code =
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      typeof (error as { code?: unknown }).code === "string"
        ? (error as { code: string }).code
        : "unknown";
    console.error("[verifyFirebaseToken] Token verification failed.", { code });
    throw new AuthVerificationError(
      "Invalid or expired authentication token.",
      401
    );
  }
}
