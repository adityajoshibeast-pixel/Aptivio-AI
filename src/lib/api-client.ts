"use client";

import { getFirebaseAuth } from "@/lib/firebase";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function performAuthorizedRequest(
  url: string,
  options: RequestInit,
  forceRefresh: boolean
): Promise<Response> {
  const auth = getFirebaseAuth();
  if (typeof auth.authStateReady === "function") {
    await auth.authStateReady();
  }

  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new ApiError("You must be signed in to perform this action.", 401);
  }

  const token = await currentUser.getIdToken(forceRefresh);
  const headers = new Headers(options.headers);
  headers.set("Authorization", `Bearer ${token}`);
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  return fetch(url, {
    ...options,
    headers,
  });
}

/**
 * Performs an authenticated fetch request by attaching the current Firebase ID token
 * in the Authorization: Bearer header. If the server responds with 401, refreshes
 * the ID token once and retries a single time (no infinite retry loops).
 */
export async function authorizedFetch<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  let response = await performAuthorizedRequest(url, options, false);

  if (response.status === 401) {
    response = await performAuthorizedRequest(url, options, true);
  }

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message =
      typeof payload?.error === "string"
        ? payload.error
        : `Request failed with status ${response.status}`;
    throw new ApiError(message, response.status);
  }

  return payload as T;
}
