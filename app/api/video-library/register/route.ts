import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase-server";

export const runtime = "nodejs";

const BUCKET = "business-videos";
const MAX_VIDEO_SIZE = 25 * 1024 * 1024;

const ALLOWED_MIME_TYPES = [
  "video/mp4",
  "video/webm",
  "video/quicktime",
];

const ALLOWED_SOURCE_TYPES = [
  "upload",
  "ai_generated",
  "business_profile",
  "import",
] as const;

type RegisterVideoBody = {
  storage_path?: unknown;
  name?: unknown;
  source_type?: unknown;
};

export async function POST(request: Request) {
  try {
    const supabase = await getSupabaseServerClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: "Authentication required." },
        { status: 401 }
      );
    }

    const { data: membership, error: membershipError } = await supabase
      .from("organization_members")
      .select("organization_id")
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle();

    if (membershipError) {
      console.error("Video library membership lookup failed:", membershipError);
      return NextResponse.json(
        { success: false, error: "Unable to verify organization access." },
        { status: 500 }
      );
    }

    if (!membership?.organization_id) {
      return NextResponse.json(
        { success: false, error: "Organization membership required." },
        { status: 403 }
      );
    }

    const organizationId = membership.organization_id;

    let body: RegisterVideoBody;

    try {
      body = (await request.json()) as RegisterVideoBody;
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    const storagePath =
      typeof body.storage_path === "string"
        ? body.storage_path.trim()
        : "";

    const requestedName =
      typeof body.name === "string" ? body.name.trim() : "";

    const sourceType = body.source_type;

    if (!storagePath || !requestedName) {
      return NextResponse.json(
        {
          success: false,
          error: "Video storage path and name are required.",
        },
        { status: 400 }
      );
    }

    if (requestedName.length > 200) {
      return NextResponse.json(
        { success: false, error: "Video name is too long." },
        { status: 400 }
      );
    }

    if (
      typeof sourceType !== "string" ||
      !ALLOWED_SOURCE_TYPES.includes(
        sourceType as (typeof ALLOWED_SOURCE_TYPES)[number]
      )
    ) {
      return NextResponse.json(
        { success: false, error: "Invalid video source type." },
        { status: 400 }
      );
    }

    if (
      storagePath.startsWith("/") ||
      storagePath.includes("..") ||
      storagePath.includes("\\") ||
      storagePath.includes("//") ||
      !storagePath.startsWith(`${user.id}/`)
    ) {
      return NextResponse.json(
        { success: false, error: "Invalid video storage path." },
        { status: 403 }
      );
    }

    const fileName = storagePath.slice(user.id.length + 1);

    if (!fileName || fileName.includes("/")) {
      return NextResponse.json(
        { success: false, error: "Invalid video storage path." },
        { status: 400 }
      );
    }

    const { data: storageFiles, error: storageError } = await supabase.storage
      .from(BUCKET)
      .list(user.id, { limit: 100 });

    if (storageError) {
      console.error("Video storage verification failed:", storageError);
      return NextResponse.json(
        { success: false, error: "Unable to verify stored video." },
        { status: 500 }
      );
    }

    const storageFile = (storageFiles ?? []).find(
      (file) => file.name === fileName
    );

    if (!storageFile) {
      return NextResponse.json(
        { success: false, error: "Video file not found." },
        { status: 404 }
      );
    }

    const mimeType = storageFile.metadata?.mimetype ?? "";
    const sizeBytes = Number(storageFile.metadata?.size ?? 0);

    if (!ALLOWED_MIME_TYPES.includes(mimeType)) {
      return NextResponse.json(
        { success: false, error: "Unsupported video format." },
        { status: 400 }
      );
    }

    if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
      return NextResponse.json(
        { success: false, error: "Invalid video file size." },
        { status: 400 }
      );
    }

    if (sizeBytes > MAX_VIDEO_SIZE) {
      return NextResponse.json(
        { success: false, error: "Video exceeds the 25 MB limit." },
        { status: 400 }
      );
    }

    const { data: existingVideo, error: existingError } = await supabase
      .from("video_library")
      .select("id, organization_id, name, storage_path, status")
      .eq("storage_bucket", BUCKET)
      .eq("storage_path", storagePath)
      .maybeSingle();

    if (existingError) {
      console.error("Video library duplicate check failed:", existingError);
      return NextResponse.json(
        { success: false, error: "Unable to check video library." },
        { status: 500 }
      );
    }

    if (existingVideo) {
      if (existingVideo.organization_id !== organizationId) {
        return NextResponse.json(
          {
            success: false,
            error: "This video is already registered to another organization.",
          },
          { status: 409 }
        );
      }

      return NextResponse.json({
        success: true,
        already_registered: true,
        video: existingVideo,
      });
    }

    const { data: video, error: insertError } = await supabase
      .from("video_library")
      .insert({
        organization_id: organizationId,
        uploaded_by: user.id,
        name: requestedName,
        storage_bucket: BUCKET,
        storage_path: storagePath,
        source_type: sourceType,
        mime_type: mimeType,
        size_bytes: sizeBytes,
        status: "active",
      })
      .select(
        "id, organization_id, uploaded_by, name, storage_bucket, storage_path, source_type, mime_type, size_bytes, status, metadata, created_at, updated_at"
      )
      .single();

    if (insertError) {
      console.error("Video library registration failed:", insertError);
      return NextResponse.json(
        { success: false, error: "Unable to register video." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        already_registered: false,
        video,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[Video Library Registration Error]", error);
    return NextResponse.json(
      { success: false, error: "Unable to register video." },
      { status: 500 }
    );
  }
}
