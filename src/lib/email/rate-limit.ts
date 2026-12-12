import { createHash } from "node:crypto";

const RATE_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_REQUESTS_PER_WINDOW = 5;
const DUPLICATE_WINDOW_MS = 2 * 60 * 1000; // 2 minutes

const rateBuckets = new Map<string, number[]>();
const recentFingerprints = new Map<string, number>();

function prune(now: number) {
  for (const [key, timestamps] of rateBuckets.entries()) {
    const active = timestamps.filter((t) => now - t < RATE_WINDOW_MS);
    if (active.length === 0) rateBuckets.delete(key);
    else rateBuckets.set(key, active);
  }
  for (const [fp, ts] of recentFingerprints.entries()) {
    if (now - ts >= DUPLICATE_WINDOW_MS) recentFingerprints.delete(fp);
  }
}

export function createSupportFingerprint(input: {
  email: string;
  subject: string;
  category: string;
  message: string;
}): string {
  const normalized = [
    input.email.trim().toLowerCase(),
    input.category.trim().toLowerCase(),
    input.subject.trim().toLowerCase(),
    input.message.trim().replace(/\s+/g, " ").toLowerCase(),
  ].join("|");
  return createHash("sha256").update(normalized).digest("hex");
}

export function isSupportRateLimited(key: string, now = Date.now()): boolean {
  prune(now);
  const existing = rateBuckets.get(key) ?? [];
  if (existing.length >= MAX_REQUESTS_PER_WINDOW) {
    return true;
  }
  existing.push(now);
  rateBuckets.set(key, existing);
  return false;
}

export function isDuplicateSupportSubmission(
  fingerprint: string,
  now = Date.now()
): boolean {
  prune(now);
  const lastSeen = recentFingerprints.get(fingerprint);
  if (lastSeen !== undefined && now - lastSeen < DUPLICATE_WINDOW_MS) {
    return true;
  }
  return false;
}

export function markSupportSubmissionAccepted(
  fingerprint: string,
  now = Date.now()
): void {
  prune(now);
  recentFingerprints.set(fingerprint, now);
}

export function resetSupportRateLimiterForTests(): void {
  rateBuckets.clear();
  recentFingerprints.clear();
}
