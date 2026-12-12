export class ProviderHttpError extends Error {
  status: number;
  retryAfterSeconds: number | null;

  constructor(message: string, status: number, retryAfterSeconds: number | null = null) {
    super(message);
    this.name = "ProviderHttpError";
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function safeHttpUrl(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export function retryAfterSeconds(headers: Headers): number | null {
  const value = headers.get("retry-after");
  if (!value) return null;
  const seconds = Number(value);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds : null;
}

export async function fetchProviderJson(
  url: string,
  init: RequestInit = {},
  timeoutMs = 12_000
): Promise<{ data: unknown; headers: Headers }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal, cache: "no-store" });
    if (!response.ok) {
      throw new ProviderHttpError(
        `Provider request failed with HTTP ${response.status}.`,
        response.status,
        retryAfterSeconds(response.headers)
      );
    }
    return { data: await response.json(), headers: response.headers };
  } catch (error) {
    if (error instanceof ProviderHttpError) throw error;
    throw new ProviderHttpError("Provider request failed or timed out.", 503);
  } finally {
    clearTimeout(timeout);
  }
}
