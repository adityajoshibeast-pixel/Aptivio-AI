import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthVerificationError, verifyFirebaseToken } from "@/lib/server/verify-firebase-token";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  OPPORTUNITY_DISPLAY_COLUMNS,
  toDisplayOpportunity,
} from "@/lib/opportunities/presentation";

const opportunityIdSchema = z.string().uuid();

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const verified = await verifyFirebaseToken(request);
    const { id } = await context.params;
    if (!opportunityIdSchema.safeParse(id).success) {
      return NextResponse.json({ error: "Invalid opportunity ID." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { data: row, error: opportunityError } = await supabase
      .from("opportunities")
      .select(OPPORTUNITY_DISPLAY_COLUMNS)
      .eq("id", id)
      .maybeSingle();
    if (opportunityError) {
      return NextResponse.json({ error: "Could not verify this opportunity." }, { status: 500 });
    }
    if (!row || !toDisplayOpportunity(row)) {
      return NextResponse.json({ error: "Opportunity is unavailable." }, { status: 404 });
    }

    const { data: existing, error: lookupError } = await supabase
      .from("saved_opportunities")
      .select("id,status")
      .eq("user_id", verified.uid)
      .eq("opportunity_id", id)
      .maybeSingle();
    if (lookupError) {
      return NextResponse.json({ error: "Could not save this opportunity." }, { status: 500 });
    }

    const { error: saveError } = await supabase
      .from("saved_opportunities")
      .upsert(
        { user_id: verified.uid, opportunity_id: id, status: "saved" },
        { onConflict: "user_id,opportunity_id" }
      );
    if (saveError) {
      return NextResponse.json({ error: "Could not save this opportunity." }, { status: 500 });
    }

    return NextResponse.json(
      { saved: true, opportunityId: id },
      { status: existing?.status === "saved" ? 200 : 201 }
    );
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Unexpected error saving opportunity." }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const verified = await verifyFirebaseToken(request);
    const { id } = await context.params;
    if (!opportunityIdSchema.safeParse(id).success) {
      return NextResponse.json({ error: "Invalid opportunity ID." }, { status: 400 });
    }

    const { data, error } = await getSupabaseAdmin()
      .from("saved_opportunities")
      .delete()
      .eq("user_id", verified.uid)
      .eq("opportunity_id", id)
      .select("id");
    if (error) {
      return NextResponse.json({ error: "Could not remove this saved opportunity." }, { status: 500 });
    }
    return NextResponse.json({ saved: false, removed: Array.isArray(data) && data.length > 0 });
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Unexpected error removing saved opportunity." }, { status: 500 });
  }
}
