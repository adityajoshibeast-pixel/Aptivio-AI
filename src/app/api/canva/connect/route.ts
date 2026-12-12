import { NextRequest, NextResponse } from "next/server";
import {
  AuthVerificationError,
  verifyFirebaseToken,
} from "@/lib/server/verify-firebase-token";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  buildCanvaAuthorizationUrl,
  CanvaConfigError,
  encryptToken,
  generateOAuthState,
  generatePkcePair,
  getCanvaConfig,
} from "@/lib/canva/auth";
import {
  CanvaStorageError,
  hashOAuthState,
  saveOAuthState,
} from "@/lib/canva/store";
import { CANVA_OAUTH_BIND_COOKIE } from "@/lib/canva/oauth-cookie";

export async function POST(request: NextRequest) {
  try {
    const verified = await verifyFirebaseToken(request);
    const config = getCanvaConfig();

    const supabase = getSupabaseAdmin();
    const rawFallbackName =
      verified.name?.trim() ||
      verified.email?.split("@")[0]?.trim() ||
      "Aptivio Member";
    const fallbackName =
      rawFallbackName.length >= 2 ? rawFallbackName : "Aptivio Member";
    const fallbackEmail =
      verified.email?.trim() || `${verified.uid}@firebase.local`;

    const { error: profileError } = await supabase
      .from("user_profiles")
      .upsert(
        {
          firebase_uid: verified.uid,
          full_name: fallbackName,
          email: fallbackEmail,
          country: "",
          city: "",
        },
        { onConflict: "firebase_uid", ignoreDuplicates: true }
      );
    if (profileError) {
      return NextResponse.json(
        { error: "Failed to prepare user profile." },
        { status: 500 }
      );
    }

    const state = generateOAuthState();
    const { codeVerifier, codeChallenge } = generatePkcePair();

    await saveOAuthState({
      rawState: state,
      firebaseUid: verified.uid,
      encryptedCodeVerifier: encryptToken(codeVerifier, config.encryptionKey),
      redirectUri: config.redirectUri,
    });

    const authorizationUrl = buildCanvaAuthorizationUrl({
      clientId: config.clientId,
      redirectUri: config.redirectUri,
      state,
      codeChallenge,
    });

    const response = NextResponse.json({ authorizationUrl });
    // Browser-bound HttpOnly cookie prevents login-CSRF / wrong-user OAuth callbacks
    response.cookies.set(CANVA_OAUTH_BIND_COOKIE, hashOAuthState(state), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/api/canva/callback",
      maxAge: 600,
    });
    return response;
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    if (error instanceof CanvaConfigError) {
      return NextResponse.json(
        { error: error.message, missingEnvVars: error.missingEnvVars },
        { status: 503 }
      );
    }
    if (error instanceof CanvaStorageError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Unable to initiate Canva authorization." },
      { status: 500 }
    );
  }
}
