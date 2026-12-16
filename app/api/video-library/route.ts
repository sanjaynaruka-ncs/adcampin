import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase-server";

export const runtime = "nodejs";

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

export async function GET(request: Request) {
  try {
    const supabase = await getSupabaseServerClient();

    // 1. Authenticate user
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

    // 2. Resolve existing organization membership.
    // Do not create an organization as a side effect of listing.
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
      return NextResponse.json({
        success: true,
        videos: [],
        pagination: {
          page: 1,
          limit: DEFAULT_LIMIT,
          total: 0,
          totalPages: 0,
        },
      });
    }

    const organizationId = membership.organization_id;

    // 3. Parse pagination parameters
    const { searchParams } = new URL(request.url);

    const requestedPage = Number(searchParams.get("page") ?? 1);
    const requestedLimit = Number(
      searchParams.get("limit") ?? DEFAULT_LIMIT
    );

    const page =
      Number.isFinite(requestedPage) && requestedPage >= 1
        ? Math.floor(requestedPage)
        : 1;

    const limit =
      Number.isFinite(requestedLimit) && requestedLimit >= 1
        ? Math.min(Math.floor(requestedLimit), MAX_LIMIT)
        : DEFAULT_LIMIT;

    const includeArchived =
      searchParams.get("includeArchived") === "true";

    const from = (page - 1) * limit;
    const to = from + limit - 1;

    // 4. Fetch organization-owned library videos
    let videoQuery = supabase
      .from("video_library")
      .select(
        `
          id,
          organization_id,
          uploaded_by,
          name,
          storage_bucket,
          storage_path,
          source_type,
          content_hash,
          mime_type,
          size_bytes,
          status,
          metadata,
          created_at,
          updated_at
        `,
        { count: "exact" }
      )
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: false })
      .range(from, to);

    if (includeArchived) {
      videoQuery = videoQuery.in("status", ["active", "archived"]);
    } else {
      videoQuery = videoQuery.eq("status", "active");
    }

    const {
      data: videos,
      error: videosError,
      count,
    } = await videoQuery;

    if (videosError) {
      console.error("Video library listing failed:", videosError);

      return NextResponse.json(
        { success: false, error: "Unable to load video library." },
        { status: 500 }
      );
    }

    // 5. Fetch Google Ads asset statuses for these videos
    const videoIds = (videos ?? []).map((video) => video.id);

    let assets: Array<{
      video_library_id: string;
      ad_account_id: string;
      customer_id: string;
      status: string;
      youtube_video_id: string | null;
      google_ads_asset_resource_name: string | null;
      error_message: string | null;
      attempt_count: number;
      updated_at: string;
    }> = [];

    if (videoIds.length > 0) {
      const { data: assetData, error: assetsError } = await supabase
        .from("google_ads_video_assets")
        .select(
          `
            video_library_id,
            ad_account_id,
            customer_id,
            status,
            youtube_video_id,
            google_ads_asset_resource_name,
            error_message,
            attempt_count,
            updated_at
          `
        )
        .eq("organization_id", organizationId)
        .in("video_library_id", videoIds);

      if (assetsError) {
        console.error("Video library asset status lookup failed:", assetsError);

        return NextResponse.json(
          {
            success: false,
            error: "Unable to load Google Ads video asset statuses.",
          },
          { status: 500 }
        );
      }

      assets = assetData ?? [];
    }

    // 6. Group account-specific Google Ads assets by source video
    const assetsByVideoId = new Map<string, typeof assets>();

    for (const asset of assets) {
      const existing = assetsByVideoId.get(asset.video_library_id) ?? [];
      existing.push(asset);
      assetsByVideoId.set(asset.video_library_id, existing);
    }

    const videosWithAssets = (videos ?? []).map((video) => ({
      ...video,
      google_ads_assets: assetsByVideoId.get(video.id) ?? [],
    }));

    // 7. Return paginated response
    const total = count ?? 0;

    return NextResponse.json({
      success: true,
      videos: videosWithAssets,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("[Video Library GET Error]", error);

    return NextResponse.json(
      {
        success: false,
        error: "Unable to load video library.",
      },
      { status: 500 }
    );
  }
}