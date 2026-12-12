import { NextRequest, NextResponse } from "next/server";
import {
  EmailConfigError,
  EmailDeliveryError,
  sendSupportEmail,
} from "@/lib/email/resend";
import {
  createSupportFingerprint,
  isDuplicateSupportSubmission,
  isSupportRateLimited,
  markSupportSubmissionAccepted,
} from "@/lib/email/rate-limit";
import { supportSubmissionSchema } from "@/lib/validations/support";

function getClientKey(request: NextRequest, email: string): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip")?.trim() || "unknown";
  return `${ip}:${email.trim().toLowerCase()}`;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Invalid request payload." },
        { status: 400 }
      );
    }

    const parsed = supportSubmissionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Please check your form details.",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const { fullName, email, subject, category, message, website } = parsed.data;

    // Honeypot spam check — never fabricate success or send email.
    if (website && website.trim().length > 0) {
      return NextResponse.json(
        { error: "Submission could not be accepted." },
        { status: 400 }
      );
    }

    const clientKey = getClientKey(request, email);
    if (isSupportRateLimited(clientKey)) {
      return NextResponse.json(
        {
          error: "Too many support requests submitted. Please wait 15 minutes before trying again.",
        },
        { status: 429 }
      );
    }

    const fingerprint = createSupportFingerprint({ email, subject, category, message });
    if (isDuplicateSupportSubmission(fingerprint)) {
      return NextResponse.json(
        {
          error: "This exact message was already submitted recently. Please wait a couple of minutes before resending.",
        },
        { status: 409 }
      );
    }

    await sendSupportEmail({
      fullName,
      email,
      subject,
      category,
      message,
    });

    markSupportSubmissionAccepted(fingerprint);

    return NextResponse.json(
      {
        accepted: true,
        message: "Your support request has been received. We will respond to your email address.",
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof EmailConfigError) {
      console.error("[POST /api/support] Email service not configured.");
      return NextResponse.json(
        {
          error:
            "Support email delivery is currently unavailable because the server email configuration is incomplete. Please try again later.",
          code: "EMAIL_NOT_CONFIGURED",
        },
        { status: 503 }
      );
    }
    if (error instanceof EmailDeliveryError) {
      console.error("[POST /api/support] Email provider delivery failure.");
      return NextResponse.json(
        {
          error: "We could not deliver your message right now. Please try again shortly.",
          code: "EMAIL_DELIVERY_FAILED",
        },
        { status: error.status }
      );
    }
    console.error("[POST /api/support] Unexpected support handler error.");
    return NextResponse.json(
      { error: "An unexpected error occurred while submitting your request." },
      { status: 500 }
    );
  }
}
