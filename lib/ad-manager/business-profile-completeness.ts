
import {
  getBusinessProfileCompletion,
  type BusinessProfile,
} from "./business-profile-completion";

type ProfileCheckResult = {
  complete: boolean;
  missing: string[];
};

const completionLabels: Record<string, string> = {
  business_identity: "Business identity",
  contact_details: "Contact details",
  website_or_destination: "Website or campaign destination",
  logo_and_creatives: "Logo and advertising creatives",
  tax_details: "Tax details",
  customer_targeting: "Customer targeting information",
  google_business_profile: "Google Business Profile",
  app_details: "App details",
  video_assets: "Video assets",
};

export function checkBusinessProfileCompleteness(
  profile: BusinessProfile | null | undefined,
): ProfileCheckResult {
  if (!profile) {
    return {
      complete: false,
      missing: ["Business profile"],
    };
  }

  const result = getBusinessProfileCompletion(profile);

  return {
    complete: result.isComplete,
    missing: result.missingKeys.map(
      (key) => completionLabels[key] ?? key,
    ),
  };
}
