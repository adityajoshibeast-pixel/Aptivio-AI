import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthVerificationError, verifyFirebaseToken } from "@/lib/server/verify-firebase-token";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  OPPORTUNITY_DISPLAY_COLUMNS,
  toDisplayOpportunity,
} from "@/lib/opportunities/presentation";
import { sanitizeExternalText } from "@/lib/opportunities/sanitize";

const querySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).max(10000).default(0),
  ids: z.string().trim().max(800).optional(),
});
const uuidSchema = z.string().uuid();

export async function GET(request: NextRequest) {
  try {
    const verified = await verifyFirebaseToken(request);
    const params = request.nextUrl.searchParams;
    const parsed = querySchema.safeParse({
      limit: params.get("limit") ?? undefined,
      offset: params.get("offset") ?? undefined,
      ids: params.get("ids") ?? undefined,
    });
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid saved opportunity filters." }, { status: 400 });
    }

    const opportunityIds = parsed.data.ids?.split(",");
    if (opportunityIds && (
      opportunityIds.length === 0 ||
      opportunityIds.length > 20 ||
      opportunityIds.some((id) => !uuidSchema.safeParse(id).success)
    )) {
      return NextResponse.json({ error: "Invalid saved opportunity IDs." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    let query = supabase.from("saved_opportunities")
      .select("id,opportunity_id,status,created_at", { count: "exact" })
      .eq("user_id", verified.uid)
      .eq("status", "saved")
      .order("created_at", { ascending: false });
    if (opportunityIds) query = query.in("opportunity_id", opportunityIds);
    query = query.range(parsed.data.offset, parsed.data.offset + parsed.data.limit - 1);
    const { data: savedRows, error: savedError, count } = await query;
    if (savedError) {
      return NextResponse.json({ error: "Could not load saved opportunities." }, { status: 500 });
    }

    const rows = savedRows || [];
    const ids = [...new Set(rows.map((row: { opportunity_id: string }) => row.opportunity_id))];
    let opportunities = new Map<string, {
      opportunity: ReturnType<typeof toDisplayOpportunity>;
      unavailableTitle: string | null;
    }>();
    if (ids.length > 0) {
      const { data, error } = await supabase.from("opportunities")
        .select(OPPORTUNITY_DISPLAY_COLUMNS)
        .in("id", ids);
      if (error) {
        return NextResponse.json({ error: "Could not load saved opportunity details." }, { status: 500 });
      }
      opportunities = new Map((data || []).map((row: Record<string, unknown>) => [
        String(row.id),
        {
          opportunity: toDisplayOpportunity(row),
          unavailableTitle: sanitizeExternalText(row.title),
        },
      ]));
    }

    const savedOpportunities = rows.map((row: {
      id: string;
      opportunity_id: string;
      status: "saved";
      created_at: string;
    }) => ({
      savedId: row.id,
      opportunityId: row.opportunity_id,
      savedAt: row.created_at,
      status: row.status,
      opportunity: opportunities.get(row.opportunity_id)?.opportunity || null,
      unavailableTitle: opportunities.get(row.opportunity_id)?.unavailableTitle || null,
    }));
    const total = count || 0;
    return NextResponse.json({
      savedOpportunities,
      savedIds: savedOpportunities.map((row) => row.opportunityId),
      total,
      limit: parsed.data.limit,
      offset: parsed.data.offset,
      hasMore: parsed.data.offset + rows.length < total,
    });
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Unexpected error loading saved opportunities." }, { status: 500 });
  }
}
