import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type { PostgrestError } from "@supabase/supabase-js";
import type { ApplicationRecord } from "@/types";

export async function getOwnedApplication(
  firebaseUid: string,
  applicationId: string
): Promise<{ application: ApplicationRecord | null; error: PostgrestError | null }> {
  const { data, error } = await getSupabaseAdmin()
    .from("applications")
    .select("*")
    .eq("id", applicationId)
    .eq("user_id", firebaseUid)
    .maybeSingle();
  return { application: data as ApplicationRecord | null, error };
}
