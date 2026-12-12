import { isCoverLetterWriteRateLimited, RequestBodyError, readJsonBody } from "@/lib/cover-letter/request";

export { RequestBodyError, readJsonBody };

export function isApplicationWriteRateLimited(firebaseUid: string): boolean {
  return isCoverLetterWriteRateLimited(`application-tracker:${firebaseUid}`);
}
