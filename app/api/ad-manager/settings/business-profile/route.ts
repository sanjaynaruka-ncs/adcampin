import { NextResponse } from "next/server";

import { getSupabaseServerClient } from "@/lib/supabase-server";

const BUSINESS_VIDEO_BUCKET = "business-videos";

function nullableText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  return value.trim() || null;
}

function jsonArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function jsonObject(value: unknown): Record<string, unknown> {
  if (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  ) {
    return value as Record<string, unknown>;
  }

  return {};
}

const allowedGstinStatuses = [
  "has_gstin",
  "no_gstin",
  "not_applicable",
  "pending",
];

const allowedConversionStatuses = [
  "configured",
  "not_configured",
  "not_applicable",
  "unknown",
];


export async function GET() {
  try {
    const supabase = await getSupabaseServerClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          error: "Unauthorized.",
        },
        { status: 401 },
      );
    }

    const { data: profile, error } = await supabase
      .from("business_profiles")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) {
      console.error("Business profile load error:", error);

      return NextResponse.json(
        {
          success: false,
          error: "Unable to load your business profile.",
        },
        { status: 500 },
      );
    }

    return NextResponse.json({
      success: true,
      profile: profile ?? {},
    });
  } catch (error) {
    console.error("Business profile API error:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Unable to load your business profile.",
      },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const supabase = await getSupabaseServerClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: "Please sign in to assign a video." },
        { status: 401 },
      );
    }

    const body = await request.json();

    const allowedFields = [
      "business_video_url",
      "business_video_horizontal_url",
      "business_video_square_url",
    ] as const;

    const targetField = body?.targetField;
    const videoUrl = typeof body?.video_url === "string"
      ? body.video_url.trim()
      : "";

    if (!allowedFields.includes(targetField)) {
      return NextResponse.json(
        { success: false, error: "Invalid Business Profile video slot." },
        { status: 400 },
      );
    }

    let parsedUrl: URL;

    try {
      parsedUrl = new URL(videoUrl);
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid video URL." },
        { status: 400 },
      );
    }

    const storageMarker =
      `/storage/v1/object/public/${BUSINESS_VIDEO_BUCKET}/`;

    const markerIndex = parsedUrl.pathname.indexOf(storageMarker);

    if (
      parsedUrl.protocol !== "https:" ||
      markerIndex === -1 ||
      parsedUrl.search ||
      parsedUrl.hash
    ) {
      return NextResponse.json(
        { success: false, error: "Only permanently saved Business Profile videos can be assigned." },
        { status: 400 },
      );
    }

    let filePath: string;

    try {
      filePath = decodeURIComponent(
        parsedUrl.pathname.slice(markerIndex + storageMarker.length),
      );
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid video storage path." },
        { status: 400 },
      );
    }

    const pathParts = filePath.split("/");
    const fileName = pathParts[1] || "";

    if (
      pathParts.length !== 2 ||
      pathParts[0] !== user.id ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(mp4|webm|mov)$/i.test(fileName)
    ) {
      return NextResponse.json(
        { success: false, error: "This video does not belong to your account." },
        { status: 403 },
      );
    }

    const { data: publicUrlData } = supabase.storage
      .from(BUSINESS_VIDEO_BUCKET)
      .getPublicUrl(filePath);

    if (publicUrlData.publicUrl !== videoUrl) {
      return NextResponse.json(
        { success: false, error: "The video URL could not be verified." },
        { status: 400 },
      );
    }

    const { data: updatedProfile, error: updateError } = await supabase
      .from("business_profiles")
      .update({ [targetField]: videoUrl })
      .eq("user_id", user.id)
      .select("user_id")
      .maybeSingle();

    if (updateError) {
      console.error("Business Profile video assignment error:", updateError);

      return NextResponse.json(
        { success: false, error: "Unable to assign the video to your Business Profile." },
        { status: 500 },
      );
    }

    if (!updatedProfile) {
      return NextResponse.json(
        {
          success: false,
          error: "Save your Business Profile before assigning a video.",
        },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      message: "Video assigned to your Business Profile successfully.",
      targetField,
    });
  } catch (error) {
    console.error("Business Profile video assignment API error:", error);

    return NextResponse.json(
      { success: false, error: "An unexpected error occurred while assigning the video." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await getSupabaseServerClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          error: "Unauthorized.",
        },
        { status: 401 }
      );
    }

    const body = await request.json();

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid business profile data.",
        },
        { status: 400 }
      );
    }

    const gstinStatus = nullableText(body.gstin_status);
    const conversionTrackingStatus = nullableText(
      body.conversion_tracking_status
    );

    if (
      gstinStatus !== null &&
      !allowedGstinStatuses.includes(gstinStatus)
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid GSTIN status.",
        },
        { status: 400 }
      );
    }

    if (
      conversionTrackingStatus !== null &&
      !allowedConversionStatuses.includes(conversionTrackingStatus)
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid conversion tracking status.",
        },
        { status: 400 }
      );
    }

    const profile = {
      user_id: user.id,

      // Existing profile fields
      business_name: nullableText(body.business_name),
      industry: nullableText(body.industry),
      sub_industry: nullableText(body.sub_industry),
      city: nullableText(body.city),
      locality: nullableText(body.locality),
      pin_code: nullableText(body.pin_code),
      website: nullableText(body.website),
      business_description: nullableText(body.business_description),
      unique_selling_point: nullableText(body.unique_selling_point),

      // Business details
      business_type: nullableText(body.business_type),
      business_email: nullableText(body.business_email),
      business_phone: nullableText(body.business_phone),
      business_address: nullableText(body.business_address),
      country: nullableText(body.country),
      product_service_details: nullableText(body.product_service_details),
      logo_url: nullableText(body.logo_url),

      business_video_url: nullableText(body.business_video_url),
      business_video_horizontal_url: nullableText(
        body.business_video_horizontal_url
      ),
      business_video_square_url: nullableText(
        body.business_video_square_url
      ),

      // Tax and local business presence
      gstin: nullableText(body.gstin),
      gstin_status: gstinStatus,
      google_business_profile_url: nullableText(
        body.google_business_profile_url
      ),

      // Online presence
      facebook_url: nullableText(body.facebook_url),
      instagram_url: nullableText(body.instagram_url),
      linkedin_url: nullableText(body.linkedin_url),
      youtube_channel_url: nullableText(body.youtube_channel_url),
      app_android_url: nullableText(body.app_android_url),
      app_ios_url: nullableText(body.app_ios_url),
      product_feed_url: nullableText(body.product_feed_url),

      // Target customers
      target_customer_description: nullableText(
        body.target_customer_description
      ),
      target_customer_locations: jsonArray(
        body.target_customer_locations
      ),
      target_customer_age_ranges: jsonArray(
        body.target_customer_age_ranges
      ),
      target_customer_languages: jsonArray(
        body.target_customer_languages
      ),
      target_customer_interests: nullableText(
        body.target_customer_interests
      ),
      target_customer_demographics: jsonObject(
        body.target_customer_demographics
      ),

      // Conversion setup and explicit profile completion states
      conversion_tracking_status: conversionTrackingStatus,
      conversion_tracking_notes: nullableText(
        body.conversion_tracking_notes
      ),
      profile_completion_status: jsonObject(
        body.profile_completion_status
      ),
    };

    const { error } = await supabase
      .from("business_profiles")
      .upsert(profile, {
        onConflict: "user_id",
      });

    if (error) {
      console.error("Business profile save error:", error);

      return NextResponse.json(
        {
          success: false,
          error: "Unable to save your business profile.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
    });
  } catch (error) {
    console.error("Business profile API error:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Unable to save your business profile.",
      },
      { status: 500 }
    );
  }
}
