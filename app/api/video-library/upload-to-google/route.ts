import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "../../../../lib/supabase-server";
import {
  getGoogleAdsConnection,
  assertGoogleAdsCampaignDataNotSuppressed,
} from "../../../../lib/ad-manager/google/google-ads-connection";
import { uploadYouTubeVideoToGoogleAds } from "../../../../lib/ad-manager/google/youtube-video-upload";

export const runtime = "nodejs";

const VIDEO_BUCKET = "business-videos";
const MAX_VIDEO_SIZE = 25 * 1024 * 1024;

const ALLOWED_MIME_TYPES = [
  "video/mp4",
  "video/webm",
  "video/quicktime",
];

function normalizeCustomerId(value: string): string {
  return value.replace(/-/g, "").trim();
}

function isValidCustomerId(value: string): boolean {
  return /^\d{10}$/.test(normalizeCustomerId(value));
}

function sanitizeError(error: unknown): string {
  const message =
    error instanceof Error ? error.message : "Google Ads video upload failed.";

  return message
    .replace(/Bearer\s+\S+/gi, "Bearer [REDACTED]")
    .replace(/refresh_token[=:]\s*\S+/gi, "refresh_token=[REDACTED]")
    .slice(0, 1000);
}

export async function POST(request: Request) {
  let supabase: Awaited<ReturnType<typeof getSupabaseServerClient>> | null =
    null;

  let assetRecordId: string | null = null;
  let organizationId: string | null = null;

  try {
    supabase = await getSupabaseServerClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        {
          success: false,
          error: "Authentication required.",
        },
        { status: 401 },
      );
    }

    const body = await request.json().catch(() => null);

    if (!body || typeof body !== "object") {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid request body.",
        },
        { status: 400 },
      );
    }

    const videoLibraryId = body.videoLibraryId;
    const adAccountId = body.adAccountId;

    if (
      typeof videoLibraryId !== "string" ||
      !videoLibraryId.trim() ||
      typeof adAccountId !== "string" ||
      !adAccountId.trim()
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Video library ID and Google Ads account ID are required.",
        },
        { status: 400 },
      );
    }

    // -----------------------------------------------------------------------
    // 1. Resolve the user's organization without creating one.
    // -----------------------------------------------------------------------

    const { data: membership, error: membershipError } = await supabase
      .from("organization_members")
      .select("organization_id")
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle();

    if (membershipError) {
      console.error("Video upload membership lookup failed:", membershipError);

      return NextResponse.json(
        {
          success: false,
          error: "Unable to verify organization membership.",
        },
        { status: 500 },
      );
    }

    if (!membership?.organization_id) {
      return NextResponse.json(
        {
          success: false,
          error: "Organization membership not found.",
        },
        { status: 403 },
      );
    }

    organizationId = membership.organization_id;

    // -----------------------------------------------------------------------
    // 2. Fetch the source video. It must belong to this organization.
    // -----------------------------------------------------------------------

    const { data: video, error: videoError } = await supabase
      .from("video_library")
      .select(
        "id, organization_id, name, storage_bucket, storage_path, mime_type, size_bytes, status",
      )
      .eq("id", videoLibraryId)
      .eq("organization_id", organizationId)
      .maybeSingle();

    if (videoError) {
      console.error("Video library lookup failed:", videoError);

      return NextResponse.json(
        {
          success: false,
          error: "Unable to retrieve the selected video.",
        },
        { status: 500 },
      );
    }

    if (!video) {
      return NextResponse.json(
        {
          success: false,
          error: "Video not found or access denied.",
        },
        { status: 404 },
      );
    }

    if (video.status !== "active") {
      return NextResponse.json(
        {
          success: false,
          error: "Archived videos cannot be uploaded.",
        },
        { status: 400 },
      );
    }

    if (video.storage_bucket !== VIDEO_BUCKET) {
      return NextResponse.json(
        {
          success: false,
          error: "Unsupported video storage bucket.",
        },
        { status: 400 },
      );
    }

    if (!ALLOWED_MIME_TYPES.includes(video.mime_type)) {
      return NextResponse.json(
        {
          success: false,
          error: "Unsupported video format.",
        },
        { status: 400 },
      );
    }

    if (
      !Number.isFinite(Number(video.size_bytes)) ||
      Number(video.size_bytes) <= 0 ||
      Number(video.size_bytes) > MAX_VIDEO_SIZE
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Video exceeds the supported 25 MB limit.",
        },
        { status: 400 },
      );
    }

    // -----------------------------------------------------------------------
    // 3. Validate the selected Google Ads account belongs to this organization.
    // -----------------------------------------------------------------------

    const { data: adAccount, error: adAccountError } = await supabase
      .from("ad_accounts")
      .select(
        "id, external_account_id, platform_connection_id, account_name, platform, status, login_customer_id",
      )
      .eq("id", adAccountId)
      .eq("organization_id", organizationId)
      .eq("platform", "google_ads")
      .eq("status", "active")
      .maybeSingle();

    if (adAccountError) {
      console.error("Google Ads account lookup failed:", adAccountError);

      return NextResponse.json(
        {
          success: false,
          error: "Unable to verify the Google Ads account.",
        },
        { status: 500 },
      );
    }

    if (!adAccount) {
      return NextResponse.json(
        {
          success: false,
          error: "Google Ads account not found or access denied.",
        },
        { status: 404 },
      );
    }

    if (!adAccount.platform_connection_id) {
      return NextResponse.json(
        {
          success: false,
          code: "GOOGLE_ADS_CONNECTION_MISSING",
          error: "This Google Ads account has no linked connection.",
        },
        { status: 400 },
      );
    }
      if (!organizationId) {
        throw new Error("Organization ID is required.");
      }

      await assertGoogleAdsCampaignDataNotSuppressed(organizationId);


    // -----------------------------------------------------------------------
    // 4. Retrieve the connected Google Ads credentials.
    // -----------------------------------------------------------------------

    let connection;

    try {
      connection = await getGoogleAdsConnection({
        organizationId: membership.organization_id,
        connectionId: adAccount.platform_connection_id,
      });
    } catch (error) {
      console.error("Google Ads connection lookup failed:", error);

      return NextResponse.json(
        {
          success: false,
          code: "GOOGLE_ADS_REFRESH_TOKEN_MISSING",
          error: "Google Ads connection has no refresh token.",
        },
        { status: 400 },
      );
    }

    const customerId = normalizeCustomerId(
      adAccount.external_account_id ?? "",
    );

    if (!isValidCustomerId(customerId)) {
      return NextResponse.json(
        {
          success: false,
          code: "GOOGLE_ADS_CUSTOMER_ID_INVALID",
          error: "The Google Ads customer ID is invalid.",
        },
        { status: 400 },
      );
    }

    // -----------------------------------------------------------------------
    // 5. Check for an existing video asset record.
    // -----------------------------------------------------------------------

    const { data: existingAsset, error: existingAssetError } = await supabase
      .from("google_ads_video_assets")
      .select(
        "id, status, upload_resource_name, youtube_video_id, google_ads_asset_resource_name, attempt_count",
      )
      .eq("organization_id", organizationId)
      .eq("ad_account_id", adAccount.id)
      .eq("video_library_id", video.id)
      .maybeSingle();

    if (existingAssetError) {
      console.error("Google video asset lookup failed:", existingAssetError);

      return NextResponse.json(
        {
          success: false,
          error: "Unable to check the existing Google video asset.",
        },
        { status: 500 },
      );
    }

    if (
      existingAsset &&
      ["uploading", "uploaded", "processing", "ready"].includes(
        existingAsset.status,
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          code: "VIDEO_UPLOAD_ALREADY_EXISTS",
          error:
            "This video has already been uploaded or is currently processing for this Google Ads account.",
          asset: existingAsset,
        },
        { status: 409 },
      );
    }

    // -----------------------------------------------------------------------
    // 6. Download the video from Supabase Storage.
    // -----------------------------------------------------------------------

    const { data: storageFile, error: storageDownloadError } =
      await supabase.storage
        .from(VIDEO_BUCKET)
        .download(video.storage_path);

    if (storageDownloadError || !storageFile) {
      console.error(
        "Google video upload storage download failed:",
        storageDownloadError,
      );

      return NextResponse.json(
        {
          success: false,
          error: "Unable to download the source video from storage.",
        },
        { status: 502 },
      );
    }

    const videoArrayBuffer = await storageFile.arrayBuffer();
    const videoBytes = Buffer.from(videoArrayBuffer);

    if (
      videoBytes.length === 0 ||
      videoBytes.length > MAX_VIDEO_SIZE ||
      videoBytes.length !== Number(video.size_bytes)
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "The stored video size does not match its library record.",
        },
        { status: 400 },
      );
    }

    // -----------------------------------------------------------------------
    // 7. Create or reset the account-specific upload record.
    // -----------------------------------------------------------------------

    const nextAttemptCount = (existingAsset?.attempt_count ?? 0) + 1;

    const assetPayload = {
      organization_id: organizationId,
      ad_account_id: adAccount.id,
      video_library_id: video.id,
      customer_id: customerId,
      status: "uploading",
      error_message: null,
      attempt_count: nextAttemptCount,
      upload_resource_name: null,
      youtube_video_id: null,
      google_ads_asset_resource_name: null,
      metadata: {},
    };

    let assetRecord;

    if (existingAsset) {
      const { data, error } = await supabase
        .from("google_ads_video_assets")
        .update(assetPayload)
        .eq("id", existingAsset.id)
        .eq("organization_id", organizationId)
        .select("id")
        .single();

      if (error) {
        console.error("Google video asset retry update failed:", error);

        return NextResponse.json(
          {
            success: false,
            error: "Unable to prepare the Google video upload.",
          },
          { status: 500 },
        );
      }

      assetRecord = data;
    } else {
      const { data, error } = await supabase
        .from("google_ads_video_assets")
        .insert(assetPayload)
        .select("id")
        .single();

      if (error) {
        console.error("Google video asset insert failed:", error);

        return NextResponse.json(
          {
            success: false,
            error: "Unable to create the Google video upload record.",
          },
          { status: 500 },
        );
      }

      assetRecord = data;
    }

    assetRecordId = assetRecord.id;

    // -----------------------------------------------------------------------
    // 8. Upload the video to Google Ads / YouTube.
    // -----------------------------------------------------------------------

    const uploadResult = await uploadYouTubeVideoToGoogleAds({
      customerId,
      refreshToken: connection.refreshToken,
      videoBytes,
      videoTitle: video.name,
      videoDescription: "",
      loginCustomerId: adAccount.login_customer_id ?? null,
    });

    // -----------------------------------------------------------------------
    // 9. Persist the Google upload resource and processing state.
    // -----------------------------------------------------------------------

    const { error: updateError } = await supabase
      .from("google_ads_video_assets")
      .update({
        upload_resource_name: uploadResult.resourceName,
        status: "processing",
        error_message: null,
      })
      .eq("id", assetRecordId)
      .eq("organization_id", organizationId);

    if (updateError) {
      console.error(
        "Google video upload status persistence failed:",
        updateError,
      );

      return NextResponse.json(
        {
          success: false,
          code: "VIDEO_UPLOAD_STATUS_SAVE_FAILED",
          error:
            "The video was uploaded to Google, but its status could not be saved. Please do not retry immediately.",
        },
        { status: 500 },
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Video upload submitted successfully.",
        asset: {
          id: assetRecordId,
          videoLibraryId: video.id,
          adAccountId: adAccount.id,
          customerId,
          uploadResourceName: uploadResult.resourceName,
          status: "processing",
          attemptCount: nextAttemptCount,
        },
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("Video upload to Google Ads failed:", error);

    if (supabase && assetRecordId && organizationId) {
      const errorMessage = sanitizeError(error);

      const { error: updateError } = await supabase
        .from("google_ads_video_assets")
        .update({
          status: "failed",
          error_message: errorMessage,
        })
        .eq("id", assetRecordId)
        .eq("organization_id", organizationId);

      if (updateError) {
        console.error(
          "Failed to save Google video upload failure status:",
          updateError,
        );
      }
    }

    return NextResponse.json(
      {
        success: false,
        error: sanitizeError(error),
      },
      { status: 500 },
    );
  }
}