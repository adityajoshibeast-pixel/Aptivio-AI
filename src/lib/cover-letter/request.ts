export class RequestBodyError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
    this.name = "RequestBodyError";
  }
}

export async function readJsonBody(
  request: Request,
  maxBytes = 64 * 1024
): Promise<unknown> {
  const declaredSize = Number(request.headers.get("content-length") || 0);
  if (declaredSize > maxBytes) {
    throw new RequestBodyError("Request body is too large.", 413);
  }
  const reader = request.body?.getReader();
  if (!reader) throw new RequestBodyError("Request body must be valid JSON.", 400);
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel();
        throw new RequestBodyError("Request body is too large.", 413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  const text = new TextDecoder().decode(bytes);
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new RequestBodyError("Request body must be valid JSON.", 400);
  }
}

const rateBuckets = new Map<string, { count: number; resetAt: number }>();
const writeBuckets = new Map<string, { count: number; resetAt: number }>();

export function isCoverLetterAiRateLimited(uid: string): boolean {
  const now = Date.now();
  const current = rateBuckets.get(uid);
  if (!current || current.resetAt <= now) {
    rateBuckets.set(uid, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return false;
  }
  if (current.count >= 8) return true;
  current.count += 1;
  return false;
}

export function isCoverLetterWriteRateLimited(uid: string): boolean {
  const now = Date.now();
  const current = writeBuckets.get(uid);
  if (!current || current.resetAt <= now) {
    writeBuckets.set(uid, { count: 1, resetAt: now + 60 * 1000 });
    return false;
  }
  if (current.count >= 60) return true;
  current.count += 1;
  return false;
}
