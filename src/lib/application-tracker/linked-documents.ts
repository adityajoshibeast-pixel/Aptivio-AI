import type { SupabaseClient } from "@supabase/supabase-js";

export async function verifyLinkedDocuments(
  supabase: SupabaseClient,
  firebaseUid: string,
  resumeId: string | null | undefined,
  coverLetterId: string | null | undefined
): Promise<{ status: number; message: string } | null> {
  const [resumeResult, coverLetterResult] = await Promise.all([
    resumeId
      ? supabase.from("resumes").select("id").eq("id", resumeId).eq("firebase_uid", firebaseUid).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    coverLetterId
      ? supabase.from("cover_letters").select("id").eq("id", coverLetterId).eq("firebase_uid", firebaseUid).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);
  if (resumeResult.error || coverLetterResult.error) {
    return { status: 500, message: "Failed to verify linked documents." };
  }
  if (resumeId && !resumeResult.data) return { status: 404, message: "Selected resume not found." };
  if (coverLetterId && !coverLetterResult.data) return { status: 404, message: "Selected cover letter not found." };
  return null;
}

export function isApplicationMigrationMissing(error: { code?: string } | null): boolean {
  return error?.code === "PGRST205" || error?.code === "42P01";
}
