import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  AuthVerificationError,
  verifyFirebaseToken,
} from "@/lib/server/verify-firebase-token";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getOwnedResume } from "@/lib/resume/ownership";
import { renderResumePdf } from "@/lib/resume/pdf";
import {
  AVATAR_BUCKET,
  AVATAR_SIGNED_URL_TTL_SECONDS,
  detectAvatarFileType,
  isOwnedAvatarPath,
} from "@/lib/profile/avatar";

const idSchema = z.string().uuid();

async function loadAvatarDataUri(firebaseUid: string): Promise<string | null> {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("user_profiles")
      .select("avatar_path")
      .eq("firebase_uid", firebaseUid)
      .maybeSingle();

    if (error) return null;
    const avatarPath = (data as { avatar_path?: string | null } | null)?.avatar_path;
    if (!avatarPath || !isOwnedAvatarPath(firebaseUid, avatarPath)) return null;

    const { data: signed, error: signError } = await supabase.storage
      .from(AVATAR_BUCKET)
      .createSignedUrl(avatarPath, AVATAR_SIGNED_URL_TTL_SECONDS);

    if (signError || !signed?.signedUrl) return null;

    const response = await fetch(signed.signedUrl);
    if (!response.ok) return null;

    const bytes = new Uint8Array(await response.arrayBuffer());
    const detected = detectAvatarFileType(bytes);
    if (!detected) return null;

    return `data:${detected.mime};base64,${Buffer.from(bytes).toString("base64")}`;
  } catch {
    return null;
  }
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const verified = await verifyFirebaseToken(request);
    const { id } = await context.params;
    if (!idSchema.safeParse(id).success) {
      return NextResponse.json(
        { error: "Invalid resume record ID." },
        { status: 400 }
      );
    }
    const { resume, error } = await getOwnedResume(verified.uid, id);
    if (error)
      return NextResponse.json(
        { error: "Failed to load resume." },
        { status: 500 }
      );
    if (!resume)
      return NextResponse.json(
        { error: "Resume not found." },
        { status: 404 }
      );

    // Fetch and embed avatar only when the user explicitly enabled includePhoto
    const avatarDataUri = resume.resume_data?.includePhoto
      ? await loadAvatarDataUri(verified.uid)
      : null;

    const pdf = await renderResumePdf(resume, { avatarDataUri });
    const filename =
      resume.title
        .replace(/[^a-z0-9-_ ]/gi, "")
        .trim()
        .replace(/\s+/g, "-")
        .toLowerCase() || "resume";
    const pdfBytes = new Uint8Array(pdf);
    return new NextResponse(pdfBytes as unknown as BodyInit, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Failed to export resume." },
      { status: 500 }
    );
  }
}
