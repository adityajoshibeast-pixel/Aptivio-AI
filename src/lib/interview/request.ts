import { RequestBodyError, readJsonBody } from "@/lib/cover-letter/request";

export { RequestBodyError, readJsonBody };

export async function assertEmptyRequestBody(request: Request): Promise<void> {
  const declaredSize = Number(request.headers.get("content-length") || 0);
  if (declaredSize > 1024) throw new RequestBodyError("Request body is too large.", 413);
  if (!request.body) return;
  const reader = request.body.getReader();
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > 1024) {
        await reader.cancel();
        throw new RequestBodyError("Request body is too large.", 413);
      }
    }
  } finally {
    reader.releaseLock();
  }
  if (totalBytes > 0) throw new RequestBodyError("This endpoint does not accept a request body.", 400);
}

const aiBuckets = new Map<string, { count: number; resetAt: number }>();
const writeBuckets = new Map<string, { count: number; resetAt: number }>();

export function isInterviewAiRateLimited(firebaseUid: string): boolean {
  const now = Date.now();
  const current = aiBuckets.get(firebaseUid);
  if (!current || current.resetAt <= now) {
    aiBuckets.set(firebaseUid, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return false;
  }
  if (current.count >= 40) return true;
  current.count += 1;
  return false;
}

export function isInterviewWriteRateLimited(firebaseUid: string): boolean {
  const now = Date.now();
  const current = writeBuckets.get(firebaseUid);
  if (!current || current.resetAt <= now) {
    writeBuckets.set(firebaseUid, { count: 1, resetAt: now + 60 * 1000 });
    return false;
  }
  if (current.count >= 180) return true;
  current.count += 1;
  return false;
}
