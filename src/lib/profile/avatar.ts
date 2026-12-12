import crypto from "node:crypto";

export const AVATAR_BUCKET = "profile-avatars";
export const AVATAR_MAX_BYTES = 5 * 1024 * 1024; // 5 MB
export const AVATAR_SIGNED_URL_TTL_SECONDS = 3600; // 1 hour

export type AllowedAvatarMime = "image/jpeg" | "image/png" | "image/webp";

export interface DetectedAvatarType {
  mime: AllowedAvatarMime;
  ext: "jpg" | "png" | "webp";
}

/**
 * Validates actual file signature (magic bytes) — NEVER trusts filename extensions or Content-Type headers.
 * Allows JPEG, PNG, and WebP only. Rejects SVG, HTML, scripts, GIF, PDF, and any unsupported format.
 */
export function detectAvatarFileType(bytes: Uint8Array): DetectedAvatarType | null {
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { mime: "image/png", ext: "png" };
  }

  // WebP: "RIFF" ???? "WEBP"
  if (
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46 && // F
    bytes[8] === 0x57 && // W
    bytes[9] === 0x45 && // E
    bytes[10] === 0x42 && // B
    bytes[11] === 0x50 // P
  ) {
    return { mime: "image/webp", ext: "webp" };
  }

  return null;
}

export function validateAvatarBytes(bytes: Uint8Array):
  | { ok: true; detected: DetectedAvatarType }
  | { ok: false; error: string; status: number } {
  if (bytes.length === 0) {
    return { ok: false, error: "Selected image file is empty.", status: 400 };
  }
  if (bytes.length > AVATAR_MAX_BYTES) {
    return {
      ok: false,
      error: "Profile picture must be 5 MB or smaller.",
      status: 413,
    };
  }
  const detected = detectAvatarFileType(bytes);
  if (!detected) {
    return {
      ok: false,
      error:
        "Unsupported file format. Upload a valid JPEG, PNG, or WebP image (SVG and HTML files are not allowed).",
      status: 415,
    };
  }
  return { ok: true, detected };
}

/**
 * Generates a deterministic owner prefix (SHA-256 hash of UID, never raw UID)
 * plus a random UUID filename so object paths are non-guessable and owner-scoped.
 */
export function getAvatarOwnerPrefix(firebaseUid: string): string {
  return crypto
    .createHash("sha256")
    .update(`aptivio-avatar:${firebaseUid}`, "utf8")
    .digest("hex")
    .slice(0, 24);
}

export function buildAvatarObjectPath(
  firebaseUid: string,
  ext: DetectedAvatarType["ext"]
): string {
  const prefix = getAvatarOwnerPrefix(firebaseUid);
  return `${prefix}/${crypto.randomUUID()}.${ext}`;
}

export function isOwnedAvatarPath(
  firebaseUid: string,
  objectPath: string | null | undefined
): boolean {
  if (!objectPath || typeof objectPath !== "string") return false;
  if (objectPath.includes("..") || objectPath.startsWith("/")) return false;
  const prefix = getAvatarOwnerPrefix(firebaseUid);
  return objectPath.startsWith(`${prefix}/`) && /^[a-f0-9]{24}\/[a-f0-9-]+\.(jpg|png|webp)$/i.test(objectPath);
}

export function isMissingAvatarColumnError(error: {
  code?: string;
  message?: string;
} | null): boolean {
  if (!error) return false;
  if (error.code === "42703" || error.code === "PGRST204") return true;
  const msg = (error.message || "").toLowerCase();
  return msg.includes("avatar_path") && (msg.includes("does not exist") || msg.includes("schema cache"));
}

export function isMissingBucketError(error: {
  statusCode?: string | number;
  message?: string;
} | null): boolean {
  if (!error) return false;
  const msg = (error.message || "").toLowerCase();
  return msg.includes("bucket not found") || msg.includes("does not exist");
}
