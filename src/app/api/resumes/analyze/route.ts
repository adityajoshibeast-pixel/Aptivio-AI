import { NextRequest, NextResponse } from "next/server";
import { AuthVerificationError, verifyFirebaseToken } from "@/lib/server/verify-firebase-token";
import { analyzeResumeSchema } from "@/lib/validations/resume";
import { analyzeResumeWithAi } from "@/lib/resume/ai";

const buckets = new Map<string, { count: number; resetAt: number }>();

function isRateLimited(uid: string): boolean {
  const now = Date.now();
  const current = buckets.get(uid);
  if (!current || current.resetAt <= now) {
    buckets.set(uid, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return false;
  }
  if (current.count >= 15) return true;
  current.count += 1;
  return false;
}

export async function POST(request: NextRequest) {
  try {
    const verified = await verifyFirebaseToken(request);
    if (isRateLimited(verified.uid)) {
      return NextResponse.json({ error: "Too many resume analysis requests. Please wait a few minutes." }, { status: 429 });
    }
    const body = await request.json().catch(() => null);
    const parsed = analyzeResumeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Validation failed." }, { status: 400 });
    }
    const analysis = await analyzeResumeWithAi(
      parsed.data.resumeData,
      parsed.data.jobDescription,
      parsed.data.targetRole
    );
    return NextResponse.json({ analysis });
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Unable to analyze the resume safely." }, { status: 502 });
  }
}
