import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { runOpportunityIngestion } from "@/lib/opportunities/ingestion";

export const runtime = "nodejs";
export const maxDuration = 60;

function isAuthorized(request: Request, secret: string): boolean {
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) return false;

  const provided = Buffer.from(authorization.slice("Bearer ".length));
  const expected = Buffer.from(secret);
  return provided.length === expected.length && timingSafeEqual(provided, expected);
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "Cron authentication is not configured." }, { status: 503 });
  }
  if (!isAuthorized(request, secret)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const report = await runOpportunityIngestion({
      dryRun: process.env.OPPORTUNITY_INGESTION_WRITE_ENABLED !== "true",
      maxPages: 1,
      retryAttempts: 1,
      retryDelayMs: 500,
      pageDelayMs: 0,
    });
    if (report.locked) {
      return NextResponse.json({ error: "An opportunity ingestion run is already active." }, { status: 409 });
    }

    const providers = report.providers.map(({ provider, status, counts, error, nextCursor }) => ({
      provider,
      status,
      counts,
      error,
      hasContinuation: nextCursor !== null,
    }));
    const hasFailures = report.providers.some((provider) =>
      provider.status === "failed" ||
      (provider.status === "partial" && (provider.error !== null || provider.counts.failed > 0))
    );
    return NextResponse.json(
      { dryRun: report.dryRun, providers },
      { status: hasFailures ? 502 : 200 }
    );
  } catch {
    return NextResponse.json({ error: "Opportunity ingestion failed." }, { status: 500 });
  }
}
