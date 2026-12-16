import { redirect } from "next/navigation";

import { getSupabaseServerClient } from "@/lib/supabase-server";
import { getOrCreateOrganization } from "@/lib/ad-manager/organization";

import DashboardSidebar from "../components/DashboardSidebar";
import DashboardHeader from "../components/DashboardHeader";
import SettingsContent from "./SettingsContent";

type StoredPmaxCreativeAsset = {
  kind: "landscape" | "square" | "portrait" | "logo";
  path: string;
  fileName: string;
  contentType: string;
  fileSizeBytes: number;
  width: number;
  height: number;
};

type PmaxCreativeAsset = StoredPmaxCreativeAsset & {
  url: string;
};

type BusinessProfile = {
  business_name: string | null;
  industry: string | null;
  sub_industry: string | null;
  city: string | null;
  locality: string | null;
  pin_code: string | null;
  website: string | null;
  business_description: string | null;
  unique_selling_point: string | null;
  business_type: string | null;
  business_email: string | null;
  business_phone: string | null;
  business_address: string | null;
  country: string | null;
  product_service_details: string | null;
  logo_url: string | null;
  business_video_url: string | null;
  business_video_horizontal_url: string | null;
  business_video_square_url: string | null;
  pmax_creative_assets: PmaxCreativeAsset[] | null;
  gstin: string | null;  gstin_status: string | null;
  google_business_profile_url: string | null;
  facebook_url: string | null;
  instagram_url: string | null;
  linkedin_url: string | null;
  youtube_channel_url: string | null;
  app_android_url: string | null;
  app_ios_url: string | null;
  target_customer_description: string | null;
  target_customer_locations: unknown[] | null;
  target_customer_age_ranges: unknown[] | null;
  target_customer_languages: unknown[] | null;
  target_customer_interests: string | null;
  conversion_tracking_status: string | null;
  conversion_tracking_notes: string | null;
  product_feed_url: string | null;
  profile_completion_status: Record<string, unknown> | null;
  target_customer_demographics: Record<string, unknown> | null;
};

export default async function SettingsPage() {
  const supabase = await getSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const metadata = user.user_metadata as
    | { full_name?: string; name?: string }
    | null
    | undefined;

  const displayName =
    metadata?.full_name ||
    metadata?.name ||
    user.email?.split("@")[0] ||
    "there";

  const { role } = await getOrCreateOrganization(supabase, user.id);

  const { data, error } = await supabase
    .from("business_profiles")
    .select(
      [
        "business_name",
        "industry",
        "sub_industry",
        "city",
        "locality",
        "pin_code",
        "website",
        "business_description",
        "unique_selling_point",
        "business_type",
        "business_email",
        "business_phone",
        "business_address",
        "country",
        "product_service_details",
        "logo_url",
        "business_video_url",
        "business_video_horizontal_url",
        "business_video_square_url",
        "pmax_creative_assets",
        "gstin",
        "gstin_status",
        "google_business_profile_url",
        "facebook_url",
        "instagram_url",
        "linkedin_url",
        "youtube_channel_url",
        "app_android_url",
        "app_ios_url",
        "target_customer_description",
        "target_customer_locations",
        "target_customer_age_ranges",
        "target_customer_languages",
        "target_customer_interests",
        "conversion_tracking_status",
        "conversion_tracking_notes",
        "product_feed_url",
        "profile_completion_status",
        "target_customer_demographics",
      ].join(", ")
    )
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    console.error("Business profile load error:", error);
  }

  // Signed URLs are generated only for valid paths owned by the current user.
  type StoredBusinessProfile = Omit<
    BusinessProfile,
    "pmax_creative_assets"
  > & {
    pmax_creative_assets: StoredPmaxCreativeAsset[] | null;
  };

  const storedBusinessProfile = (data ?? null) as StoredBusinessProfile | null;

  const storedAssets = Array.isArray(
    storedBusinessProfile?.pmax_creative_assets
  )
    ? storedBusinessProfile.pmax_creative_assets
    : [];

  const signedPmaxAssets = (
    await Promise.all(
      storedAssets.map(async (asset): Promise<PmaxCreativeAsset | null> => {
        if (
          !asset ||
          !["landscape", "square", "portrait", "logo"].includes(asset.kind) ||
          typeof asset.path !== "string"
        ) {
          return null;
        }

        const pathParts = asset.path.split("/");
        const fileName = pathParts[2] ?? "";

        const validPath =
          pathParts.length === 3 &&
          pathParts[0] === user.id &&
          pathParts[1] === asset.kind &&
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|gif)$/i.test(
            fileName
          );

        if (!validPath) {
          console.warn("Skipping invalid PMax asset Storage path.");
          return null;
        }

        const { data: signedUrlData, error: signedUrlError } =
          await supabase.storage
            .from("pmax-creative-assets")
            .createSignedUrl(asset.path, 60 * 60);

        if (signedUrlError || !signedUrlData?.signedUrl) {
          console.error("PMax asset preview signing failed:", {
            kind: asset.kind,
            path: asset.path,
            error: signedUrlError,
          });
          return null;
        }

        return {
          ...asset,
          url: signedUrlData.signedUrl,
        };
      })
    )
  ).filter((asset): asset is PmaxCreativeAsset => asset !== null);

  const businessProfile: BusinessProfile | null = storedBusinessProfile
    ? {
        ...storedBusinessProfile,
        pmax_creative_assets: signedPmaxAssets,
      }
    : null;
  return (
    <div className="min-h-screen bg-slate-50 text-slate-950 transition-colors dark:bg-[#080b12] dark:text-white">
      <div className="flex min-h-screen">
        <DashboardSidebar
          displayName={displayName}
          email={user.email}
          role={role || "Owner"}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <DashboardHeader
            displayName={displayName}
            credits={null}
            planLabel="TRIAL"
          />

          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-[1500px]">
              <SettingsContent initialProfile={businessProfile} />
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}