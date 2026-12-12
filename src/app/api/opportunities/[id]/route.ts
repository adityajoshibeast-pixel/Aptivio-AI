import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthVerificationError, verifyFirebaseToken } from "@/lib/server/verify-firebase-token";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { opportunityAdapters } from "@/lib/opportunities/adapters";
import { OPPORTUNITY_DISPLAY_COLUMNS, toDisplayOpportunity } from "@/lib/opportunities/presentation";
import type { OpportunityProvider } from "@/lib/opportunities/types";

const uuidSchema = z.string().uuid();

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await verifyFirebaseToken(request);
    const { id } = await context.params;
    let decoded: string;
    try {
      decoded = decodeURIComponent(id);
    } catch {
      return NextResponse.json({ error: "Invalid opportunity ID." }, { status: 400 });
    }
    if (uuidSchema.safeParse(decoded).success) {
      const { data, error } = await getSupabaseAdmin().from("opportunities")
        .select(OPPORTUNITY_DISPLAY_COLUMNS)
        .eq("id", decoded)
        .maybeSingle();
      if (error) return NextResponse.json({ error: "Could not load this opportunity." }, { status: 500 });
      const opportunity = data ? toDisplayOpportunity(data) : null;
      if (!opportunity) return NextResponse.json({ error: "Opportunity not found or unavailable." }, { status: 404 });
      return NextResponse.json({ opportunity });
    }

    const separator = decoded.indexOf(":");
    if (separator < 1) return NextResponse.json({ error: "Invalid opportunity ID." }, { status: 400 });
    const provider = decoded.slice(0, separator) as OpportunityProvider;
    const externalId = decoded.slice(separator + 1);
    if (!["jobicy", "himalayas"].includes(provider) || !externalId) {
      return NextResponse.json({ error: "Invalid opportunity source." }, { status: 400 });
    }
    const job = await opportunityAdapters[provider].getJobDetails(externalId);
    if (!job) return NextResponse.json({ error: "Opportunity not found or closed." }, { status: 404 });
    return NextResponse.json({ opportunity: job });
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Unexpected error loading opportunity." }, { status: 500 });
  }
}
