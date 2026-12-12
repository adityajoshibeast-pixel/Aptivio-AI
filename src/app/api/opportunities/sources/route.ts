import { NextRequest, NextResponse } from "next/server";
import { AuthVerificationError, verifyFirebaseToken } from "@/lib/server/verify-firebase-token";

export async function GET(request: NextRequest) {
  try {
    await verifyFirebaseToken(request);
    return NextResponse.json({
      sources: [
        {
          id: "jobicy",
          name: "Jobicy",
          status: "active",
          attributionText: "Source: Jobicy - original listing",
          permissions: "Public API; free public feed",
        },
        {
          id: "himalayas",
          name: "Himalayas",
          status: "active",
          attributionText: "Source: Himalayas",
          permissions: "Free API with attribution; listings may not be exported",
        },
        {
          id: "jobsforce_india",
          name: "JobsForce India",
          status: "disabled",
          attributionText: "Source: JobsForce India",
          permissions: "Pending written commercial-display permission; hard-disabled until reviewed and explicitly authorized",
        },
      ],
    });
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Unexpected error loading opportunity sources." }, { status: 500 });
  }
}
