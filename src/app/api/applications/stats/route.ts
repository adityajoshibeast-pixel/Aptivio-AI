import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthVerificationError, verifyFirebaseToken } from "@/lib/server/verify-firebase-token";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isApplicationMigrationMissing } from "@/lib/application-tracker/linked-documents";

function databaseFailure(error: { code?: string } | null) {
  return isApplicationMigrationMissing(error)
    ? NextResponse.json({ error: "Application Tracker migration is missing. Apply supabase/migrations/008_phase4_application_tracker.sql." }, { status: 503 })
    : NextResponse.json({ error: "Failed to load application tracker statistics." }, { status: 500 });
}

export async function GET(request: NextRequest) {
  try {
    const verified = await verifyFirebaseToken(request);
    const todayParam = request.nextUrl.searchParams.get("today");
    const today = todayParam || new Date().toISOString().slice(0, 10);
    if (!z.string().date().safeParse(today).success) {
      return NextResponse.json({ error: "today must use YYYY-MM-DD format." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const countFor = (status?: string) => {
      let query = supabase.from("applications").select("id", { count: "exact", head: true })
        .eq("user_id", verified.uid);
      if (status) query = query.eq("application_status", status);
      return query;
    };
    const recentQuery = supabase.from("applications")
      .select("id,company_name,role_title,application_status,application_deadline,next_follow_up_at,created_at,applied_at")
      .eq("user_id", verified.uid)
      .order("created_at", { ascending: false })
      .limit(5);
    const dateItems = (column: "next_follow_up_at" | "application_deadline", overdue: boolean) => {
      let query = supabase.from("applications")
        .select("id,company_name,role_title,application_status,application_deadline,next_follow_up_at")
        .eq("user_id", verified.uid)
        .not(column, "is", null);
      query = overdue ? query.lt(column, today) : query.gte(column, today);
      return query.order(column, { ascending: true }).limit(5);
    };
    const [
      totalResult,
      savedResult,
      appliedResult,
      interviewResult,
      offerResult,
      rejectedResult,
      recentResult,
      upcomingFollowUpsResult,
      overdueFollowUpsResult,
      upcomingDeadlinesResult,
      overdueDeadlinesResult,
    ] = await Promise.all([
      countFor(),
      countFor("saved"),
      countFor("applied"),
      countFor("interview"),
      countFor("offer"),
      countFor("rejected"),
      recentQuery,
      dateItems("next_follow_up_at", false),
      dateItems("next_follow_up_at", true),
      dateItems("application_deadline", false),
      dateItems("application_deadline", true),
    ]);

    const results = [
      totalResult, savedResult, appliedResult, interviewResult, offerResult, rejectedResult,
      recentResult, upcomingFollowUpsResult, overdueFollowUpsResult, upcomingDeadlinesResult, overdueDeadlinesResult,
    ];
    const failedResult = results.find((result) => result.error);
    if (failedResult?.error) return databaseFailure(failedResult.error);

    const { data: recentActivity, error: activityError } = await supabase.from("application_events")
      .select("id,application_id,user_id,event_type,description,previous_status,new_status,created_at,application:applications!inner(company_name,role_title)")
      .eq("user_id", verified.uid)
      .order("created_at", { ascending: false })
      .limit(10);
    if (activityError) return databaseFailure(activityError);

    return NextResponse.json({
      stats: {
        total: totalResult.count || 0,
        saved: savedResult.count || 0,
        applied: appliedResult.count || 0,
        interviews: interviewResult.count || 0,
        offers: offerResult.count || 0,
        rejected: rejectedResult.count || 0,
      },
      recentApplications: recentResult.data || [],
      upcomingFollowUps: upcomingFollowUpsResult.data || [],
      overdueFollowUps: overdueFollowUpsResult.data || [],
      upcomingDeadlines: upcomingDeadlinesResult.data || [],
      overdueDeadlines: overdueDeadlinesResult.data || [],
      recentActivity: recentActivity || [],
    });
  } catch (error) {
    if (error instanceof AuthVerificationError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Unexpected error loading application tracker statistics." }, { status: 500 });
  }
}
