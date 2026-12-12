import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthVerificationError, verifyFirebaseToken } from "@/lib/server/verify-firebase-token";
import { getOwnedInterviewSession } from "@/lib/interview/ownership";

const idSchema = z.string().uuid();

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const verified = await verifyFirebaseToken(request);
    const { id } = await context.params;
    if (!idSchema.safeParse(id).success) return NextResponse.json({ error: "Invalid interview session ID." }, { status: 400 });
    const { session, error } = await getOwnedInterviewSession(verified.uid, id);
    if (error) return NextResponse.json({ error: "Failed to load interview report." }, { status: 500 });
    if (!session) return NextResponse.json({ error: "Interview session not found." }, { status: 404 });
    if (session.status !== "completed" || !session.final_report) {
      return NextResponse.json({ error: "The final report is not available until the interview is completed." }, { status: 409 });
    }
    return NextResponse.json({ report: session.final_report, overallScore: session.overall_score });
  } catch (error) {
    if (error instanceof AuthVerificationError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Unexpected error loading interview report." }, { status: 500 });
  }
}
