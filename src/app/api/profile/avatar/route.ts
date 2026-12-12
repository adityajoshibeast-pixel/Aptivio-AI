import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  AuthVerificationError,
  verifyFirebaseToken,
} from "@/lib/server/verify-firebase-token";
import {
  AVATAR_BUCKET,
  AVATAR_SIGNED_URL_TTL_SECONDS,
  buildAvatarObjectPath,
  isMissingAvatarColumnError,
  isMissingBucketError,
  isOwnedAvatarPath,
  validateAvatarBytes,
} from "@/lib/profile/avatar";

export async function GET(request: NextRequest) {
  try {
    const verified = await verifyFirebaseToken(request);
    const supabase = getSupabaseAdmin();

    const { data, error } = await supabase
      .from("user_profiles")
      .select("avatar_path")
      .eq("firebase_uid", verified.uid)
      .maybeSingle();

    if (error) {
      if (isMissingAvatarColumnError(error)) {
        return NextResponse.json({
          hasAvatar: false,
          avatarUrl: null,
          expiresIn: null,
          setupRequired: "avatar_path_column",
        });
      }
      return NextResponse.json(
        { error: "Failed to load profile picture." },
        { status: 500 }
      );
    }

    const avatarPath = (data as { avatar_path?: string | null } | null)?.avatar_path;
    if (!avatarPath || !isOwnedAvatarPath(verified.uid, avatarPath)) {
      return NextResponse.json({
        hasAvatar: false,
        avatarUrl: null,
        expiresIn: null,
      });
    }

    const { data: signed, error: signError } = await supabase.storage
      .from(AVATAR_BUCKET)
      .createSignedUrl(avatarPath, AVATAR_SIGNED_URL_TTL_SECONDS);

    if (signError || !signed?.signedUrl) {
      if (isMissingBucketError(signError)) {
        return NextResponse.json({
          hasAvatar: false,
          avatarUrl: null,
          expiresIn: null,
          setupRequired: "profile_avatars_bucket",
        });
      }
      // Missing/deleted storage object — treat gracefully as no avatar
      return NextResponse.json({
        hasAvatar: false,
        avatarUrl: null,
        expiresIn: null,
      });
    }

    return NextResponse.json({
      hasAvatar: true,
      avatarUrl: signed.signedUrl,
      expiresIn: AVATAR_SIGNED_URL_TTL_SECONDS,
    });
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Unexpected error loading profile picture." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const verified = await verifyFirebaseToken(request);
    const formData = await request.formData().catch(() => null);
    const file = formData?.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "Please select an image file to upload." },
        { status: 400 }
      );
    }

    const buffer = new Uint8Array(await file.arrayBuffer());
    const validation = validateAvatarBytes(buffer);
    if (!validation.ok) {
      return NextResponse.json(
        { error: validation.error },
        { status: validation.status }
      );
    }

    const supabase = getSupabaseAdmin();

    // Ensure profile row exists and read previous avatar_path (if any) for cleanup
    const { data: existing, error: fetchError } = await supabase
      .from("user_profiles")
      .select("avatar_path")
      .eq("firebase_uid", verified.uid)
      .maybeSingle();

    if (fetchError) {
      if (isMissingAvatarColumnError(fetchError)) {
        return NextResponse.json(
          {
            error:
              "Database setup required: add avatar_path column to user_profiles before uploading profile pictures.",
            code: "AVATAR_MIGRATION_REQUIRED",
          },
          { status: 503 }
        );
      }
      return NextResponse.json(
        { error: "Failed to verify profile before uploading image." },
        { status: 500 }
      );
    }

    const previousPath = (existing as { avatar_path?: string | null } | null)
      ?.avatar_path;
    const newPath = buildAvatarObjectPath(verified.uid, validation.detected.ext);

    const { error: uploadError } = await supabase.storage
      .from(AVATAR_BUCKET)
      .upload(newPath, buffer, {
        contentType: validation.detected.mime,
        upsert: false,
      });

    if (uploadError) {
      if (isMissingBucketError(uploadError)) {
        return NextResponse.json(
          {
            error:
              "Storage setup required: create the private 'profile-avatars' bucket in Supabase Storage.",
            code: "AVATAR_BUCKET_REQUIRED",
          },
          { status: 503 }
        );
      }
      return NextResponse.json(
        { error: "Failed to upload profile picture. Please try again." },
        { status: 500 }
      );
    }

    // Ensure parent profile row exists and persist new storage path
    if (!existing) {
      const rawName =
        verified.name?.trim() ||
        verified.email?.split("@")[0]?.trim() ||
        "Aptivio Member";
      const { error: initError } = await supabase.from("user_profiles").insert({
        firebase_uid: verified.uid,
        full_name: rawName.length >= 2 ? rawName : "Aptivio Member",
        email: verified.email || `${verified.uid}@firebase.local`,
        country: "",
        city: "",
        avatar_path: newPath,
      });
      if (initError) {
        await supabase.storage.from(AVATAR_BUCKET).remove([newPath]).catch(() => {});
        return NextResponse.json(
          { error: "Failed to save profile picture reference." },
          { status: 500 }
        );
      }
    } else {
      const { error: updateError } = await supabase
        .from("user_profiles")
        .update({ avatar_path: newPath })
        .eq("firebase_uid", verified.uid);

      if (updateError) {
        await supabase.storage.from(AVATAR_BUCKET).remove([newPath]).catch(() => {});
        return NextResponse.json(
          { error: "Failed to save profile picture reference." },
          { status: 500 }
        );
      }
    }

    // Best-effort cleanup of replaced previous avatar
    if (previousPath && isOwnedAvatarPath(verified.uid, previousPath)) {
      await supabase.storage
        .from(AVATAR_BUCKET)
        .remove([previousPath])
        .catch(() => {});
    }

    const { data: signed } = await supabase.storage
      .from(AVATAR_BUCKET)
      .createSignedUrl(newPath, AVATAR_SIGNED_URL_TTL_SECONDS);

    return NextResponse.json({
      hasAvatar: true,
      avatarUrl: signed?.signedUrl ?? null,
      expiresIn: AVATAR_SIGNED_URL_TTL_SECONDS,
    });
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Unexpected error uploading profile picture." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const verified = await verifyFirebaseToken(request);
    const supabase = getSupabaseAdmin();

    const { data, error } = await supabase
      .from("user_profiles")
      .select("avatar_path")
      .eq("firebase_uid", verified.uid)
      .maybeSingle();

    if (error) {
      if (isMissingAvatarColumnError(error)) {
        return NextResponse.json(
          {
            error:
              "Database setup required: add avatar_path column to user_profiles.",
            code: "AVATAR_MIGRATION_REQUIRED",
          },
          { status: 503 }
        );
      }
      return NextResponse.json(
        { error: "Failed to load profile picture." },
        { status: 500 }
      );
    }

    const avatarPath = (data as { avatar_path?: string | null } | null)?.avatar_path;
    if (avatarPath && isOwnedAvatarPath(verified.uid, avatarPath)) {
      await supabase.storage
        .from(AVATAR_BUCKET)
        .remove([avatarPath])
        .catch(() => {});
    }

    const { error: clearError } = await supabase
      .from("user_profiles")
      .update({ avatar_path: null })
      .eq("firebase_uid", verified.uid);

    if (clearError) {
      return NextResponse.json(
        { error: "Failed to remove profile picture." },
        { status: 500 }
      );
    }

    return NextResponse.json({ hasAvatar: false, avatarUrl: null });
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Unexpected error removing profile picture." },
      { status: 500 }
    );
  }
}
