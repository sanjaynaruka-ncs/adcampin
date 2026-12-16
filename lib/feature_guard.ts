type Plan = "free" | "pro";

type Feature = "landing_page" | "image_variations" | "export_ads";

type PlanFeatures = Record<Plan, Record<Feature, boolean>>;

export function checkFeature(plan: string, feature: string): boolean {
  const PLAN_FEATURES: PlanFeatures = {
    free: {
      landing_page: false,
      image_variations: false,
      export_ads: false,
    },
    pro: {
      landing_page: true,
      image_variations: true,
      export_ads: true,
    },
  };

  if (!Object.hasOwn(PLAN_FEATURES, plan)) {
    return false;
  }

  if (!Object.hasOwn(PLAN_FEATURES.free, feature)) {
    return false;
  }

  return PLAN_FEATURES[plan as Plan][feature as Feature];
}