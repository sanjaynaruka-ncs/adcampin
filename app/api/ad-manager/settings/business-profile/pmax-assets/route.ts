import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";

import { getSupabaseServerClient } from "@/lib/supabase-server";
import {
  validatePerformanceMaxImageBytes,
} from "@/lib/ad-manager/google/performance-max-image-download";
import type {
  PerformanceMaxImageKind,
} from "@/lib/ad-manager/google/performance-max-assets";

export const runtime = "nodejs";

const BUCKET_NAME = "pmax-creative-assets";
const MAX_FILE_SIZE = 5 * 1024 * 1024;

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
]);

const ALLOWED_KINDS: PerformanceMaxImageKind[] = [
  "landscape",
  "square",
  "portrait",
  "logo",
];

type StoredPmaxAsset = {
  kind: PerformanceMaxImageKind;
  path: string;
  fileName: string;
  contentType: string;
  fileSizeBytes: number;
  width: number;
  height: number;
};

function jsonError(message: string, status: number) {
  return NextResponse.json(
    { success: false, error: message },
    { status },
  );
}

function isImageKind(value: unknown): value is PerformanceMaxImageKind {
  return (
    value === "landscape" ||
    value === "square" ||
    value === "portrait" ||
    value === "logo"
  );
}

function isStoredPmaxAsset(value: unknown): value is StoredPmaxAsset {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }

  const asset = value as Record<string, unknown>;

  return (
    isImageKind(asset.kind) &&
    typeof asset.path === "string" &&
    typeof asset.fileName === "string" &&
    typeof asset.contentType === "string" &&
    typeof asset.fileSizeBytes === "number" &&
    typeof asset.width === "number" &&
    typeof asset.height === "number"
  );
}

function isOwnedAssetPath(path: string, userId: string): boolean {
  const parts = path.split("/");

  return (
    parts.length === 3 &&
    parts[0] === userId &&
    ALLOWED_KINDS.includes(parts[1] as PerformanceMaxImageKind) &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|gif)$/i.test(
      parts[2],
    )
  );
}

export async function POST(request: Request) {
  let supabase: Awaited<ReturnType<typeof getSupabaseServerClient>> | null =
    null;
  let uploadedPath: string | null = null;

  try {
    supabase = await getSupabaseServerClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return jsonError("Unauthorized.", 401);
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const kind = formData.get("kind");

    if (!(file instanceof File)) {
      return jsonError("Please select an image file.", 400);
    }

    if (!isImageKind(kind)) {
      return jsonError("Invalid image category.", 400);
    }

    if (file.size <= 0 || file.size > MAX_FILE_SIZE) {
      return jsonError("Image size must be between 1 byte and 5 MB.", 400);
    }

    const contentType = file.type.toLowerCase();

    if (!ALLOWED_TYPES.has(contentType)) {
      return jsonError("Images must use JPEG, PNG, or GIF format.", 400);
    }

    const extensionByType: Record<string, string> = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/gif": "gif",
    };

const extension = extensionByType[contentType];
const fileName = `${randomUUID()}.${extension}`;

const buffer = Buffer.from(await file.arrayBuffer());

const validated = validatePerformanceMaxImageBytes(buffer, kind);

if (
  validated.metadata.contentType !== contentType ||
  validated.metadata.fileSizeBytes !== file.size
) {
  throw new Error(
    "The uploaded image content does not match its declared file type or size.",
  );
}

uploadedPath = `${user.id}/${kind}/${fileName}`;

const { error: uploadError } = await supabase.storage
  .from(BUCKET_NAME)
  .upload(uploadedPath, buffer, {
    contentType,
    cacheControl: "31536000",
    upsert: false,
  });

if (uploadError) {
  console.error("PMax image upload error:", uploadError);
  uploadedPath = null;
  return jsonError("Unable to upload the image.", 500);
}

    const { data: signedUrlData, error: signedUrlError } =
      await supabase.storage
        .from(BUCKET_NAME)
        .createSignedUrl(uploadedPath, 60 * 60);

    if (signedUrlError || !signedUrlData?.signedUrl) {
      throw new Error("Unable to create a secure image preview.");
    }

    const asset: StoredPmaxAsset = {
      kind,
      path: uploadedPath,
      fileName: file.name,
      contentType: validated.metadata.contentType,
      fileSizeBytes: validated.metadata.fileSizeBytes,
      width: validated.metadata.width,
      height: validated.metadata.height,
    };

    const responseAsset = {
      ...asset,
      url: signedUrlData.signedUrl,
    };

const { error: saveError } = await supabase.rpc(
  "append_pmax_creative_asset",
  {
    p_asset: asset,
  },
);

if (saveError) {
  console.error("PMax asset metadata save error:", saveError);
  throw new Error(
    "Unable to save the uploaded image to your business profile.",
  );
}

    return NextResponse.json({
      success: true,
      asset: responseAsset,
    });
  } catch (error) {
    console.error("PMax image upload failed:", error);

    if (supabase && uploadedPath) {
      const { error: cleanupError } = await supabase.storage
        .from(BUCKET_NAME)
        .remove([uploadedPath]);

      if (cleanupError) {
        console.error("PMax image cleanup failed:", cleanupError);
      }
    }

    return jsonError(
      error instanceof Error
        ? error.message
        : "Unable to validate or upload the image.",
      400,
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const supabase = await getSupabaseServerClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return jsonError("Unauthorized.", 401);
    }

    const body = await request.json().catch(() => null);
    const path = body?.path;

    if (
      typeof path !== "string" ||
      !isOwnedAssetPath(path, user.id)
    ) {
      return jsonError("Invalid image path.", 400);
    }

    const { data: profile, error: profileError } = await supabase
      .from("business_profiles")
      .select("pmax_creative_assets")
      .eq("user_id", user.id)
      .maybeSingle();

    if (profileError) {
      console.error("PMax asset metadata load error:", profileError);
      return jsonError("Unable to load saved PMax creative assets.", 500);
    }

    const existingAssets = Array.isArray(profile?.pmax_creative_assets)
      ? profile.pmax_creative_assets.filter(isStoredPmaxAsset)
      : [];

    const assetExists = existingAssets.some(
      (asset) => asset.path === path,
    );

    if (!assetExists) {
      return jsonError("Image was not found in your saved assets.", 404);
    }

    const { error: deleteError } = await supabase.storage
      .from(BUCKET_NAME)
      .remove([path]);

    if (deleteError) {
      const storageError = deleteError as {
        error?: string;
        code?: string;
      };

      const isMissingObject =
        storageError.error === "NoSuchKey" ||
        storageError.code === "NoSuchKey";

      if (!isMissingObject) {
        console.error("PMax image delete error:", deleteError);
        return jsonError("Unable to delete the image.", 500);
      }

      console.info(
        "PMax image was already absent from Storage; removing stale metadata.",
        { path },
      );
    }

    const { data: nextAssets, error: saveError } = await supabase.rpc(
      "remove_pmax_creative_asset",
      {
        p_path: path,
      },
    );

    if (saveError) {
      console.error("PMax asset metadata delete error:", saveError);
      return jsonError(
        "The image was deleted from Storage, but its profile metadata could not be updated. Please retry the deletion.",
        500,
      );
    }

    return NextResponse.json({
      success: true,
      assets: nextAssets,
    });
  } catch (error) {
    console.error("PMax image delete failed:", error);

    return jsonError(
      error instanceof Error
        ? error.message
        : "Unable to delete the image.",
      500,
    );
  }
}