import { NextRequest, NextResponse } from "next/server";
import { AuthVerificationError, verifyFirebaseToken } from "@/lib/server/verify-firebase-token";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { opportunityAdapters } from "@/lib/opportunities/adapters";
import { matchesOpportunityFilters } from "@/lib/opportunities/matches-filters";

export async function GET(request: NextRequest) {
  try {
    const verified = await verifyFirebaseToken(request);
    const supabase = getSupabaseAdmin();
    const [{ data: profile }, { data: skills }] = await Promise.all([
      supabase.from("user_profiles").select("country,city,headline").eq("firebase_uid", verified.uid).maybeSingle(),
      supabase.from("user_skills").select("custom_skill_name,skill_id,skills(name)").eq("firebase_uid", verified.uid).limit(12),
    ]);
    const skillNames = (skills || []).map((row: Record<string, unknown>) => {
      const related = row.skills as { name?: string } | null;
      return typeof row.custom_skill_name === "string" ? row.custom_skill_name : related?.name;
    }).filter((value): value is string => Boolean(value));
    const keyword = skillNames.slice(0, 5).join(" ") || (typeof profile?.headline === "string" ? profile.headline : "") || undefined;
    const country = typeof profile?.country === "string" ? profile.country : "India";
    const [jobicy, himalayas] = await Promise.allSettled([
      opportunityAdapters.jobicy.search({ keyword, country, limit: 10 }),
      opportunityAdapters.himalayas.search({ keyword, country, limit: 10 }),
    ]);
    const seen = new Set<string>();
    const jobs = [
      ...(jobicy.status === "fulfilled" ? jobicy.value.jobs : []),
      ...(himalayas.status === "fulfilled" ? himalayas.value.jobs : []),
    ].filter((job) => {
      if (!matchesOpportunityFilters(job, { country })) return false;
      const key = `${job.provider}:${job.externalId}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).slice(0, 20);
    return NextResponse.json({ jobs, basedOn: { country, skills: skillNames } });
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Unexpected error loading recommendations." }, { status: 500 });
  }
}
