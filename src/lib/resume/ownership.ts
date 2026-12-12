import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type { ResumeRecord } from "@/types";

export async function getOwnedResume(
  firebaseUid: string,
  resumeId: string
): Promise<{ resume: ResumeRecord | null; error: unknown }> {
  const { data, error } = await getSupabaseAdmin()
    .from("resumes")
    .select("*")
    .eq("id", resumeId)
    .eq("firebase_uid", firebaseUid)
    .maybeSingle();
  return { resume: data as ResumeRecord | null, error };
}
