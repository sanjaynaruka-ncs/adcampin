
export type BusinessProfile = {
  business_name?: string | null;
  business_type?: string | null;
  industry?: string | null;
  business_email?: string | null;
  business_phone?: string | null;
  business_address?: string | null;
  city?: string | null;
  country?: string | null;
  website?: string | null;
  logo_url?: string | null;
  product_service_details?: string | null;
  business_description?: string | null;
  unique_selling_point?: string | null;
  gstin?: string | null;
  gstin_status?: string | null;
  google_business_profile_url?: string | null;
  facebook_url?: string | null;
  instagram_url?: string | null;
  linkedin_url?: string | null;
  youtube_channel_url?: string | null;
  app_android_url?: string | null;
  app_ios_url?: string | null;
  target_customer_description?: string | null;
  target_customer_locations?: unknown[] | null;
  target_customer_age_ranges?: unknown[] | null;
  target_customer_languages?: unknown[] | null;
  target_customer_interests?: string | null;
  conversion_tracking_status?: string | null;
  conversion_tracking_notes?: string | null;
  profile_completion_status?: Record<string, unknown> | null;
  business_video_url?: string | null;
  target_customer_demographics?: Record<string, unknown> | null;
};

export const checklistItems = [
  "business_identity",
  "contact_details",
  "website_or_destination",
  "logo_and_creatives",
  "tax_details",
  "customer_targeting",
  "google_business_profile",
  "app_details",
  "video_assets",
] as const;

export const answeredChecklistStatuses = new Set([
  "provided",
  "not_available",
  "not_applicable",
  "needs_setup",
  "complete",
]);

export const completedChecklistStatuses = new Set([
  "provided",
  "not_applicable",
  "complete",
]);

export function isAnswered(value: unknown): boolean {
  if (typeof value === "string") {
    return value.trim().length > 0;
  }

  if (Array.isArray(value)) {
    return value.length > 0;
  }

  return false;
}

export function normalizeChecklistStatus(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export function isChecklistAnswered(value: unknown): boolean {
  return answeredChecklistStatuses.has(
    normalizeChecklistStatus(value),
  );
}

export function isChecklistComplete(value: unknown): boolean {
  return completedChecklistStatuses.has(
    normalizeChecklistStatus(value),
  );
}

export function isFieldGroupComplete(values: unknown[]): boolean {
  return values.every(isAnswered);
}

export function getBusinessProfileCompletion(profile: BusinessProfile | null) {
  const checklist = profile?.profile_completion_status ?? {};

  const fieldGroups = [
    {
      key: "business_identity",
      label: "Business identity",
      sectionId: "business-information",
      missingFields: () =>
        [
          ["Business name", profile?.business_name],
          ["Business type", profile?.business_type],
          ["Industry", profile?.industry],
        ]
          .filter(([, value]) => !isAnswered(value))
          .map(([label]) => label as string),
    },
    {
      key: "contact_details",
      label: "Contact details",
      sectionId: "business-information",
      missingFields: () =>
        [
          ["Business email", profile?.business_email],
          ["Business phone", profile?.business_phone],
          ["Business address", profile?.business_address],
          ["City", profile?.city],
          ["Country", profile?.country],
        ]
          .filter(([, value]) => !isAnswered(value))
          .map(([label]) => label as string),
    },
    {
      key: "website_or_destination",
      label: "Website",
      sectionId: "business-information",
      missingFields: () =>
        isAnswered(profile?.website) ? [] : ["Website URL"],
    },
    {
      key: "logo_and_creatives",
      label: "Logo and creatives",
      sectionId: "business-information",
      missingFields: () =>
        isAnswered(profile?.logo_url) ? [] : ["Business logo"],
    },
    {
      key: "tax_details",
      label: "Tax details",
      sectionId: "tax-local-business-presence",
      missingFields: () => {
        const gstinStatus = normalizeChecklistStatus(
          profile?.gstin_status,
        );

        if (!gstinStatus) {
          return ["GSTIN status"];
        }

        if (gstinStatus === "has_gstin" && !isAnswered(profile?.gstin)) {
          return ["GSTIN number"];
        }

        return [];
      },
    },
    {
      key: "customer_targeting",
      label: "Customer targeting",
      sectionId: "target-customers",
      missingFields: () => {
        const demographics = profile?.target_customer_demographics;

        const hasAgeRange =
          isAnswered(profile?.target_customer_age_ranges) ||
          (
            demographics?.min_age != null &&
            demographics?.max_age != null &&
            String(demographics.min_age).trim() !== "" &&
            String(demographics.max_age).trim() !== ""
          );

        return [
          ["Target customer description", profile?.target_customer_description],
          ["Target customer locations", profile?.target_customer_locations],
          ["Target customer age range", hasAgeRange ? "selected" : ""],
          ["Target customer languages", profile?.target_customer_languages],
          ["Target customer interests", profile?.target_customer_interests],
        ]
          .filter(([, value]) => !isAnswered(value))
          .map(([label]) => label as string);
      },
    },
    {
      key: "google_business_profile",
      label: "Google Business Profile",
      sectionId: "tax-local-business-presence",
      missingFields: () =>
        isChecklistComplete(checklist.google_business_profile) ||
        isAnswered(profile?.google_business_profile_url)
          ? []
          : ["Google Business Profile URL or completion status"],
    },
    {
      key: "app_details",
      label: "App details",
      sectionId: "online-presence-assets",
      missingFields: () => {
        if (isChecklistComplete(checklist.app_details)) {
          return [];
        }

        const missing: string[] = [];

        const androidComplete =
          isAnswered(profile?.app_android_url) ||
          normalizeChecklistStatus(checklist.android_app_status) ===
            "not_applicable";

        const iosComplete =
          isAnswered(profile?.app_ios_url) ||
          normalizeChecklistStatus(checklist.ios_app_status) ===
            "not_applicable";

        if (!androidComplete) {
          missing.push("Android app URL or mark Android app as not applicable");
        }

        if (!iosComplete) {
          missing.push("iOS app URL or mark iOS app as not applicable");
        }

        return missing;
      },
    },
    {
      key: "video_assets",
      label: "Video assets",
      sectionId: "pmax-videos",
      missingFields: () =>
        isAnswered(profile?.business_video_url) ||
        isChecklistComplete(checklist.video_assets)
          ? []
          : ["Select a video for the Legacy slot or complete the video status"],
    },
  ];

  const items = fieldGroups.map((group) => {
    const missingFields = group.missingFields();

    return {
      key: group.key,
      label: group.label,
      sectionId: group.sectionId,
      complete: missingFields.length === 0,
      missingFields,
    };
  });

  const completedKeys = items
    .filter((item) => item.complete)
    .map((item) => item.key);

  const missingKeys = items
    .filter((item) => !item.complete)
    .map((item) => item.key);

  return {
    completedItems: completedKeys.length,
    totalItems: checklistItems.length,
    percentage: Math.round(
      (completedKeys.length / checklistItems.length) * 100,
    ),
    isComplete: completedKeys.length === checklistItems.length,
    completedKeys,
    missingKeys,
    items,
  };
}