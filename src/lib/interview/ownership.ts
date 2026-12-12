import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type { InterviewSessionRecord } from "@/types";

export async function getOwnedInterviewSession(
  firebaseUid: string,
  sessionId: string
): Promise<{ session: InterviewSessionRecord | null; error: unknown }> {
  const { data, error } = await getSupabaseAdmin()
    .from("interview_sessions")
    .select("*")
    .eq("id", sessionId)
    .eq("firebase_uid", firebaseUid)
    .maybeSingle();
  return { session: data as InterviewSessionRecord | null, error };
}
