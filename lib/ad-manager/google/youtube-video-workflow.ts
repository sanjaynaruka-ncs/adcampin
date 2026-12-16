
import { getYouTubeVideoProcessingStatus } from "./youtube-video-processing";
import { createYouTubeVideoAsset } from "./youtube-video-asset";
import { attachYouTubeVideoToAssetGroup } from "./youtube-video-attach";

export interface YouTubeVideoWorkflowInput {
  customerId: string;
  refreshToken: string;
  uploadResourceName: string;
  videoTitle: string;
  assetGroupResourceName: string;

  /**
   * Existing values from google_ads_video_assets.
   * Pass these to reuse previously created resources.
   */
  youtubeVideoId?: string | null;
  googleAdsAssetResourceName?: string | null;

  /**
   * Existing attachment resource name, if this video is already
   * attached to the requested Asset Group.
   */
  existingAttachmentResourceName?: string | null;

  /**
   * Persist the discovered YouTube video ID immediately.
   */
  onVideoIdAvailable?: (videoId: string) => Promise<void>;

  /**
   * Persist the Google Ads asset immediately after creation.
   */
  onAssetCreated?: (assetResourceName: string) => Promise<void>;

  /**
   * Persist the Asset Group attachment immediately after creation.
   */
  onAttachmentCreated?: (attachmentResourceName: string) => Promise<void>;
}

export interface YouTubeVideoWorkflowResult {
  status: "processing" | "ready" | "failed" | "rejected";
  message: string;
  youtubeVideoId: string | null;
  googleAdsAssetResourceName: string | null;
  attachmentResourceName: string | null;
}

function normalizeCustomerId(customerId: string): string {
  return customerId.replace(/-/g, "").trim();
}

function validateResourceOwnership(
  resourceName: string,
  customerId: string,
  resourceType: "assets" | "assetGroups" | "assetGroupAssets",
): boolean {
  const prefix = `customers/${customerId}/${resourceType}/`;

  return (
    resourceName.startsWith(prefix) &&
    /^\d+$/.test(resourceName.slice(prefix.length))
  );
}

export async function processYouTubeVideoWorkflow(
  input: YouTubeVideoWorkflowInput,
): Promise<YouTubeVideoWorkflowResult> {
  const customerId = normalizeCustomerId(input.customerId);

  if (!/^\d{10}$/.test(customerId)) {
    throw new Error("Invalid Google Ads customer ID.");
  }

  if (!input.uploadResourceName.trim()) {
    throw new Error("YouTube upload resource name is required.");
  }

  if (!input.videoTitle.trim()) {
    throw new Error("Video title is required.");
  }

  if (
    !validateResourceOwnership(
      input.assetGroupResourceName,
      customerId,
      "assetGroups",
    )
  ) {
    throw new Error(
      "The Asset Group does not belong to the selected Google Ads customer.",
    );
  }

  let youtubeVideoId = input.youtubeVideoId?.trim() || null;
  let googleAdsAssetResourceName =
    input.googleAdsAssetResourceName?.trim() || null;
  let attachmentResourceName =
    input.existingAttachmentResourceName?.trim() || null;

  // -------------------------------------------------------------------------
  // 1. Check Google video processing only if the YouTube video ID is unknown.
  //    Never upload the source video from this workflow.
  // -------------------------------------------------------------------------

  if (!youtubeVideoId) {
    const processingStatus =
      await getYouTubeVideoProcessingStatus(
        input.refreshToken,
        customerId,
        input.uploadResourceName,
      );

    if (!processingStatus) {
      return {
        status: "processing",
        message:
          "Google has not returned the video processing record yet.",
        youtubeVideoId: null,
        googleAdsAssetResourceName,
        attachmentResourceName,
      };
    }

    const state = processingStatus.state.toUpperCase();

    if (state === "FAILED") {
      return {
        status: "failed",
        message: "Google video processing failed.",
        youtubeVideoId: null,
        googleAdsAssetResourceName,
        attachmentResourceName,
      };
    }

    if (state === "REJECTED") {
      return {
        status: "rejected",
        message: "Google rejected the uploaded video.",
        youtubeVideoId: null,
        googleAdsAssetResourceName,
        attachmentResourceName,
      };
    }

    if (!processingStatus.videoId) {
      return {
        status: "processing",
        message: `Google video processing is ongoing (${processingStatus.state}).`,
        youtubeVideoId: null,
        googleAdsAssetResourceName,
        attachmentResourceName,
      };
    }

    youtubeVideoId = processingStatus.videoId;

    if (input.onVideoIdAvailable) {
      await input.onVideoIdAvailable(youtubeVideoId);
    }
  }

  // -------------------------------------------------------------------------
  // 2. Validate the resolved YouTube video ID.
  // -------------------------------------------------------------------------

  if (!/^[a-zA-Z0-9_-]{11}$/.test(youtubeVideoId)) {
    throw new Error("Google returned an invalid YouTube video ID.");
  }

  // -------------------------------------------------------------------------
  // 3. Create the Google Ads video Asset only if one does not already exist.
  // -------------------------------------------------------------------------

  if (!googleAdsAssetResourceName) {
    googleAdsAssetResourceName = await createYouTubeVideoAsset({
      customerId,
      refreshToken: input.refreshToken,
      videoId: youtubeVideoId,
      videoTitle: input.videoTitle,
    });

    if (
      !validateResourceOwnership(
        googleAdsAssetResourceName,
        customerId,
        "assets",
      )
    ) {
      throw new Error(
        "The created video Asset does not belong to the selected Google Ads customer.",
      );
    }

    if (input.onAssetCreated) {
      await input.onAssetCreated(googleAdsAssetResourceName);
    }
  } else if (
    !validateResourceOwnership(
      googleAdsAssetResourceName,
      customerId,
      "assets",
    )
  ) {
    throw new Error(
      "The saved Google Ads Asset does not belong to the selected customer.",
    );
  }

  // -------------------------------------------------------------------------
  // 4. Attach the Google Ads video Asset to the PMax Asset Group.
  //    Reuse an existing attachment if the caller provides one.
  // -------------------------------------------------------------------------

  if (!attachmentResourceName) {
    attachmentResourceName =
      await attachYouTubeVideoToAssetGroup({
        customerId,
        refreshToken: input.refreshToken,
        assetGroupResourceName: input.assetGroupResourceName,
        assetResourceName: googleAdsAssetResourceName,
      });

    if (
      !validateResourceOwnership(
        attachmentResourceName,
        customerId,
        "assetGroupAssets",
      )
    ) {
      throw new Error(
        "The video attachment does not belong to the selected Google Ads customer.",
      );
    }

    if (input.onAttachmentCreated) {
      await input.onAttachmentCreated(attachmentResourceName);
    }
  }

  // -------------------------------------------------------------------------
  // 5. All steps completed successfully.
  // -------------------------------------------------------------------------

  return {
    status: "ready",
    message:
      "The YouTube video is processed, the Google Ads video Asset is ready, and it is attached to the Asset Group.",
    youtubeVideoId,
    googleAdsAssetResourceName,
    attachmentResourceName,
  };
}
