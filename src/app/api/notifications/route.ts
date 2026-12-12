import { NextRequest, NextResponse } from "next/server";
import { AuthVerificationError, verifyFirebaseToken } from "@/lib/server/verify-firebase-token";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { notificationDatabaseFailure } from "@/lib/notifications/request";
import { notificationListQuerySchema } from "@/lib/validations/notification";

export async function GET(request: NextRequest) {
  try {
    const verified = await verifyFirebaseToken(request);
    const params = request.nextUrl.searchParams;
    const parsed = notificationListQuerySchema.safeParse({
      limit: params.get("limit") || undefined,
      offset: params.get("offset") || undefined,
      unreadOnly: params.get("unreadOnly") || undefined,
    });
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid notification filters." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    let listQuery = supabase.from("notifications")
      .select("*,application:applications(id,company_name,role_title)", { count: "exact" })
      .eq("user_id", verified.uid)
      .order("created_at", { ascending: false })
      .range(parsed.data.offset, parsed.data.offset + parsed.data.limit - 1);
    if (parsed.data.unreadOnly) {
      listQuery = listQuery.is("read_at", null).is("resolved_at", null);
    }

    const [listResult, unreadResult] = await Promise.all([
      listQuery,
      supabase.from("notifications").select("id", { count: "exact", head: true })
        .eq("user_id", verified.uid)
        .is("read_at", null)
        .is("resolved_at", null),
    ]);
    if (listResult.error) return notificationDatabaseFailure(listResult.error);
    if (unreadResult.error) return notificationDatabaseFailure(unreadResult.error);

    return NextResponse.json({
      notifications: listResult.data || [],
      total: listResult.count || 0,
      unreadCount: unreadResult.count || 0,
      hasMore: parsed.data.offset + (listResult.data?.length || 0) < (listResult.count || 0),
    });
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Unexpected error loading notifications." }, { status: 500 });
  }
}
