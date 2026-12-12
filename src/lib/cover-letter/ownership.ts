import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type { CoverLetterRecord } from "@/types";

export async function getOwnedCoverLetter(
  firebaseUid: string,
  coverLetterId: string
): Promise<{ coverLetter: CoverLetterRecord | null; error: unknown }> {
  const { data, error } = await getSupabaseAdmin()
    .from("cover_letters")
    .select("*")
    .eq("id", coverLetterId)
    .eq("firebase_uid", firebaseUid)
    .maybeSingle();
  return { coverLetter: data as CoverLetterRecord | null, error };
}
