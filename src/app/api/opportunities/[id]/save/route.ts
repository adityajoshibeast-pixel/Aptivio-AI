import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthVerificationError, verifyFirebaseToken } from "@/lib/server/verify-firebase-token";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { opportunityAdapters } from "@/lib/opportunities/adapters";
import {
  OPPORTUNITY_DISPLAY_COLUMNS,
  toDisplayOpportunity,
} from "@/lib/opportunities/presentation";
import type { NormalizedOpportunity, OpportunityProvider } from "@/lib/opportunities/types";

const opportunityIdSchema = z.string().uuid();

function parseCompositeId(raw: string): { provider: "jobicy" | "himalayas"; externalId: string } | null {
  const separator = raw.indexOf(":");
  if (separator < 1) return null;
  const provider = raw.slice(0, separator) as OpportunityProvider;
  const externalId = raw.slice(separator + 1).trim();
  if ((provider !== "jobicy" && provider !== "himalayas") || !externalId || externalId.length > 240) {
    return null;
  }
  return { provider, externalId };
}

function toDatabaseOpportunityRow(job: NormalizedOpportunity) {
  return {
    source_id: job.provider,
    external_id: job.externalId,
    title: job.title,
    company_name: job.companyName,
    company_display_type: job.companyDisplayType,
    description: job.description,
    summary: job.summary,
    location: job.location,
    country: job.country,
    remote_eligibility: job.remoteEligibility,
    employment_type: job.employmentType,
    experience_level: job.experienceLevel,
    salary_min: job.salaryMin,
    salary_max: job.salaryMax,
    salary_currency: job.salaryCurrency,
    salary_period: job.salaryPeriod,
    skills: job.skills,
    category: job.category,
    published_at: job.publishedAt,
    expires_at: job.expiresAt,
    source_url: job.sourceUrl,
    application_url: job.applicationUrl,
    attribution_text: job.attributionText,
    last_verified_at: job.lastVerifiedAt || new Date().toISOString(),
    source_status: job.sourceStatus || "active",
  };
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const verified = await verifyFirebaseToken(request);
    const { id: rawParam } = await context.params;

    let decoded: string;
    try {
      decoded = decodeURIComponent(rawParam);
    } catch {
      return NextResponse.json({ error: "Invalid opportunity ID." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    let opportunityId: string;

    if (opportunityIdSchema.safeParse(decoded).success) {
      opportunityId = decoded;
      const { data: row, error: opportunityError } = await supabase
        .from("opportunities")
        .select(OPPORTUNITY_DISPLAY_COLUMNS)
        .eq("id", opportunityId)
        .maybeSingle();
      if (opportunityError) {
        return NextResponse.json({ error: "Could not verify this opportunity." }, { status: 500 });
      }
      if (!row || !toDisplayOpportunity(row)) {
        return NextResponse.json({ error: "Opportunity is unavailable." }, { status: 404 });
      }
    } else {
      const composite = parseCompositeId(decoded);
      if (!composite) {
        return NextResponse.json({ error: "Invalid opportunity ID." }, { status: 400 });
      }

      // First check if the listing already exists in the database
      const { data: existingRow, error: existingError } = await supabase
        .from("opportunities")
        .select("id")
        .eq("source_id", composite.provider)
        .eq("external_id", composite.externalId)
        .maybeSingle();
      if (existingError) {
        return NextResponse.json({ error: "Could not verify this opportunity." }, { status: 500 });
      }

      if (existingRow?.id) {
        opportunityId = String(existingRow.id);
      } else {
        // Fetch verified live listing from the approved provider adapter — never trust client payload
        const liveJob = await opportunityAdapters[composite.provider].getJobDetails(composite.externalId);
        if (!liveJob) {
          return NextResponse.json({ error: "Opportunity is no longer available from its source." }, { status: 404 });
        }

        const { data: stored, error: upsertError } = await supabase
          .from("opportunities")
          .upsert(toDatabaseOpportunityRow(liveJob), {
            onConflict: "source_id,external_id",
          })
          .select("id")
          .single();

        if (upsertError || !stored?.id) {
          return NextResponse.json({ error: "Could not save this opportunity." }, { status: 500 });
        }
        opportunityId = String(stored.id);
      }
    }

    const { data: existing, error: lookupError } = await supabase
      .from("saved_opportunities")
      .select("id,status")
      .eq("user_id", verified.uid)
      .eq("opportunity_id", opportunityId)
      .maybeSingle();
    if (lookupError) {
      return NextResponse.json({ error: "Could not save this opportunity." }, { status: 500 });
    }

    const { error: saveError } = await supabase
      .from("saved_opportunities")
      .upsert(
        { user_id: verified.uid, opportunity_id: opportunityId, status: "saved" },
        { onConflict: "user_id,opportunity_id" }
      );
    if (saveError) {
      return NextResponse.json({ error: "Could not save this opportunity." }, { status: 500 });
    }

    return NextResponse.json(
      { saved: true, opportunityId },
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
    const { id: rawParam } = await context.params;

    let decoded: string;
    try {
      decoded = decodeURIComponent(rawParam);
    } catch {
      return NextResponse.json({ error: "Invalid opportunity ID." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    let opportunityId: string;

    if (opportunityIdSchema.safeParse(decoded).success) {
      opportunityId = decoded;
    } else {
      const composite = parseCompositeId(decoded);
      if (!composite) {
        return NextResponse.json({ error: "Invalid opportunity ID." }, { status: 400 });
      }
      const { data: existingRow, error: lookupError } = await supabase
        .from("opportunities")
        .select("id")
        .eq("source_id", composite.provider)
        .eq("external_id", composite.externalId)
        .maybeSingle();
      if (lookupError) {
        return NextResponse.json({ error: "Could not remove this saved opportunity." }, { status: 500 });
      }
      if (!existingRow?.id) {
        return NextResponse.json({ saved: false, removed: false });
      }
      opportunityId = String(existingRow.id);
    }

    const { data, error } = await supabase
      .from("saved_opportunities")
      .delete()
      .eq("user_id", verified.uid)
      .eq("opportunity_id", opportunityId)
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
