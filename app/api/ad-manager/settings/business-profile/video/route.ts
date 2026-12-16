
import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase-server";

export const runtime = "nodejs";

const BUCKET_NAME = "business-videos";
const MAX_FILE_SIZE = 25 * 1024 * 1024;

const ALLOWED_TYPES: Record<string, string> = {
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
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
        { success: false, error: "Please sign in to upload a video." },
        { status: 401 },
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { success: false, error: "Choose a video file to upload." },
        { status: 400 },
      );
    }

    if (file.size === 0) {
      return NextResponse.json(
        { success: false, error: "The selected video is empty." },
        { status: 400 },
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { success: false, error: "The video must not exceed 25 MB." },
        { status: 413 },
      );
    }

    const contentType = file.type.toLowerCase();
    const extension = ALLOWED_TYPES[contentType];

    if (!extension) {
      return NextResponse.json(
        {
          success: false,
          error: "Unsupported video format. Upload MP4, WebM, or MOV.",
        },
        { status: 415 },
      );
    }

    const filePath = `${user.id}/${crypto.randomUUID()}.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(filePath, file, {
        contentType,
        cacheControl: "3600",
        upsert: false,
      });

    if (uploadError) {
      console.error("Business video upload failed:", uploadError);

      return NextResponse.json(
        { success: false, error: "Unable to upload the video to storage." },
        { status: 500 },
      );
    }

    const { data } = supabase.storage
      .from(BUCKET_NAME)
      .getPublicUrl(filePath);

    return NextResponse.json({
      success: true,
      video: {
        name: file.name,
        path: filePath,
        url: data.publicUrl,
        size_bytes: file.size,
        content_type: contentType,
      },
    });
  } catch (error) {
    console.error("Business video upload error:", error);

    return NextResponse.json(
      { success: false, error: "An unexpected error occurred while uploading the video." },
      { status: 500 },
    );
  }
}
