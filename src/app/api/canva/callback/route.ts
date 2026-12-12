import { NextRequest, NextResponse } from "next/server";
import {
  CanvaAuthError,
  CanvaConfigError,
  decryptToken,
  encryptToken,
  exchangeAuthorizationCode,
  getCanvaConfig,
} from "@/lib/canva/auth";
import {
  CanvaStorageError,
  consumeOAuthState,
  hashOAuthState,
  saveCanvaConnection,
} from "@/lib/canva/store";
import { CANVA_OAUTH_BIND_COOKIE } from "@/lib/canva/oauth-cookie";

function redirectWithStatus(
  request: NextRequest,
  status: "connected" | "error",
  reason?: string
) {
  const target = new URL("/dashboard/resumes", request.url);
  target.searchParams.set("canva", status);
  if (reason) target.searchParams.set("reason", reason);
  const response = NextResponse.redirect(target);
  // Always clear the single-use browser binding cookie
  response.cookies.set(CANVA_OAUTH_BIND_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/canva/callback",
    maxAge: 0,
  });
  return response;
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const oauthError = searchParams.get("error");
  if (oauthError) {
    return redirectWithStatus(request, "error", "authorization_denied");
  }

  const state = searchParams.get("state")?.trim() || "";
  const code = searchParams.get("code")?.trim() || "";

  if (!state || !code) {
    return redirectWithStatus(request, "error", "missing_oauth_parameters");
  }

  // Enforce browser-session binding to prevent wrong-user / login-CSRF callbacks
  const bindCookie = request.cookies.get(CANVA_OAUTH_BIND_COOKIE)?.value || "";
  if (!bindCookie || bindCookie !== hashOAuthState(state)) {
    return redirectWithStatus(request, "error", "invalid_session_binding");
  }

  try {
    const config = getCanvaConfig();
    const pending = await consumeOAuthState({
      rawState: state,
      expectedRedirectUri: config.redirectUri,
    });
    if (!pending) {
      return redirectWithStatus(request, "error", "invalid_or_expired_state");
    }

    const codeVerifier = decryptToken(
      pending.encryptedCodeVerifier,
      config.encryptionKey
    );

    const tokens = await exchangeAuthorizationCode({
      config,
      code,
      codeVerifier,
    });

    await saveCanvaConnection({
      firebaseUid: pending.firebaseUid,
      encryptedAccessToken: encryptToken(
        tokens.accessToken,
        config.encryptionKey
      ),
      encryptedRefreshToken: tokens.refreshToken
        ? encryptToken(tokens.refreshToken, config.encryptionKey)
        : "",
      expiresAt: tokens.expiresAt,
      scope: tokens.scope,
    });

    return redirectWithStatus(request, "connected");
  } catch (error) {
    if (error instanceof CanvaConfigError) {
      return redirectWithStatus(request, "error", "missing_configuration");
    }
    if (error instanceof CanvaStorageError) {
      return redirectWithStatus(request, "error", "storage_unavailable");
    }
    if (error instanceof CanvaAuthError) {
      return redirectWithStatus(request, "error", "token_exchange_failed");
    }
    return redirectWithStatus(request, "error", "unexpected_callback_error");
  }
}
