"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";

import Navbar from "../../components/navbar";
import { isCampaignCreationImplemented } from "../../../lib/ad-manager/google/capability-registry";

type Objective = "sales" | "leads" | "traffic" | "app" | "video" | "local";
type Priority = "lowest_cost" | "highest_volume";

type PmaxCreativeAsset = {
  kind: "landscape" | "square" | "portrait" | "logo";
  path: string;
  url: string;
  fileName: string;
  contentType: string;
  fileSizeBytes: number;
  width: number;
  height: number;
};

type BusinessProfile = {
  business_name?: string | null;
  website?: string | null;
  business_description?: string | null;
  product_service_details?: string | null;
  logo_url?: string | null;
  google_business_profile_url?: string | null;
  app_android_url?: string | null;
  app_ios_url?: string | null;
  pmax_creative_assets?: PmaxCreativeAsset[] | null;
};

type CampaignType =
  | "SEARCH"
  | "PERFORMANCE_MAX"
  | "DEMAND_GEN"
  | "DISPLAY"
  | "SHOPPING"
  | "APP"
  | "VIDEO";

  type ConversionTrackingPolicy =
  | "unavailable"
  | "mandatory"
  | "optional"
  | "strategy_dependent";

function getConversionTrackingPolicy(
  type: CampaignType | null,
): ConversionTrackingPolicy {
  switch (type) {
    case "PERFORMANCE_MAX":
    case "SHOPPING":
    case "APP":
      return "mandatory";
    case "DISPLAY":
      return "optional";

    case "DEMAND_GEN":
      return "strategy_dependent";

    case "SEARCH":
    case "VIDEO":
    default:
      return "optional";
  }
}

function isConversionTrackingMandatory(
  type: CampaignType | null,
): boolean {
  return getConversionTrackingPolicy(type) === "mandatory";
}

function isConversionTrackingUnavailable(
  type: CampaignType | null,
): boolean {
  return getConversionTrackingPolicy(type) === "unavailable";
}

const CAMPAIGN_TYPES: Record<
  Objective,
  { value: CampaignType; label: string; supported: boolean }[]
> = {
  sales: [
    { value: "SEARCH", label: "Search Ads", supported: true },
    { value: "PERFORMANCE_MAX", label: "All Google Channels", supported: true },
    { value: "DEMAND_GEN", label: "Discovery Ads", supported: true },
    { value: "DISPLAY", label: "Banner Ads", supported: true },
    { value: "SHOPPING", label: "Product Ads", supported: false },
  ],

  leads: [
    { value: "SEARCH", label: "Search Ads", supported: true },
    { value: "PERFORMANCE_MAX", label: "All Google Channels", supported: true },
    { value: "DEMAND_GEN", label: "Discovery Ads", supported: true },
    { value: "DISPLAY", label: "Banner Ads", supported: true },
    { value: "SHOPPING", label: "Product Ads", supported: false },
  ],
  traffic: [
    { value: "SEARCH", label: "Search Ads", supported: true },
    { value: "PERFORMANCE_MAX", label: "All Google Channels", supported: true },
    { value: "DEMAND_GEN", label: "Discovery Ads", supported: true },
    { value: "DISPLAY", label: "Banner Ads", supported: true },
    { value: "SHOPPING", label: "Product Ads", supported: false },
  ],

  app: [
    { value: "APP", label: "App Promotion", supported: true },
  ],

  video: [],

  local: [
    { value: "PERFORMANCE_MAX", label: "All Google Channels", supported: true },
  ],
};

const OBJECTIVE_CARDS: {
  id: string;
  objective: Objective;
  label: string;
  description: string;
}[] = [
  {
    id: "sales",
    objective: "sales",
    label: "Sales",
    description: "Drive sales online, in app, by phone, or in store.",
  },
  {
    id: "leads",
    objective: "leads",
    label: "Leads",
    description: "Get leads and encourage potential customers to take action.",
  },
  {
    id: "traffic",
    objective: "traffic",
    label: "Website Traffic",
    description: "Get the right people to visit your website.",
  },
  {
    id: "app",
    objective: "app",
    label: "App Promotion",
    description: "Get more installs, engagement and pre-registration for your app.",
  },
  {
    id: "local",
    objective: "local",
    label: "Local Store",
    description: "Drive visits to local stores, restaurants and businesses.",
  },
];

const IDEMPOTENCY_KEY_STORAGE = "adcampin_google_ads_campaign_idempotency_key";

const DEFAULT_ERROR = "Unable to complete your campaign request.";

const fieldClass =
  "mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-500 focus:ring-2 focus:ring-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:ring-slate-950 dark:[color-scheme:dark]";
const cardClass =
  "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7";

type DarkDropdownOption = {
  value: string;
  label: string;
  disabled?: boolean;
};


function DarkDropdown({
  id,
  value,
  placeholder,
  options,
  onChange,
}: {
  id: string;
  value: string;
  placeholder: string;
  options: DarkDropdownOption[];
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const [menuMaxHeight, setMenuMaxHeight] = useState(320);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, []);

  useEffect(() => {
    if (!open) return;

    function updateMenuPosition() {
      const trigger = dropdownRef.current?.querySelector("button");
      if (!trigger) return;

      const rect = trigger.getBoundingClientRect();
      const gap = 8;
      const viewportPadding = 12;
      const spaceBelow = window.innerHeight - rect.bottom - gap - viewportPadding;
      const spaceAbove = rect.top - gap - viewportPadding;

      const shouldOpenUpward =
        spaceBelow < Math.min(options.length * 42 + 8, 240) &&
        spaceAbove > spaceBelow;

      setOpenUpward(shouldOpenUpward);
      setMenuMaxHeight(
        Math.max(
          100,
          Math.floor(shouldOpenUpward ? spaceAbove : spaceBelow),
        ),
      );
    }

    updateMenuPosition();
    window.addEventListener("resize", updateMenuPosition);
    window.addEventListener("scroll", updateMenuPosition, true);

    return () => {
      window.removeEventListener("resize", updateMenuPosition);
      window.removeEventListener("scroll", updateMenuPosition, true);
    };
  }, [open, options.length]);

  const selectedOption = options.find(
    (option) => option.value === value,
  );

  return (
    <div ref={dropdownRef} className="relative mt-2 w-full">
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-left text-sm text-slate-900 outline-none transition focus:border-slate-500 focus:ring-2 focus:ring-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:ring-slate-950"
      >
        <span
          className={
            selectedOption ? "" : "text-slate-500 dark:text-slate-400"
          }
        >
          {selectedOption?.label ?? placeholder}
        </span>

        <svg
          className={`ml-3 h-4 w-4 shrink-0 transition-transform ${
            open ? "rotate-180" : ""
          }`}
          viewBox="0 0 20 20"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="m5 7.5 5 5 5-5"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {open && (
        <div
          role="listbox"
          aria-labelledby={id}
          style={{
            maxHeight: `${menuMaxHeight}px`,
            ...(openUpward
              ? { bottom: "calc(100% + 8px)" }
              : { top: "calc(100% + 8px)" }),
          }}
          className="absolute left-0 z-50 w-full overflow-y-auto overscroll-contain rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-slate-700 dark:bg-slate-900"
        >
          {options.map((option) => {
            const selected = option.value === value;

            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={selected}
                disabled={option.disabled}
                onClick={() => {
                  onChange(option.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm transition ${
                  selected
                    ? "bg-slate-600 text-white"
                    : "text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
                } disabled:cursor-not-allowed disabled:opacity-40`}
              >
                <span>{option.label}</span>
                {selected && <span aria-hidden="true">✓</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http";
  } catch {
    return false;
  }
}

function isValidAppStoreUrl(
  value: string,
  platform: "android" | "ios" | "",
): boolean {
  try {
    const parsed = new URL(value.trim());

    if (
      parsed.protocol !== "https:" ||
      parsed.username ||
      parsed.password
    ) {
      return false;
    }

    if (platform === "android") {
      const packageId = parsed.searchParams.get("id") || "";

      return (
        parsed.hostname === "play.google.com" &&
        parsed.pathname === "/store/apps/details" &&
        /^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$/.test(
          packageId,
        )
      );
    }

    if (platform === "ios") {
      return (
        parsed.hostname === "apps.apple.com" &&
        /^\/[a-z]{2}(?:-[a-z]{2})?\/app\/[^/]+\/id\d+\/?$/i.test(
          parsed.pathname,
        )
      );
    }

    return false;
  } catch {
    return false;
  }
}

function getLocalDateInputValue(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function addDaysToDateInputValue(value: string, days: number): string {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));

  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, "0"),
    String(date.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

function getInclusiveDateDuration(start: string, end: string): number {
  const [startYear, startMonth, startDay] = start.split("-").map(Number);
  const [endYear, endMonth, endDay] = end.split("-").map(Number);

  const startTime = Date.UTC(startYear, startMonth - 1, startDay);
  const endTime = Date.UTC(endYear, endMonth - 1, endDay);

  return Math.round((endTime - startTime) / 86400000) + 1;
}

function getIdempotencyKey(): string {
  const created = crypto.randomUUID();
  sessionStorage.setItem(IDEMPOTENCY_KEY_STORAGE, created);
  return created;
}

type JsonPayload = Awaited<ReturnType<Response["json"]>>;

async function readJson(
  response: Response,
  fallback: string,
): Promise<JsonPayload> {
  try {
    return await response.json();
  } catch {
    throw new Error(fallback);
  }
}

export default function CreateCampaignPage() {
  const [profile, setProfile] = useState<BusinessProfile | null>(null);

  const [profileLoading, setProfileLoading] = useState(true);

  const [objective, setObjective] = useState<Objective | null>(null);
  const [selectedObjectiveCardId, setSelectedObjectiveCardId] =
    useState<string | null>(null);
  const [campaignType, setCampaignType] =
    useState<CampaignType | null>(null);

  const [currentStep, setCurrentStep] = useState(1);

  // Shopping product URL import state
  const [shoppingProductUrl, setShoppingProductUrl] = useState("");
  const [shoppingProductImportLoading, setShoppingProductImportLoading] =
    useState(false);
  const [shoppingProductImportError, setShoppingProductImportError] =
    useState<string | null>(null);
  const [importedShoppingProduct, setImportedShoppingProduct] = useState<{
    sourceUrl: string;
    title: string;
    description: string;
    imageUrl: string;
    price: number | null;
    currency: string | null;
    brand: string | null;
    siteName: string;
  } | null>(null);

  const handleImportShoppingProduct = async () => {
    const url = shoppingProductUrl.trim();

    if (!url) {
      setShoppingProductImportError("Please enter a product URL.");
      return;
    }

    setShoppingProductImportLoading(true);
    setShoppingProductImportError(null);
    setImportedShoppingProduct(null);

    try {
      const response = await fetch(
        "/api/ad-manager/shopping/import-product",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ url }),
        },
      );

      const data = await response.json();

      if (!response.ok || !data.success || !data.product) {
        throw new Error(
          data.error || "Unable to extract product information.",
        );
      }

      setImportedShoppingProduct(data.product);
    } catch (error) {
      setShoppingProductImportError(
        error instanceof Error
          ? error.message
          : "Product import failed. Please try again.",
      );
    } finally {
      setShoppingProductImportLoading(false);
    }
  };

  const stepContainerRef = useRef<HTMLDivElement | null>(null);
const [destinationUrl, setDestinationUrl] = useState("");
const [appPlatform, setAppPlatform] = useState<"android" | "ios" | "">("");
const [appStoreUrl, setAppStoreUrl] = useState("");
const [campaignName, setCampaignName] = useState("");
const [youtubeUrl, setYoutubeUrl] = useState("");
const [budgetType, setBudgetType] = useState<"daily" | "total">("daily");
const [budgetAmount, setBudgetAmount] = useState("100");
const [startDate, setStartDate] = useState(getLocalDateInputValue());
const [endDate, setEndDate] = useState(() =>
  addDaysToDateInputValue(getLocalDateInputValue(), 29),
);
const [noEndDate, setNoEndDate] = useState(false);
  const [priority, setPriority] = useState<Priority>("highest_volume");
  const [conversionTrackingChoice, setConversionTrackingChoice] =
    useState<"yes" | "no" | null>(null);
  const [customerAcquisitionEnabled, setCustomerAcquisitionEnabled] = useState(false);
  const [customerAcquisitionMode, setCustomerAcquisitionMode] =
    useState<"VALUE_BASED_BIDDING" | "NEW_CUSTOMERS_ONLY" | "OBSERVE_NEW_CUSTOMERS" | "">("");
  const [planning, setPlanning] = useState(false);
  const [campaignProgressStage, setCampaignProgressStage] = useState("");
    const campaignProgressPercent =
    campaignProgressStage.includes("Analyzing your business") ? 10 :
    campaignProgressStage.includes("Checking conversion tracking") ? 40 :
    campaignProgressStage.includes("Verifying Google Ads balance") ? 55 :
    campaignProgressStage.includes("Preparing campaign assets") ? 70 :
    campaignProgressStage.includes("Submitting the validated campaign") ? 85 :
    campaignProgressStage.includes("Campaign created successfully") ? 100 :
    10;
  const [plan, setPlan] = useState<JsonPayload | null>(null);

  const [errorMessage, setErrorMessage] = useState("");
  const [profileIncomplete, setProfileIncomplete] = useState(false);
  const [createdBuild, setCreatedBuild] = useState<JsonPayload | null>(null);
  const [conversionVerification, setConversionVerification] =
    useState<JsonPayload | null>(null);
  const [conversionChecking, setConversionChecking] = useState(false);

  const [conversionProposalData, setConversionProposalData] =
    useState<JsonPayload | null>(null);
  const [conversionProposalObjective, setConversionProposalObjective] =
    useState<string | null>(null);
  const [conversionProposalLoading, setConversionProposalLoading] =
    useState(false);

  const [conversionApprovalChecked, setConversionApprovalChecked] =
    useState(false);
  const [conversionCreating, setConversionCreating] = useState(false);
  const [conversionCreatedResult, setConversionCreatedResult] =
    useState<JsonPayload | null>(null);

  const [trafficPromotionApprovalChecked, setTrafficPromotionApprovalChecked] =
    useState(false);
  const [trafficPromotionLoading, setTrafficPromotionLoading] = useState(false);
  const [trafficPromotionResult, setTrafficPromotionResult] =
    useState<JsonPayload | null>(null);

  const errorRef = useRef<HTMLDivElement | null>(null);


  useEffect(() => {
    if (currentStep <= 1) return;

    const timer = window.setTimeout(() => {
      const step = stepContainerRef.current?.querySelector<HTMLElement>(
        `[data-campaign-step="${currentStep}"]`
      );

      if (!step) return;

      const navbar = document.querySelector<HTMLElement>("nav");
      const navbarHeight = navbar?.getBoundingClientRect().height ?? 0;

      const targetTop =
        step.getBoundingClientRect().top +
        window.scrollY -
        navbarHeight -
        20;

      window.scrollTo({
        top: Math.max(0, targetTop),
        behavior: "smooth",
      });
    }, 400);

    return () => window.clearTimeout(timer);
  }, [currentStep]);

  const isVideo = objective === "video";
  const todayDate = getLocalDateInputValue();

const validStartDate =
  /^\d{4}-\d{2}-\d{2}$/.test(startDate) &&
  startDate >= todayDate;

const validDateRange =
  validStartDate &&
  /^\d{4}-\d{2}-\d{2}$/.test(endDate) &&
  endDate > startDate;

const campaignDurationDays = noEndDate
  ? 0
  : validDateRange
    ? getInclusiveDateDuration(startDate, endDate)
    : 0;

// Convert Total Budget into the daily budget expected by the APIs.
const dailyBudget =
  budgetType === "daily"
    ? Number(budgetAmount)
    : campaignDurationDays > 0
      ? Number(budgetAmount) / campaignDurationDays
      : 0;

const validBudget =
  budgetAmount.trim() !== "" &&
  Number.isFinite(Number(budgetAmount)) &&
  Number(budgetAmount) > 0 &&
  Number.isFinite(dailyBudget) &&
  dailyBudget >= 100 &&
  (budgetType !== "total" || campaignDurationDays > 0);

const validCampaignDuration =
  noEndDate || (validDateRange && campaignDurationDays >= 30);

const validBudgetStep = Boolean(
  validStartDate &&
    validBudget &&
    validCampaignDuration,
);

const validCampaignDetails = Boolean(
  objective === "app"
    ? isValidAppStoreUrl(appStoreUrl, appPlatform)
    : isHttpUrl(destinationUrl) &&
        (!isVideo || isHttpUrl(youtubeUrl)),
);

const validInputs = Boolean(
  objective &&
    campaignType &&
    validBudgetStep &&
    validCampaignDetails,
);

  function showError(message: string, needsProfile = false) {
    setErrorMessage(message);
    setProfileIncomplete(needsProfile);
    window.setTimeout(() => {
      errorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 50);
  }

  async function handleCheckConversionTracking() {
    if (conversionChecking || conversionTrackingChoice !== "yes") return;

    const selectedObjective = String(objective ?? "").toLowerCase();

    if (!["sales", "leads", "traffic", "local"].includes(selectedObjective)) {
      showError(
        "Conversion verification is currently supported for Sales, Leads, Traffic and Local objectives."
      );
      return;
    }

    setConversionChecking(true);
    setConversionVerification(null);
    setErrorMessage("");

    try {
      const response = await fetch(
        `/api/ad-manager/google/conversion-readiness?objective=${encodeURIComponent(selectedObjective)}`,
        { method: "GET" }
      );

      const data = await readJson(
        response,
        "The conversion verification service returned an invalid response."
      );

      if (!response.ok || data?.success !== true || !data?.verification) {
        throw new Error(
          data?.userMessage ||
            data?.error ||
            "Unable to check Google Ads conversion tracking."
        );
      }

      setConversionVerification({
        ...data.verification,
        diagnostics: data.diagnostics ?? [],
        notice: data.notice ?? null,
        actions: data.actions ?? [],
        summary: data.summary ?? null,
        account: data.account ?? null,
      });

      if (data.verification.conversionConfigurationVerified !== true) {
        showError(
          data.verification.reason ||
            "The required conversion configuration could not be verified."
        );
      }
    } catch (error) {
      showError(
        error instanceof Error
          ? error.message
          : "Unable to check Google Ads conversion tracking."
      );
    } finally {
      setConversionChecking(false);
    }
  }

    async function handlePromoteTrafficConversion() {
    if (
      trafficPromotionLoading ||
      !trafficPromotionApprovalChecked ||
      String(objective ?? "").toLowerCase() !== "traffic" ||
      String(campaignType ?? "").toLowerCase().replace(/[\s-]+/g, "_") !==
        "performance_max"
    ) {
      return;
    }

    setTrafficPromotionLoading(true);
    setTrafficPromotionResult(null);
    setErrorMessage("");

    try {
      const response = await fetch(
        "/api/ad-manager/google/promote-traffic-conversion",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            objective: "traffic",
            confirmed: true,
          }),
        },
      );

      const data = await readJson(
        response,
        "The conversion update service returned an invalid response.",
      );

      if (!response.ok || data?.success !== true) {
        throw new Error(
          data?.userMessage ||
            data?.error ||
            "Unable to update the Website Page View conversion action.",
        );
      }

      setTrafficPromotionResult(data);
      setTrafficPromotionApprovalChecked(false);

      await handleCheckConversionTracking();
    } catch (error) {
      setTrafficPromotionResult({
        success: false,
        userMessage:
          error instanceof Error
            ? error.message
            : "Unable to update the Website Page View conversion action.",
      });
    } finally {
      setTrafficPromotionLoading(false);
    }
  }

    async function handlePrepareConversionProposal() {
    if (conversionProposalLoading || conversionCreating) return;

    const selectedObjective = String(objective ?? "").toLowerCase();

    if (!["sales", "leads", "traffic", "local"].includes(selectedObjective)) {
      showError("Conversion action proposals are not supported for this objective.");
      return;
    }

    setConversionProposalLoading(true);
    setConversionProposalData(null);
    setConversionProposalObjective(selectedObjective);
    setConversionApprovalChecked(false);
    setConversionCreatedResult(null);
    setErrorMessage("");

    try {
      const response = await fetch(
        `/api/ad-manager/google/conversion-action-proposal?objective=${encodeURIComponent(selectedObjective)}`,
        { method: "GET" }
      );

      const data = await readJson(
        response,
        "The conversion proposal service returned an invalid response."
      );

      if (!response.ok || data?.success !== true) {
        throw new Error(
          data?.userMessage ||
            data?.error ||
            "Unable to prepare a conversion action proposal."
        );
      }

      setConversionProposalData(data);
    } catch (error) {
      showError(
        error instanceof Error
          ? error.message
          : "Unable to prepare a conversion action proposal."
      );
    } finally {
      setConversionProposalLoading(false);
    }
  }

  async function handleCreateApprovedConversionAction() {
    if (
      conversionCreating ||
      !conversionApprovalChecked ||
      conversionProposalData?.available !== true ||
      !conversionProposalData?.proposal
    ) {
      return;
    }

    const selectedObjective = String(objective ?? "").toLowerCase();

    if (
      !["sales", "leads", "traffic"].includes(selectedObjective) ||
      conversionProposalObjective !== selectedObjective
    ) {
      showError("Please prepare a fresh conversion action proposal before approving.");
      return;
    }

    setConversionCreating(true);
    setErrorMessage("");

    try {
      const response = await fetch(
        "/api/ad-manager/google/create-conversion-action",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            objective: selectedObjective,
            confirmed: true,
          }),
        }
      );

      const data = await readJson(
        response,
        "The conversion action creation service returned an invalid response."
      );

      if (!response.ok || data?.success !== true || data?.created !== true) {
        throw new Error(
          data?.userMessage ||
            data?.error ||
            "Unable to create the conversion action."
        );
      }

      setConversionCreatedResult(data);
      setConversionApprovalChecked(false);

      // Recheck conversion readiness after successful creation.
      try {
        const verificationResponse = await fetch(
          `/api/ad-manager/google/conversion-readiness?objective=${encodeURIComponent(selectedObjective)}`,
          { method: "GET" }
        );

        const verificationData = await readJson(
          verificationResponse,
          "Conversion readiness returned an invalid response."
        );

        if (
          verificationResponse.ok &&
          verificationData?.success === true &&
          verificationData?.verification
        ) {
          setConversionVerification({
            ...verificationData.verification,
            diagnostics: verificationData.diagnostics ?? [],
            notice: verificationData.notice ?? null,
            actions: verificationData.actions ?? [],
            summary: verificationData.summary ?? null,
            account: verificationData.account ?? null,
          });
        } else {
          showError(
            "The conversion action was created, but the automatic readiness recheck could not be completed. Please run the check again."
          );
        }
      } catch {
        showError(
          "The conversion action was created, but the automatic readiness recheck failed. Please run the check again."
        );
      }
    } catch (error) {
      showError(
        error instanceof Error
          ? error.message
          : "Unable to create the conversion action."
      );
    } finally {
      setConversionCreating(false);
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function loadProfile() {
      setProfileLoading(true);
      try {
        const response = await fetch("/api/ad-manager/settings/business-profile");
        const data = await readJson(response, "Unable to load your business profile.");
        if (!response.ok || data?.success !== true || !data.profile) {
          if (!cancelled) {
            showError(
              data?.error || "Unable to load your business profile. Please open Business Profile settings and try again.",
              false,
            );
          }
          return;
        }

        if (cancelled) return;
        const loadedProfile = data.profile as BusinessProfile;
        setProfile(loadedProfile);
        setDestinationUrl(
          (current) => current || loadedProfile.website || "",
        );
      } catch (error) {
        if (!cancelled) {
          showError(error instanceof Error ? error.message : "Unable to load your business profile.");
        }
      } finally {
        if (!cancelled) setProfileLoading(false);
      }
    }

    void loadProfile();
    return () => {
      cancelled = true;
    };
    // Load the saved profile once when the page opens.
  }, []);

function chooseObjective(next: Objective) {
  setObjective(next);
  setCurrentStep(2);

  const defaultType: CampaignType | null =
    next === "local" ? "PERFORMANCE_MAX" : null;

  setCampaignType(defaultType);

  setPlan(null);
  setCreatedBuild(null);
  setErrorMessage("");
  setProfileIncomplete(false);

  if (next === "app") {
    const androidUrl = profile?.app_android_url?.trim() || "";
    const iosUrl = profile?.app_ios_url?.trim() || "";

    if (androidUrl && !iosUrl) {
      setAppPlatform("android");
      setAppStoreUrl(androidUrl);
    } else if (iosUrl && !androidUrl) {
      setAppPlatform("ios");
      setAppStoreUrl(iosUrl);
    } else {
      setAppPlatform("");
      setAppStoreUrl("");
    }

    setDestinationUrl("");
    return;
  }

  setAppPlatform("");
  setAppStoreUrl("");

  const savedWebsite = profile?.website?.trim() || "";
  const savedBusinessProfileUrl =
    profile?.google_business_profile_url?.trim() || "";

  if (next === "local") {
    setDestinationUrl(savedWebsite || savedBusinessProfileUrl);
    return;
  }

  setDestinationUrl(savedWebsite);
}

  async function handleCampaignAnalysis(): Promise<JsonPayload | null> {

    if (!validInputs || planning || !objective) return null;

    if (objective !== "app" && conversionTrackingChoice === null) {

      showError("Please choose whether you want conversion tracking.");

      return null;

    }

    setPlanning(true);
    setPlan(null);
    setCreatedBuild(null);
    setErrorMessage("");
    setProfileIncomplete(false);

    const businessName = profile?.business_name?.trim() || "";
    const businessDetails =
      profile?.product_service_details?.trim() ||
      profile?.business_description?.trim() ||
      businessName;

    const objectiveContext: Record<Objective, string> = {
      sales: "Sales campaign",
      leads: "Lead generation campaign",
      traffic: "Website traffic campaign",
      app: "App promotion campaign",
      video: `YouTube video promotion: ${youtubeUrl.trim()}`,
      local: "Local business campaign",
    };

    try {
      const response = await fetch("/api/ad-manager/campaign-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          objective,
          campaignType,
          campaignName: campaignName.trim(),
          priority,
          business: [businessName, businessDetails, objectiveContext[objective]]
            .filter(Boolean)
            .join(" — "),
          website: objective === "app" ? "" : destinationUrl.trim(),
          appPlatform: objective === "app" ? appPlatform : null,
          appStoreUrl: objective === "app" ? appStoreUrl.trim() : null,
          // Customer targeting is intentionally not collected here.
          // It belongs in Business Profile; until that profile data is
          // exposed by the profile API, retain the planner's valid default.
          targeting: {
            scope: "world",
            countries: [],
            states: [],
            cities: [],
          },
          audience: "",
          budget: Number(dailyBudget),
          campaignDurationDays: campaignDurationDays,
          noEndDate: noEndDate,
          targetCpi: null,
          youtubeUrl: isVideo ? youtubeUrl.trim() : "",
          conversionTrackingChoice,
          shoppingProduct:
            campaignType === "SHOPPING" && importedShoppingProduct
              ? {
                  title: importedShoppingProduct.title,
                  brand: importedShoppingProduct.brand,
                  price: importedShoppingProduct.price,
                  currency: importedShoppingProduct.currency,
                  description: importedShoppingProduct.description,
                  imageUrl: importedShoppingProduct.imageUrl,
                  sourceUrl: importedShoppingProduct.sourceUrl,
                  siteName: importedShoppingProduct.siteName,
                }
              : null,
        }),
      });
      const data = await readJson(response, "Campaign analysis returned an invalid response.");

      if (!response.ok || data?.success !== true || !data?.plan) {
        if (data?.code === "BUSINESS_PROFILE_INCOMPLETE") {
          showError(
            data.error || "Please complete your business profile before creating an ad campaign.",
            true,
          );
          return null;
        }
        throw new Error(data?.error || data?.userMessage || "Unable to complete campaign analysis.");
      }

const campaignPlan = {
  ...data.plan,
  campaign_name: campaignName.trim() || data.plan.campaign_name,
};

setConversionVerification(null);

const plannedCampaignType = String(
  campaignPlan.recommended_campaign_type ?? campaignType ?? "",
)
  .trim()
  .toUpperCase()
  .replace(/[\s-]+/g, "_");

const plannedObjective = String(
  campaignPlan.selected_objective ?? objective ?? "",
)
  .trim()
  .toLowerCase();

const isTrafficPerformanceMax =
  plannedCampaignType === "PERFORMANCE_MAX" &&
  plannedObjective === "traffic";

if (isTrafficPerformanceMax && conversionTrackingChoice === "yes") {
  try {
    const verificationResponse = await fetch(
      `/api/ad-manager/google/conversion-readiness?objective=traffic`,
      {
        method: "GET",
      },
    );

    const verificationData = await readJson(
      verificationResponse,
      "The conversion verification service returned an invalid response.",
    );

    if (!verificationResponse.ok || verificationData?.success !== true) {
      const verificationMessage =
        verificationData?.userMessage ||
        verificationData?.error ||
        "Google Ads conversion readiness could not be checked.";

      campaignPlan.warnings = [
        ...(Array.isArray(campaignPlan.warnings)
          ? campaignPlan.warnings.filter(
              (warning: unknown): warning is string =>
                typeof warning === "string",
            )
          : []),
        `Google Ads conversion readiness check could not be completed: ${verificationMessage}`,
      ];
    } else {
      const verification = verificationData.verification ?? null;

      setConversionVerification(verification);

      if (verification?.conversionConfigurationVerified !== true) {
        const verificationReason =
          verification?.reason ||
          "No eligible PAGE_VIEW conversion action with WEBSITE origin was verified.";

        campaignPlan.warnings = [
          ...(Array.isArray(campaignPlan.warnings)
            ? campaignPlan.warnings.filter(
                (warning: unknown): warning is string =>
                  typeof warning === "string",
              )
            : []),
          `Google Ads conversion readiness check failed: ${verificationReason}`,
        ];
      }
    }
  } catch (verificationError) {
    const verificationMessage =
      verificationError instanceof Error
        ? verificationError.message
        : "Unable to contact the conversion verification service.";

    campaignPlan.warnings = [
      ...(Array.isArray(campaignPlan.warnings)
        ? campaignPlan.warnings.filter(
            (warning: unknown): warning is string =>
              typeof warning === "string",
          )
        : []),
      `Google Ads conversion readiness check could not be completed: ${verificationMessage}`,
    ];
  }
}

setPlan(campaignPlan);
      return campaignPlan;
    } catch (error) {
      showError(error instanceof Error ? error.message : "Unable to complete campaign analysis.");
      return null;
    } finally {
      setPlanning(false);
    }
  }

  async function handleOneClickCampaignCreation() {
    if (planning) return;

    setErrorMessage("");
    setCurrentStep(6);
    setCampaignProgressStage(
      "Analyzing your business and generating the campaign recommendation…",
    );

    const generatedPlan = await handleCampaignAnalysis();

    if (!generatedPlan) {
      setCampaignProgressStage("");
      setCurrentStep(5);
      return;
    }

    // All other campaign types retain their existing flow.
    await handleCreateCampaign(generatedPlan);
  }

  async function handleCreateCampaign(providedPlan?: JsonPayload | null) {
const planToCreate = providedPlan ?? plan;

if (!planToCreate || planning) return;

if (customerAcquisitionEnabled) {
      showError(
        customerAcquisitionMode
          ? "Customer acquisition is not supported by campaign execution yet. Disable it before continuing."
          : "Choose a customer acquisition mode or disable customer acquisition before continuing.",
      );
      return;
    }

    setPlanning(true);
    setCampaignProgressStage("Checking conversion tracking and Google Ads account readiness…");
    setErrorMessage("");
    setProfileIncomplete(false);

    try {
      const requestedCampaignType = String(
        planToCreate.recommended_campaign_type ?? "",
      ).trim().toLowerCase();

      const isPerformanceMaxCampaign =
        requestedCampaignType.includes("performance max") ||
        requestedCampaignType.includes("performance_max") ||
        requestedCampaignType === "pmax";

      let campaignPlan = planToCreate;

      setConversionVerification(null);

      if (
        isPerformanceMaxCampaign &&
        planToCreate.conversion_tracking_choice === "yes"
      ) {
        const selectedObjective = String(
          planToCreate.selected_objective ?? "",
        ).trim().toLowerCase();

        const verificationResponse = await fetch(
          `/api/ad-manager/google/conversion-readiness?objective=${encodeURIComponent(selectedObjective)}`,
          { method: "GET" },
        );

        const verificationData = await readJson(
          verificationResponse,
          "The conversion verification service returned an invalid response.",
        );

        if (!verificationResponse.ok || !verificationData?.success) {
          throw new Error(
            verificationData?.userMessage ||
              verificationData?.error ||
              "Unable to verify Google Ads conversion tracking.",
          );
        }

        if (
          verificationData.verification?.conversionConfigurationVerified !== true
        ) {
          setConversionVerification(null);
          showError(
            verificationData.verification?.reason ||
              "The required conversion tracking configuration could not be verified. No campaign was created.",
          );
          return;
        }

        setConversionVerification(verificationData.verification);

        campaignPlan = {
          ...planToCreate,
          warnings: Array.isArray(planToCreate.warnings)
            ? planToCreate.warnings.filter(
                (warning: unknown) =>
                  typeof warning !== "string" ||
                  !warning.includes(
                    "conversion action with WEBSITE origin",
                  ),
              )
            : [],
        };

        setPlan(campaignPlan);
      }

      setCampaignProgressStage("Verifying Google Ads balance…");
      const balanceResponse = await fetch("/api/ad-manager/google/check-balance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            plan: campaignPlan,
            campaignName: campaignName.trim(),
            campaignDurationDays: campaignDurationDays,
            noEndDate: noEndDate,
            youtubeUrl: isVideo ? youtubeUrl.trim() : "",
        }),
      });
      const balanceData = await readJson(
        balanceResponse,
        "The Google Ads balance service returned an invalid response.",
      );

      if (!balanceResponse.ok || !balanceData?.success) {
        throw new Error(
          balanceData?.userMessage || balanceData?.error || "Unable to verify your Google Ads balance.",
        );
      }

      setCampaignProgressStage("Preparing campaign assets and validating requirements…");
      const buildResponse = await fetch("/api/ad-manager/build-campaign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan: campaignPlan,
          campaignName: campaignName.trim(),
          campaignDurationDays: campaignDurationDays,
          noEndDate: noEndDate,
          youtubeUrl: isVideo ? youtubeUrl.trim() : "",
          destinationUrl: destinationUrl.trim(),
          videoDestinationUrl: isVideo ? destinationUrl.trim() : "",
          appPlatform: objective === "app" ? appPlatform : null,
          appStoreUrl: objective === "app" ? appStoreUrl.trim() : null,

        }),
      });
      const buildData = await readJson(
        buildResponse,
        "The campaign preparation service returned an invalid response.",
      );

      console.log("[Campaign Debug] Build response received:", {
        status: buildResponse.status,
        success: buildData?.success,
        ready_for_review: buildData?.build?.ready_for_review,
        blocking_reason: buildData?.build?.blocking_reason,
        warnings: buildData?.build?.warnings,
      });

      if (!buildResponse.ok || !buildData?.success || !buildData?.build) {
        if (buildData?.code === "BUSINESS_PROFILE_INCOMPLETE") {
          showError(
            buildData.error || "Please complete your business profile before creating an ad campaign.",
            true,
          );
          return;
        }
        throw new Error(
          buildData?.userMessage || buildData?.error || "Unable to prepare the campaign.",
        );
      }

      if (buildData.build.ready_for_review !== true) {
        setCreatedBuild(buildData.build);
        setCampaignProgressStage("");
        setCurrentStep(5);
        showError(
          buildData.build.blocking_reason ||
            buildData.userMessage ||
            "This recommendation is not ready for automatic campaign creation. Review the warnings below.",
        );
        return;
      }

      setCreatedBuild(buildData.build);

      console.log("[Campaign Debug] Conversion verification decision:", {
        conversionTrackingChoice,
        isPerformanceMaxCampaign,
        campaignType: requestedCampaignType,
      });

      if (
        objective !== "app" &&
        conversionTrackingChoice === "yes" &&
        !isPerformanceMaxCampaign
      ) {
        const verificationResponse = await fetch(
          `/api/ad-manager/google/conversion-readiness?objective=${encodeURIComponent(
            String(planToCreate.selected_objective ?? objective ?? "").toLowerCase(),
          )}`,
        );

        const verificationData = await readJson(
          verificationResponse,
          "The conversion verification service returned an invalid response.",
        );

        if (!verificationResponse.ok || !verificationData?.success) {
          throw new Error(
            verificationData?.userMessage ||
              verificationData?.error ||
              "Unable to verify Google Ads conversion tracking.",
          );
        }

        setConversionVerification(verificationData.verification ?? null);
      }
      setCampaignProgressStage("Submitting the validated campaign to Google Ads…");
      const idempotencyKey = getIdempotencyKey();
      console.log("[Campaign Debug] Sending create-campaign request");
      const createResponse = await fetch("/api/ad-manager/google/create-campaign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan: planToCreate,
          build: buildData.build,
          startDate,
          endDate: noEndDate ? null : endDate,
          campaignDurationDays: campaignDurationDays,
          noEndDate: noEndDate,
          destinationUrl: destinationUrl.trim(),
          videoDestinationUrl: isVideo ? youtubeUrl.trim() : "",
          idempotencyKey,
          customerAcquisitionEnabled,
          customerAcquisitionMode: customerAcquisitionEnabled
            ? customerAcquisitionMode
            : null,
        }),
      });
      const createData = await readJson(
        createResponse,
        "The campaign creation service returned an invalid response.",
      );

      if (!createResponse.ok || !createData?.success) {
        if (createData?.code === "BUSINESS_PROFILE_INCOMPLETE") {
          showError(
            createData.error || "Please complete your business profile before creating an ad campaign.",
            true,
          );
          return;
        }

        if (createData?.code === "BUDGET_BELOW_GOOGLE_MINIMUM") {
          sessionStorage.removeItem(IDEMPOTENCY_KEY_STORAGE);
        }
        throw new Error(
          createData?.userMessage || createData?.error || "Unable to create the campaign.",
        );
      }

      setCampaignProgressStage("Campaign created successfully. Redirecting…");
      sessionStorage.removeItem(IDEMPOTENCY_KEY_STORAGE);
      window.location.href = "/dashboard/campaigns?campaign_created=1";
    } catch (error) {
      setCampaignProgressStage("");
      setCurrentStep(5);
      showError(error instanceof Error ? error.message : DEFAULT_ERROR);
    } finally {
      setPlanning(false);
    }
  }

  const money = (value: unknown) => {
    if (value === null || value === undefined || value === "") return "—";
    return typeof value === "number" ? `₹${value.toLocaleString("en-IN")}` : String(value);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-950 dark:bg-slate-950 dark:text-white">
      <Navbar />
      <main className="px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-4xl">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 transition hover:text-slate-950 dark:text-slate-400 dark:hover:text-white"
          >
            ← Dashboard
          </Link>

        <header className="mb-5 mt-4">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Create Campaign
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Choose your goal, set your budget, and build a campaign for your business.
          </p>
        </header>

          {profileLoading ? (
            <div className={cardClass}>
              <p className="text-sm text-slate-500 dark:text-slate-400">Loading your saved business profile…</p>
            </div>
          ) : (
            <div ref={stepContainerRef} className="space-y-6">
              {currentStep === 1 && (
                <section data-campaign-step="1" className={cardClass}>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Step 1</p>
                  <h2 className="mt-1 text-xl font-bold">What is your campaign goal?</h2>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    AdCampin will recommend a strategy based on your goal and saved business details.
                  </p>
                </div>
                  <div className="mt-5">
                    <div
                      role="radiogroup"
                      aria-label="Choose your campaign objective"
                      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
                    >
                      {OBJECTIVE_CARDS.map((item) => {

                      const isComingSoon = item.id === "local";
                      const selected =
                        !isComingSoon && selectedObjectiveCardId === item.id;

                        const objectiveThemes: Record<
                          string,
                          { icon: string }
                        > = {
                          sales: { icon: "$" },
                          leads: { icon: "♧" },
                          traffic: { icon: "↗" },
                          app: { icon: "▣" },
                          video: { icon: "▶" },
                          local: { icon: "⌖" },
                        };

                        const theme = objectiveThemes[item.id] ?? { icon: "•" };

                        return (
                          <label
                            key={item.id}
                            className={`group relative flex min-h-44 ${
                              isComingSoon
                                ? "cursor-not-allowed opacity-60"
                                : "cursor-pointer"
                            } flex-col overflow-hidden rounded-2xl border p-5 transition-all duration-300 bg-slate-100 text-slate-900 dark:bg-slate-900 dark:text-white ${
                              isComingSoon
                                ? "border-slate-300 shadow-sm dark:border-slate-700"
                                : selected
                                  ? "scale-[1.02] border-slate-900 ring-2 ring-slate-400 shadow-xl dark:border-white dark:ring-slate-500"
                                  : "border-slate-300 shadow-sm hover:-translate-y-1 hover:border-slate-500 hover:shadow-lg dark:border-slate-700 dark:hover:border-slate-500"
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute -right-5 -top-10 h-36 w-36 rounded-full bg-slate-300/60 transition-transform duration-500 group-hover:scale-110 dark:bg-white/[0.04]"
                            />

                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute -bottom-16 right-12 h-40 w-40 rounded-full bg-slate-300/40 dark:bg-white/[0.04]"
                            />

                          <input
                            type="radio"
                            name="campaignObjective"
                            value={item.id}
                            checked={selected}
                            disabled={isComingSoon}
                            onChange={() => {
                              if (isComingSoon) return;

                              setSelectedObjectiveCardId(item.id);
                              chooseObjective(item.objective);
                            }}
                            className="sr-only"
                          />

                            <span className="relative z-10 flex items-center justify-between gap-3">
                              <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-300 bg-white text-2xl font-bold text-slate-900 shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white">
                                {theme.icon}
                              </span>

                              <span
                                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-sm font-bold transition ${
                                  selected
                                    ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900"
                                    : "border-slate-400 bg-slate-200 text-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300"
                                }`}
                              >
                                {selected ? "✓" : ""}
                              </span>
                            </span>

                            <span className="relative z-10 mt-5 flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                              {item.label}
                              {isComingSoon && (
                                <span className="rounded-full border border-amber-400 bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-300">
                                  Coming Soon
                                </span>
                              )}
                            </span>

                            <span className="relative z-10 mt-2 text-sm leading-5 text-slate-600 dark:text-slate-300">
                              {item.description}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
          </section>
          )}

                {currentStep === 2 && objective !== null && (
                  <section data-campaign-step="2" className={cardClass}>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Step 2
                    </p>

                    <h2 className="mt-1 text-xl font-bold">
                      Choose your campaign type
                    </h2>

                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                      Select the advertising format that best matches your goal.
                    </p>

                    <div
                      role="radiogroup"
                      aria-label="Choose your campaign type"
                      className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
                    >
                      {CAMPAIGN_TYPES[objective].map((item) => {

                        const selected = campaignType === item.value;

                        const descriptions: Record<string, string> = {
                          SEARCH: "Reach people actively searching for your products or services.",
                          PERFORMANCE_MAX: "Reach customers across Google's advertising channels.",
                          DEMAND_GEN: "Generate interest through visual and discovery advertising.",
                          VIDEO: "Reach audiences through YouTube video advertising.",
                          DISPLAY: "Show visual ads across websites and apps.",
                          SHOPPING: "Promote products using your Merchant Center catalogue.",
                          APP: "Increase app installations and engagement.",
                        };

                        const campaignTypeThemes: Record<string, { icon: string }> = {
                          SEARCH: { icon: "⌕" },
                          PERFORMANCE_MAX: { icon: "✦" },
                          DISPLAY: { icon: "▣" },
                          DEMAND_GEN: { icon: "◈" },
                          SHOPPING: { icon: "🛒" },
                          VIDEO: { icon: "▶" },
                          APP: { icon: "▣" },
                        };

                        const theme = campaignTypeThemes[item.value] ?? campaignTypeThemes.SEARCH;

                        return (
                        <label
                          key={item.value}
                          onClick={(event) => {
                            if (!item.supported) {
                              event.preventDefault();
                              setErrorMessage(
                                "Shopping campaigns are coming soon. We're working on bringing product-based advertising to AdCampin.",
                              );
                            }
                          }}
                          className={`group relative flex min-h-44 ${item.supported ? "cursor-pointer" : "cursor-not-allowed"} flex-col overflow-hidden rounded-2xl border p-5 transition-all duration-300 bg-white text-slate-900 dark:bg-slate-900 dark:text-white ${
                            selected
                              ? "scale-[1.02] border-slate-900 ring-2 ring-slate-400 shadow-md dark:border-white dark:ring-slate-500"
                              : "border-slate-200 shadow-sm hover:-translate-y-1 hover:border-slate-400 hover:shadow-md dark:border-slate-700 dark:hover:border-slate-500"
                          }`}
                        >
                            <input
                              type="radio"
                              name="campaignType"
                              value={item.value}
                              checked={selected}
                              disabled={!item.supported}
                              onChange={() => {
                                setCampaignType(item.value);
                                setConversionTrackingChoice(null);
                                setConversionVerification(null);
                                setPlan(null);
                                setCreatedBuild(null);
                                setErrorMessage("");
                              }}
                              className="sr-only"
                            />

                            <span className="relative z-10 flex items-center justify-between gap-3">
                              <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-2xl font-bold text-slate-900 shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white">
                                {theme.icon}
                              </span>

                              <span
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-sm font-bold transition ${
                                selected
                                  ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900"
                                  : "border-slate-300 bg-white text-slate-400 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-500"
                              }`}
                              >
                                {selected ? "✓" : ""}
                              </span>
                            </span>

                            <span className="relative z-10 mt-5 text-base font-bold text-slate-900 dark:text-white">
                              {item.label}
                            </span>

                            <span className="relative z-10 mt-2 text-sm leading-5 text-slate-600 dark:text-slate-400">
                              {descriptions[item.value] ?? item.label}
                            </span>

                            {!item.supported && (
                              <span className="relative z-10 mt-3 inline-flex w-fit rounded-full border border-slate-300 bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                Coming soon
                              </span>
                            )}
                          </label>
                        );
                      })}
                    </div>

                        <div className="mt-6 flex items-center justify-between gap-3 border-t border-slate-200 pt-5 dark:border-slate-700">
                      <button
                        type="button"
                        onClick={() => setCurrentStep(1)}
                        className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        Back
                      </button>

                      <button
                        type="button"
                          onClick={() => setCurrentStep(campaignType === "SHOPPING" ? 2.5 : 3)}
                        disabled={!campaignType}
                        className="rounded-xl bg-white px-6 py-3 text-sm font-semibold text-slate-900 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:bg-slate-600 disabled:text-white disabled:opacity-50"
                      >
                        Continue
                      </button>
                    </div>
                  </section>
                )}

{currentStep === 2.5 && campaignType === "SHOPPING" && (

  <section

    data-campaign-step="2.5"

    className={`${cardClass} space-y-6`}

  >

    {/* Step label */}

    <div className="mb-2">

      <p className="text-xs font-bold uppercase tracking-wider text-slate-400">

        Step 3

      </p>

    </div>

    {/* Product URL Importer */}
    <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
      <div className="mb-3">
        <h3 className="text-lg font-semibold">Import Product from URL</h3>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Extract product details from a publicly accessible product page.
          Review the extracted information before using it.
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          type="url"
          value={shoppingProductUrl}
          onChange={(event) => {
            setShoppingProductUrl(event.target.value);
            setShoppingProductImportError(null);
          }}
          placeholder="Paste product URL (https://...)"
          className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-600 dark:bg-slate-900 dark:text-white"
        />

        <button
          type="button"
          onClick={handleImportShoppingProduct}
          disabled={
            shoppingProductImportLoading ||
            !shoppingProductUrl.trim()
          }
          className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {shoppingProductImportLoading
            ? "Extracting Product…"
            : "Import Product"}
        </button>
      </div>

      {shoppingProductImportError && (
        <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/30 dark:text-red-400">
          {shoppingProductImportError}
        </div>
      )}

      {importedShoppingProduct && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h4 className="font-semibold">Extracted Product Preview</h4>
            <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
              Review Only
            </span>
          </div>

          <div className="flex flex-col gap-4 sm:flex-row">
            {importedShoppingProduct.imageUrl ? (
              <div className="relative flex h-44 w-full shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white sm:w-44 dark:border-slate-700 dark:bg-slate-900">
                <Image
                  src={importedShoppingProduct.imageUrl}
                  alt={importedShoppingProduct.title || "Imported product"}
                  fill
                  unoptimized
                  sizes="176px"
                  className="object-contain"
                />
              </div>
            ) : (
              <div className="flex h-44 w-full shrink-0 items-center justify-center rounded-lg bg-slate-200 text-sm text-slate-500 sm:w-44 dark:bg-slate-700">
                No image found
              </div>
            )}

            <div className="min-w-0 flex-1">
              <h5 className="font-semibold text-slate-900 dark:text-white">
                {importedShoppingProduct.title || "Untitled Product"}
              </h5>

              {importedShoppingProduct.brand && (
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Brand: {importedShoppingProduct.brand}
                </p>
              )}

               <div className="mt-3">
                <label
                  htmlFor="imported-shopping-product-price"
                  className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Product Price (INR)
                </label>
                <input
                  id="imported-shopping-product-price"
                  type="number"
                  min="0"
                  step="0.01"
                  value={importedShoppingProduct.price ?? ""}
                  onChange={(event) => {
                    const value = event.target.value;

                    setImportedShoppingProduct((current) =>
                      current
                        ? {
                            ...current,
                            price: value === "" ? null : Number(value),
                            currency: "INR",
                          }
                        : current,
                    );
                  }}
                  placeholder="Enter product price"
                  className="w-full max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-2 text-lg font-semibold text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                />
                {importedShoppingProduct.price === null && (
                  <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
                    Price wasn&apos;t extracted automatically. Please enter the price
                    shown on the original product page.
                  </p>
                )}
              </div>

              {importedShoppingProduct.description && (
                <p className="mt-2 line-clamp-4 text-sm text-slate-600 dark:text-slate-400">
                  {importedShoppingProduct.description}
                </p>
              )}

              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                Source: {importedShoppingProduct.siteName}
              </p>

              <a
                href={importedShoppingProduct.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-block break-all text-xs text-blue-600 hover:underline dark:text-blue-400"
              >
                View original product page
              </a>
            </div>
          </div>
        </div>
      )}

      <div className="mt-3 rounded-lg bg-slate-100 p-3 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-400">
        Some stores block automated extraction or require dynamic
        rendering. If extraction fails, product details may need to be
        entered manually.
      </div>
    </div>

    {/* Navigation */}
    <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-5 dark:border-slate-700">
      <button
        type="button"
        onClick={() => setCurrentStep(2)}
        className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800"
      >
        Back
      </button>

              <button
                type="button"
                onClick={() => setCurrentStep(3)}
                className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
              >
                Continue
              </button>
            </div>
          </section>
        )}
              {false && currentStep === 4 && objective && (
                <section data-campaign-step="4" className={cardClass}>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Step 4
                </p>

                <h2 className="mt-1 text-xl font-bold">
                  {objective === "app" ? "App promotion setup" : "Campaign details"}
                </h2>

                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {objective === "app"
                    ? "Share your public app store listing link and let AdCampin handle the setup."
                    : "Only enter information specific to this campaign. Your business information stays in your profile."}
                </p>

                <div className="mt-5">
                  <label htmlFor="campaignName" className="text-sm font-semibold">
                    Campaign name
                  </label>
                  <input
                    id="campaignName"
                    type="text"
                    value={campaignName}
                    onChange={(event) => {
                      setCampaignName(event.target.value);
                      setPlan(null);
                      setCreatedBuild(null);
                      setErrorMessage("");
                    }}
                    placeholder="Enter a campaign name"
                    maxLength={128}
                    className={fieldClass}
                  />
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    This name will appear in your Google Ads account.
                  </p>
                </div>

      <div className="mt-6 rounded-2xl border border-slate-200 p-5 dark:border-slate-700">
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          Do you want conversion tracking?
        </h3>

        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Conversion tracking helps measure valuable actions such as purchases,
          leads and website visits.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${
            conversionTrackingChoice === "yes"
              ? "border-slate-500 bg-slate-50 dark:border-slate-400 dark:bg-slate-950/30"
              : "border-slate-200 dark:border-slate-700"
          }`}>
            <input
              type="radio"
              name="conversionTrackingChoice"
              value="yes"
              checked={conversionTrackingChoice === "yes"}
              onChange={() => {
                setConversionTrackingChoice("yes");
                setPlan(null);
                setCreatedBuild(null);
                setErrorMessage("");
              }}
              className="mt-1 h-4 w-4 accent-slate-600"
            />
            <span>
              <span className="block text-sm font-semibold text-slate-900 dark:text-white">
                Yes, set up conversion tracking
              </span>
              <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
                Check my Google Ads account and guide me through any missing setup.
              </span>
            </span>
          </label>

          <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${
            conversionTrackingChoice === "no"
              ? "border-slate-500 bg-slate-50 dark:border-slate-400 dark:bg-slate-950/30"
              : "border-slate-200 dark:border-slate-700"
          }`}>
            <input
              type="radio"
              name="conversionTrackingChoice"
              value="no"
              checked={conversionTrackingChoice === "no"}
              onChange={() => {
                setConversionTrackingChoice("no");
                setPlan(null);
                setCreatedBuild(null);
                setErrorMessage("");
              }}
              className="mt-1 h-4 w-4 accent-slate-600"
            />
            <span>
              <span className="block text-sm font-semibold text-slate-900 dark:text-white">
                No, skip conversion tracking
              </span>
              <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
                Continue without conversion setup where the campaign supports it.
              </span>
            </span>
          </label>
        </div>
      </div>

      {isVideo && (
                  <div className="mt-5">
                    <label htmlFor="youtubeUrl" className="text-sm font-semibold">
                      YouTube video URL
                    </label>

                      <input
                        id="youtubeUrl"
                        type="url"
                        value={youtubeUrl}
                        onChange={(event) => {
                          setYoutubeUrl(event.target.value);
                          setPlan(null);
                          setErrorMessage("");
                        }}
                        placeholder="https://www.youtube.com/watch?v=…"
                        className={fieldClass}
                        autoComplete="url"
                      />

                    <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                      Unsupported campaign formats will be blocked before creation.
                    </p>
                  </div>
                )}

                <div className="mt-5">
                  <label htmlFor="destinationUrl" className="text-sm font-semibold">
                    {objective === "app"
                      ? "Google Play Store or Apple App Store URL"
                      : objective === "local"
                        ? "Business destination URL"
                        : "Destination URL"}
                  </label>

                    <input
                      id="destinationUrl"
                      type="url"
                      value={destinationUrl}
                      onChange={(event) => {
                        setDestinationUrl(event.target.value);
                        setPlan(null);
                        setErrorMessage("");
                      }}

                      placeholder={
                        objective === "app"
                          ? "Paste your Google Play or Apple App Store link"
                          : objective === "local"
                            ? "Enter your business destination URL"
                            : "https://example.com"
                      }
                      className={fieldClass}
                      autoComplete="url"
                    />
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    {objective === "app"
                      ? "AdCampin will analyze your app from its public store listing."
                      : destinationUrl.trim()
                        ? "Prefilled from your saved business profile. You can change the destination for this campaign."
                        : objective === "local"
                          ? "No website or Business Profile URL was found in your saved profile. Enter the destination URL for this campaign."
                          : "No website is saved in your business profile. Enter the destination URL for this campaign."}
                                   </p>
                </div>

                <div className="mt-6 flex items-center justify-between gap-3 border-t border-slate-200 pt-5 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(3)}
                    className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Back
                  </button>

                  <button
                    type="button"
                    onClick={() => setCurrentStep(5)}
                    disabled={!validCampaignDetails}
                    className="rounded-xl bg-slate-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Continue
                  </button>
                </div>
              </section>
            )}

      {currentStep === 3 && (
        <section data-campaign-step="3" className={cardClass}>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
            {campaignType === "SHOPPING" ? "Step 4" : "Step 3"}
          </p>
                <h2 className="mt-1 text-xl font-bold">Budget and duration</h2>
                <div className="mt-5 grid gap-5 sm:grid-cols-2">
                <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white">
                <span className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-slate-200/60 dark:bg-white/[0.04]" />
                    <span className="pointer-events-none absolute -bottom-12 -left-8 h-36 w-36 rounded-full bg-slate-200/40 dark:bg-white/[0.04]" />
                    <div className="relative z-10">
                      <div>
                        <label className="text-sm font-bold text-slate-900 dark:text-white">
                          Campaign budget (INR)
                        </label>

                      <div className="mt-2 grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setBudgetType("daily");
                            setPlan(null);
                            setCreatedBuild(null);
                            setErrorMessage("");
                          }}
                          className={`rounded-xl border px-4 py-3 text-sm font-bold transition ${
                            budgetType === "daily"
                              ? "border-slate-900 bg-slate-200 text-slate-900 ring-2 ring-slate-400 dark:border-white dark:bg-slate-800 dark:text-white"
                              : "border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                          }`}
                        >
                          Daily Budget
                        </button>

                          <button
                            type="button"
                            disabled={noEndDate}
                            onClick={() => {
                              setBudgetType("total");
                            setPlan(null);
                            setCreatedBuild(null);
                            setErrorMessage("");
                          }}
                          className={`rounded-xl border px-4 py-3 text-sm font-bold transition ${
                            noEndDate
                              ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-500"
                              : budgetType === "total"
                                ? "border-slate-900 bg-slate-200 text-slate-900 ring-2 ring-slate-400 dark:border-white dark:bg-slate-800 dark:text-white"
                                : "border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                          }`}
                        >
                          Total Budget
                        </button>
                      </div>

                      <div className="mt-3 flex items-center rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-950">
                        <span className="border-r border-slate-200 px-4 py-3 font-bold dark:border-slate-700">
                          ₹
                        </span>

                        <input
                          id="budgetAmount"
                          type="number"
                          min={budgetType === "daily" ? 100 : campaignDurationDays * 100}
                          step="0.01"
                          value={budgetAmount}
                          onChange={(event) => {
                            setBudgetAmount(event.target.value);
                            setPlan(null);
                            setCreatedBuild(null);
                            setErrorMessage("");
                          }}
                          className="w-full bg-transparent px-4 py-3 text-sm font-semibold outline-none"
                        />
                      </div>

                      <p className="mt-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                        {budgetType === "daily"
                          ? "Minimum budget: ₹100 per day."
                          : `Minimum total budget: ₹${(
                              campaignDurationDays * 100
                            ).toLocaleString("en-IN")} for the selected duration.`}
                      </p>

                      {budgetType === "total" && campaignDurationDays > 0 && (
                        <p className="mt-2 text-sm font-semibold text-slate-600 dark:text-slate-300">
                          Daily equivalent: ₹{dailyBudget.toFixed(2)} / day
                        </p>
                      )}
                    </div>
                    <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">Minimum starting budget: ₹100/day. Some campaign types may require more.</p>
                  </div>
                  </div>
                  <div className="space-y-4">
                    <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white">
                      <span className="pointer-events-none absolute -right-7 -top-7 h-28 w-28 rounded-full bg-slate-200/50 dark:bg-white/[0.04]" />
                      <div className="relative z-10">
                      <label
                        htmlFor="startDate"
                        className="text-sm font-bold text-white"
                      >
                        Start Date
                      </label>

                      <input
                        id="startDate"
                        type="date"
                        min={todayDate}
                        value={startDate}
                        onChange={(event) => {
                          const value = event.target.value;

                          setStartDate(value);

                          if (value && endDate <= value) {
                            setEndDate(
                              addDaysToDateInputValue(value, 1),
                            );
                          }

                          setPlan(null);
                          setCreatedBuild(null);
                          setErrorMessage("");
                        }}
                        className="mt-2 w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-900 outline-none transition focus:border-slate-500 focus:ring-2 focus:ring-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:ring-slate-800"
                      />
                      </div>
                    </div>
                    {!noEndDate && (
                      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white">
                        <span className="pointer-events-none absolute -right-7 -top-7 h-28 w-28 rounded-full bg-slate-200/50 dark:bg-white/[0.04]" />
                        <div className="relative z-10">
                        <label
                          htmlFor="endDate"
                          className="text-sm font-bold text-slate-900 dark:text-white"
                        >
                          End Date
                        </label>

                        <input
                          id="endDate"
                          type="date"
                          min={startDate
                            ? addDaysToDateInputValue(startDate, 1)
                            : todayDate}
                          value={endDate}
                          onChange={(event) => {
                            setEndDate(event.target.value);
                            setPlan(null);
                            setCreatedBuild(null);
                            setErrorMessage("");
                          }}
                          className="mt-2 w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-900 outline-none transition focus:border-slate-500 focus:ring-2 focus:ring-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:ring-slate-800"
                        />
                        </div>
                      </div>
                    )}

                    <label className="relative flex cursor-pointer items-center gap-3 overflow-hidden rounded-xl border border-slate-200 bg-white px-4 py-4 text-slate-900 shadow-sm transition hover:border-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:border-slate-500">
                      <span className="pointer-events-none absolute -right-5 -top-8 h-24 w-24 rounded-full bg-slate-200/50 dark:bg-white/[0.04]" />
                      <input
                        type="checkbox"
                        checked={noEndDate}
                        onChange={(event) => {
                          const checked = event.target.checked;

                          setNoEndDate(checked);

                          if (checked && budgetType === "total") {
                            setBudgetType("daily");
                          }

                          setPlan(null);
                          setCreatedBuild(null);
                          setErrorMessage("");
                        }}
                        className="relative z-10 h-4 w-4 rounded border-slate-400 accent-slate-900 focus:ring-slate-400 dark:accent-white"
                      />
                      <span className="relative z-10 text-sm font-bold text-slate-900 dark:text-white">
                        No end date
                      </span>
                    </label>

                    {noEndDate ? (
                      <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white px-4 py-4 text-slate-900 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white">
                        <span className="pointer-events-none absolute -right-5 -top-8 h-24 w-24 rounded-full bg-slate-200/50 dark:bg-white/[0.04]" />
                        <p className="relative z-10 text-sm font-bold text-slate-900 dark:text-white">
                          No end date selected
                        </p>
                        <p className="relative z-10 mt-1 text-xs text-slate-600 dark:text-slate-300">
                          Your campaign will continue running until you manually pause it.
                        </p>
                      </div>
                    ) : (
                      <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white px-4 py-4 text-slate-900 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white">
                        <span className="pointer-events-none absolute -right-5 -top-8 h-24 w-24 rounded-full bg-slate-200/50 dark:bg-white/[0.04]" />
                        <p className="relative z-10 text-xs font-semibold text-slate-500 dark:text-slate-400">
                          Calculated campaign duration
                        </p>
                        <p className="relative z-10 mt-1 text-lg font-bold text-slate-900 dark:text-white">
                          {validDateRange
                            ? `${campaignDurationDays} days`
                            : "Select valid dates"}
                        </p>
                      </div>
                      )}
                  </div>
                </div>

                <div className="mt-6 flex items-center justify-between gap-3 border-t border-slate-200 pt-5 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(2)}
                    className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Back
                  </button>

                  <button
                    type="button"
                    onClick={() => setCurrentStep(campaignType === "SHOPPING" ? 5 : 4)}
                    disabled={!validBudgetStep}
                    className="rounded-xl bg-slate-900 px-6 py-3 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
                  >
                    Continue
                  </button>
                </div>
            </section>
          )}

{false && currentStep >= 6 && (
  <section data-campaign-step="6" className={cardClass}>
    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
      Step 6
    </p>
    <h2 className="mt-1 text-xl font-bold">Bidding</h2>
    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
      Choose how Google Ads should optimize your campaign.
    </p>

    <div className="mt-5">
      <label htmlFor="priority" className="text-sm font-semibold">
        What do you want to focus on?
      </label>
      <DarkDropdown
        id="priority"
        value={priority}
        placeholder="Select bidding strategy"
        options={[
          { value: "highest_volume", label: "Maximize results" },
          { value: "lowest_cost", label: "Cost efficiency" },
        ]}
        onChange={(value) => {
          setPriority(value as Priority);
          setPlan(null);
          setCreatedBuild(null);
          setErrorMessage("");
        }}
      />
    </div>
  </section>
)}

{false && currentStep >= 7 && (
  <section data-campaign-step="7" className={cardClass}>
    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
      Step 7
    </p>
    <h2 className="mt-1 text-xl font-bold">Customer acquisition</h2>
    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
      Choose whether to optimize specifically for acquiring new customers.
    </p>

    <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
      <input
        type="checkbox"
        checked={customerAcquisitionEnabled}
        onChange={(event) => {
          setCustomerAcquisitionEnabled(event.target.checked);
          setCustomerAcquisitionMode("");
          setPlan(null);
          setCreatedBuild(null);
          setErrorMessage("");
        }}
        className="mt-1 h-4 w-4 accent-slate-600"
      />
      <span>
        <span className="block text-sm font-semibold">
          Optimize for new customers
        </span>
        <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
          Choose how your campaign should handle new customer acquisition.
        </span>
      </span>
    </label>

    {customerAcquisitionEnabled && (
      <div
        role="status"
        className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-900 dark:bg-slate-950/30"
      >
        <div className="flex items-start gap-3">
          <span className="text-xl" aria-hidden="true">🚀</span>
          <div>
            <h3 className="font-semibold text-slate-900 dark:text-slate-200">
              Coming Soon
            </h3>
            <p className="mt-1 text-sm text-slate-800 dark:text-slate-300">
              Customer acquisition optimization is under development.
              Turn this option off to continue with standard campaign creation.
            </p>
          </div>
        </div>
      </div>
    )}
  </section>
)}

{currentStep === 4 && objective && (
  <section data-campaign-step="4" className={cardClass}>
    <div className="mb-4 rounded-xl border border-slate-200 bg-white p-4 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white">
      <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Step 4 · AI Powered</p>
      <h2 className="mt-1 text-xl font-bold">Campaign details</h2>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Confirm your destination and continue.</p>
    </div>

    {isVideo && (
      <div className="mt-5">
        <label htmlFor="youtubeUrl" className="text-sm font-semibold">
          YouTube video URL
        </label>

        <input
          id="youtubeUrl"
          type="url"
          value={youtubeUrl}
          onChange={(event) => {
            setYoutubeUrl(event.target.value);
            setPlan(null);
            setErrorMessage("");
          }}
          placeholder="https://www.youtube.com/watch?v=…"
          className={fieldClass}
          autoComplete="url"
        />

        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          Unsupported campaign formats will be blocked before creation.
        </p>
      </div>
    )}


    <div className="mt-5">
      {profileLoading ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-4 dark:border-slate-700 dark:bg-slate-800">
          <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
            Loading your saved business destination...
          </p>
        </div>
      ) : objective === "app" ? (
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white">
          <div className="relative z-10">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              App promotion
            </p>

            <label
              htmlFor="appPlatform"
              className="mt-3 block text-sm font-bold"
            >
              Select your app platform
            </label>


            <DarkDropdown
              id="appPlatform"
              value={appPlatform}
              placeholder="Choose platform"
              options={[
                {
                  value: "android",
                  label: "Android – Google Play",
                },
                {
                  value: "ios",
                  label: "iOS – Apple App Store",
                },
              ]}
              onChange={(platformValue) => {
                const platform = platformValue as
                  | "android"
                  | "ios"
                  | "";

                setAppPlatform(platform);
                setAppStoreUrl(
                  platform === "android"
                    ? profile?.app_android_url?.trim() || ""
                    : platform === "ios"
                      ? profile?.app_ios_url?.trim() || ""
                      : "",
                );
                setPlan(null);
                setErrorMessage("");
              }}
            />

            {appPlatform && (
              <>
                <label
                  htmlFor="appStoreUrl"
                  className="mt-5 block text-sm font-bold"
                >
                  {appPlatform === "android"
                    ? "Google Play Store listing URL"
                    : "Apple App Store listing URL"}
                </label>

                <input
                  id="appStoreUrl"
                  type="url"
                  value={appStoreUrl}
                  onChange={(event) => {
                    setAppStoreUrl(event.target.value);
                    setPlan(null);
                    setErrorMessage("");
                  }}
                  placeholder={
                    appPlatform === "android"
                      ? "https://play.google.com/store/apps/details?id=..."
                      : "https://apps.apple.com/app/..."
                  }
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-900 outline-none transition focus:border-slate-500 focus:ring-2 focus:ring-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:ring-slate-800"
                  autoComplete="url"
                />

                <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                  Enter the public store listing URL for the selected platform.
                  You can edit the saved URL if needed.
                </p>
              </>
            )}
          </div>
        </div>
      ) : isHttpUrl(destinationUrl) ? (
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white">
          <span className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-slate-200/50 dark:bg-white/[0.04]" />
          <div className="relative z-10">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Campaign destination
            </p>
            <p className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
              Using your saved destination
            </p>
            <p className="mt-2 break-all text-sm text-slate-700 dark:text-slate-300">
              {destinationUrl}
            </p>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              AdCampin will automatically use this destination for your campaign.
            </p>
          </div>
        </div>
      ) : (
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white">
          <span className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-slate-200/50 dark:bg-white/[0.04]" />
          <div className="relative z-10">
            <label
              htmlFor="destinationUrl"
              className="text-sm font-bold text-slate-900 dark:text-white"
            >
              {objective === "local"
                ? "Business destination URL"
                : "Destination URL"}
            </label>

            <input
              id="destinationUrl"
              type="url"
              value={destinationUrl}
              onChange={(event) => {
                setDestinationUrl(event.target.value);
                setPlan(null);
                setErrorMessage("");
              }}
              placeholder="https://example.com"
              className="mt-2 w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-900 outline-none transition focus:border-slate-500 focus:ring-2 focus:ring-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:ring-slate-800"
              autoComplete="url"
            />

            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
              No valid destination URL was found in your saved Business Profile.
              Enter one to continue.
            </p>
          </div>
        </div>
      )}
    </div>

    <div className="mt-6 flex items-center justify-between gap-3 border-t border-slate-200 pt-5 dark:border-slate-700">
      <button
        type="button"
        onClick={() => setCurrentStep(3)}
        className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        Back
      </button>
      <button
        type="button"
        onClick={() => setCurrentStep(5)}
        disabled={!validInputs || profileLoading}
        className="rounded-xl bg-slate-950 px-6 py-3 text-sm font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200"
      >
        Continue
      </button>
    </div>
  </section>
)}

{currentStep === 5 && objective && (
  <section data-campaign-step="5" className={cardClass}>
    <div className="mb-4">
      <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Step 5</p>
    </div>
    <div className="relative mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white sm:p-6">
      <span className="pointer-events-none absolute -right-8 -top-10 h-36 w-36 rounded-full bg-slate-200/50 dark:bg-white/[0.04]" />
      <span className="pointer-events-none absolute -bottom-12 left-1/3 h-32 w-32 rounded-full bg-slate-200/30 dark:bg-white/[0.04]" />

      {objective === "app" && (
        <div className="relative z-10 rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-950">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-white text-2xl dark:border-slate-700 dark:bg-slate-800">
              📱
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">
                App promotion
              </p>
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                App Install campaign setup
              </h3>
            </div>
          </div>

          <div className="mt-5 space-y-3 text-sm">
            <div>
              <p className="font-semibold text-slate-500 dark:text-slate-400">
                App platform
              </p>
              <p className="font-bold text-slate-900 dark:text-white">
                {appPlatform === "android" ? "Android" : appPlatform === "ios" ? "iOS" : "Not selected"}
              </p>
            </div>

            <div>
              <p className="font-semibold text-slate-500 dark:text-slate-400">
                App Store listing
              </p>
              <p className="break-all font-medium text-slate-900 dark:text-white">
                {appStoreUrl || "Not provided"}
              </p>
            </div>
          </div>

          <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300">
            App Install campaigns use app-specific install optimization and measurement. Website conversion tracking is not required for this setup.
          </p>
        </div>
      )}

      <div className={objective === "app" ? "hidden" : "relative z-10"}>
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-2xl dark:border-slate-700 dark:bg-slate-800">
            🎯
          </span>
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">
              Conversion setup
            </p>
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Do you want conversion tracking?
            </h3>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <label
            className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${
              conversionTrackingChoice === "yes"
                ? "border-slate-900 bg-slate-200 text-slate-900 shadow-sm dark:border-white dark:bg-slate-800 dark:text-white"
                : "border-slate-200 bg-slate-50 text-slate-900 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-200 dark:hover:bg-slate-800"
            }`}
          >
          <input
            type="radio"
            name="conversionTrackingChoice"
            value="yes"
            checked={conversionTrackingChoice === "yes"}
            disabled={isConversionTrackingUnavailable(campaignType)}
            onChange={() => {
              setConversionTrackingChoice("yes");
              setPlan(null);
              setCreatedBuild(null);
              setConversionVerification(null);
              setErrorMessage("");
            }}
            className="mt-1 h-4 w-4 accent-slate-600 disabled:cursor-not-allowed"
          />
            <span>
              <span className="block text-sm font-bold">
                Yes, set up conversion tracking
              </span>
              <span className={`mt-1 block text-xs ${
                conversionTrackingChoice === "yes"
                  ? "text-slate-800"
                  : "text-white/75"
              }`}>
                Check my Google Ads account and show me the required actions.
              </span>
            </span>
          </label>

          <label
            className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${
              conversionTrackingChoice === "no"
                ? "border-slate-900 bg-slate-200 text-slate-900 shadow-sm dark:border-white dark:bg-slate-800 dark:text-white"
                : "border-slate-200 bg-slate-50 text-slate-900 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-200 dark:hover:bg-slate-800"
            }`}
          >
            <input
              type="radio"
              name="conversionTrackingChoice"
              value="no"
              checked={conversionTrackingChoice === "no"}
              disabled={isConversionTrackingMandatory(campaignType)}
              onChange={() => {
                setConversionTrackingChoice("no");
                setPlan(null);
                setCreatedBuild(null);
                setConversionVerification(null);
                setErrorMessage("");
              }}
              className="mt-1 h-4 w-4 accent-slate-900 dark:accent-white disabled:cursor-not-allowed"
            />
            <span>
              <span className="block text-sm font-bold">
                No, skip conversion tracking
              </span>
              <span className={`mt-1 block text-xs ${
                conversionTrackingChoice === "no"
                  ? "text-slate-800"
                  : "text-white/75"
              }`}>
                Continue without conversion setup where the campaign supports it.
              </span>
            </span>
          </label>
        </div>

                {isConversionTrackingUnavailable(campaignType) && (
              <p className="mt-3 rounded-lg border border-red-300 bg-red-50 p-3 text-sm font-medium text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-400">
                Conversion Tracking is not available with this campaign type
              </p>
        )}

        {isConversionTrackingMandatory(campaignType) && (
          <p className="mt-3 rounded-lg border border-red-300 bg-red-50 p-3 text-sm font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-400">
            Conversion Tracking is mandatory for this campaign
          </p>
        )}

        {conversionTrackingChoice === "yes" && (
          <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950">
            <div className="flex items-start gap-3">
              <span className="text-2xl" aria-hidden="true">
                🔍
              </span>
              <div>
                <h4 className="font-bold text-slate-900 dark:text-white">
                  Check your Google Ads conversion tracking
                </h4>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleCheckConversionTracking}
                disabled={conversionChecking}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-slate-800 shadow-md transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {conversionChecking ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-400/30 border-t-slate-900 dark:border-slate-600/30 dark:border-t-white" />
                    Checking Google Ads...
                  </>
                ) : (
                  "Check Conversion Tracking →"
                )}
              </button>

              {conversionVerification?.conversionConfigurationVerified === true && (
                <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                  ✓ Conversion configuration verified
                </p>
              )}
            </div>

            {conversionVerification &&
              conversionVerification.conversionConfigurationVerified !== true && (
              <div className={`mt-4 rounded-xl border p-4 ${
                conversionVerification.conversionConfigurationVerified === true
                  ? "border-slate-200 bg-slate-50 text-slate-950 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  : "border-slate-300 bg-slate-100 text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              }`}>
                {conversionVerification.conversionConfigurationVerified === true ? (
                  <h4 className="font-bold">
                    ✓ Conversion configuration verified
                  </h4>
                ) : (
                  <>
                    <h4 className="font-bold">
                      Conversion setup incomplete
                    </h4>

                    <p className="mt-2 text-sm">
                      A matching primary conversion action is required for this objective.
                    </p>

                    <p className="mt-2 text-sm">
                      In Google Ads, make the matching action Primary and include it
                      in the Conversions metric. Also verify your Google tag and event setup.
                    </p>

                    <div className="mt-5 border-t border-current/15 pt-4">
                      <h5 className="font-bold">
                        Suggested conversion action
                      </h5>

                      <p className="mt-2 text-sm">
                        Review the proposed settings and approve creation when ready.
                      </p>

                      <button
                        type="button"
                        onClick={handlePrepareConversionProposal}
                        disabled={
                          conversionProposalLoading ||
                          conversionCreating
                        }
                        className="mt-3 inline-flex items-center justify-center rounded-lg bg-slate-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {conversionProposalLoading
                          ? "Preparing proposal..."
                          : "Prepare Conversion Action →"}
                      </button>

                      {conversionProposalObjective ===
                        String(objective ?? "").toLowerCase() &&
                        conversionProposalData && (
                          <div className="mt-4 rounded-xl border border-current/20 p-4">
                            {conversionProposalData.available === true &&
                            conversionProposalData.proposal ? (
                              <>
                                <h6 className="font-bold">
                                  Proposed conversion action
                                </h6>

                                <dl className="mt-3 space-y-2 text-sm">
                                  <div>
                                    <dt className="font-semibold">
                                      Name
                                    </dt>
                                    <dd>
                                      {conversionProposalData.proposal.name}
                                    </dd>
                                  </div>

                                  <div>
                                    <dt className="font-semibold">
                                      Category
                                    </dt>
                                    <dd>
                                      {conversionProposalData.proposal.category}
                                    </dd>
                                  </div>

                                  <div>
                                    <dt className="font-semibold">
                                      Origin
                                    </dt>
                                    <dd>
                                      {conversionProposalData.proposal.origin}
                                    </dd>
                                  </div>

                                  <div>
                                    <dt className="font-semibold">
                                      Type
                                    </dt>
                                    <dd>
                                      {conversionProposalData.proposal.type}
                                    </dd>
                                  </div>

                                  <div>
                                    <dt className="font-semibold">
                                      Purpose
                                    </dt>
                                    <dd>
                                      {conversionProposalData.proposal.purpose}
                                    </dd>
                                  </div>

                                  <div>
                                    <dt className="font-semibold">
                                      Conversion customer ID
                                    </dt>
                                    <dd>
                                      {conversionProposalData.conversionCustomerId}
                                    </dd>
                                  </div>

                                  <div>
                                    <dt className="font-semibold">
                                      Bidding priority
                                    </dt>
                                    <dd>Secondary — not used as a primary bidding goal</dd>
                                  </div>
                                </dl>

                                <p className="mt-3 rounded-lg border border-slate-200 bg-slate-100 p-3 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                  {conversionProposalData.proposal.note}
                                </p>

                                <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-lg border border-current/20 p-3">
                                  <input
                                    type="checkbox"
                                    checked={conversionApprovalChecked}
                                    disabled={conversionCreating}
                                    onChange={(event) =>
                                      setConversionApprovalChecked(
                                        event.target.checked
                                      )
                                    }
                                    className="mt-1 h-4 w-4 accent-slate-700"
                                  />

                                  <span className="text-sm font-semibold">
                                    I have reviewed this proposal and explicitly
                                    approve creating this conversion action in
                                    my connected Google Ads account.
                                  </span>
                                </label>

                                <button
                                  type="button"
                                  onClick={handleCreateApprovedConversionAction}
                                  disabled={
                                    !conversionApprovalChecked ||
                                    conversionCreating
                                  }
                                  className="mt-4 inline-flex w-full items-center justify-center rounded-lg bg-slate-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto"
                                >
                                  {conversionCreating
                                    ? "Creating conversion action..."
                                    : "Approve & Create Conversion Action"}
                                </button>
                              </>
                            ) : (
                              <>
                                <h6 className="font-bold">
                                  Conversion action cannot be created
                                </h6>

                                <p className="mt-2 text-sm">
                                  {conversionProposalData.reason ||
                                    "No new conversion action is available for this objective."}
                                </p>

                                {conversionProposalData.alreadyExists === true &&
                                  Array.isArray(
                                    conversionProposalData.existingActions
                                  ) && (
                                    <div className="mt-3 space-y-2">
                                      {conversionProposalData.existingActions.map(
                                        (
                                          action: {
                                            id?: string;
                                            name?: string;
                                            category?: string;
                                            status?: string;
                                          },
                                          index: number
                                        ) => (
                                          <div
                                            key={action.id || index}
                                            className="rounded-lg border border-current/15 p-3 text-sm"
                                          >
                                            <p className="font-semibold">
                                              {action.name || "Existing conversion action"}
                                            </p>
                                            <p className="mt-1 text-xs">
                                              {action.category} · {action.status}
                                            </p>
                                          </div>
                                        )
                                      )}
                                    </div>
                                  )}
                              </>
                            )}
                          </div>
                        )}

                      {conversionCreatedResult && (
                        <div className="mt-4 rounded-xl border border-slate-300 bg-slate-50 p-4 text-slate-950">
                          <h6 className="font-bold">
                            ✓ Conversion action created successfully
                          </h6>

                          <p className="mt-2 text-sm">
                            {conversionCreatedResult.action?.name}
                          </p>

                          <p className="mt-2 text-sm">
                            Status: {conversionCreatedResult.action?.status}
                          </p>

                          <p className="mt-2 text-sm">
                            Bidding priority: Secondary
                          </p>

                          <p className="mt-3 text-sm">
                            {conversionCreatedResult.nextStep}
                          </p>

                          <p className="mt-2 text-xs">
                            {conversionCreatedResult.notice}
                          </p>
                        </div>
                      )}
                    </div>
                  </>
                )}

                {String(objective ?? "").toLowerCase() === "traffic" &&
                  String(campaignType ?? "").toUpperCase() === "PERFORMANCE_MAX" &&
                  conversionVerification.conversionConfigurationVerified !== true && (
                    <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white">
                      <h5 className="font-bold">
                        Use the existing Website Page View conversion
                      </h5>

                      <p className="mt-2 text-sm">
                        AdCampin found an existing Website Page View conversion
                        action. It can be made Primary and included in the
                        Conversions metric so Performance Max can use it as a
                        bidding goal.
                      </p>

                      <p className="mt-2 text-sm">
                        This changes the conversion action&apos;s bidding priority
                        in your connected Google Ads account. It does not verify
                        that your website tag or page-view event is firing.
                      </p>

                      <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 bg-white p-3 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800">
                        <input
                          type="checkbox"
                          checked={trafficPromotionApprovalChecked}
                          disabled={trafficPromotionLoading}
                          onChange={(event) =>
                            setTrafficPromotionApprovalChecked(
                              event.target.checked
                            )
                          }
                          className="mt-1 h-4 w-4 accent-slate-900 dark:accent-white"
                        />
                        <span className="text-sm font-semibold">
                          I have reviewed this change and explicitly approve
                          making AdCampin - Website Page View a Primary
                          conversion action and including it in the Conversions
                          metric in my connected Google Ads account.
                        </span>
                      </label>

                      <button
                        type="button"
                        onClick={handlePromoteTrafficConversion}
                        disabled={
                          !trafficPromotionApprovalChecked ||
                          trafficPromotionLoading
                        }
                        className="mt-4 inline-flex w-full items-center justify-center rounded-lg border border-slate-300 bg-slate-100 px-5 py-3 text-sm font-bold text-slate-900 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700 sm:w-auto"
                      >
                        {trafficPromotionLoading
                          ? "Updating Google Ads..."
                          : "Approve & Update Existing Conversion"}
                      </button>

                      {trafficPromotionResult && (
                        <div
                          className={`mt-4 rounded-lg border p-3 text-sm ${
                            trafficPromotionResult.success === true
                              ? "border-slate-200 bg-slate-100 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                              : "border-slate-300 bg-slate-200 text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                          }`}
                        >
                          <p className="font-bold">
                            {trafficPromotionResult.success === true
                              ? "✓ Conversion action updated"
                              : "Conversion action was not updated"}
                          </p>
                          <p className="mt-1">
                            {trafficPromotionResult.userMessage ||
                              trafficPromotionResult.message ||
                              trafficPromotionResult.error ||
                              "The request has completed."}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>

    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5 dark:border-slate-700">
      <button
        type="button"
        onClick={() => setCurrentStep(4)}
        className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        Back
      </button>

      <button
        type="button"
        onClick={
            campaignType === "SHOPPING" && plan
              ? () => handleCreateCampaign(plan)
              : handleOneClickCampaignCreation
          }
          disabled={
            !validInputs ||
            planning ||
            profileLoading ||
            (objective !== "app" &&
              campaignType !== "SHOPPING" &&
              ((!isConversionTrackingUnavailable(campaignType) &&
                conversionTrackingChoice === null) ||
                conversionChecking ||
                (conversionTrackingChoice === "yes" &&
                  conversionVerification?.conversionConfigurationVerified !== true)))
          }
        className="inline-flex items-center justify-center rounded-xl bg-slate-950 px-6 py-3 text-sm font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200"
      >
      {planning
        ? "CAMPAIGN IN PROGRESS…"
        : "CREATE CAMPAIGN"}
      </button>
    </div>

    {planning && campaignProgressStage && (
      <div role="status" aria-live="polite" className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center gap-3">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-400/30 border-t-slate-900 dark:border-slate-600/30 dark:border-t-white" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{campaignProgressStage}</p>
        </div>
      </div>
    )}

    {!objective && (
      <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
        Choose a campaign goal to continue.
      </p>
    )}

    {objective && !validInputs && (
      <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
        Enter a valid destination URL, a valid daily budget of at least ₹100, a duration of at least 30 days{isVideo ? ", and a valid YouTube video URL" : ""}.
      </p>
    )}

    {plan && (
      <div className="mt-6 space-y-5 border-t border-slate-200 pt-6 dark:border-slate-700">
               <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white">
          <span className="pointer-events-none absolute -right-10 -top-12 h-44 w-44 rounded-full bg-slate-200/50 dark:bg-white/[0.04]" />
          <span className="pointer-events-none absolute -bottom-16 left-1/3 h-40 w-40 rounded-full bg-slate-200/30 dark:bg-white/[0.04]" />
          <div className="relative z-10">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              ✦ AI recommendation
            </p>
            <h3 className="mt-3 text-2xl font-black text-slate-900 dark:text-white">
              {plan.campaign_name || "Recommended campaign"}
            </h3>
            <p className="mt-2 inline-flex rounded-full border border-slate-200 bg-slate-100 px-3 py-1.5 text-sm font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {plan.recommended_campaign_type || "Campaign type selected by AI"}
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Estimated impressions", plan.estimated_impressions],
            ["Estimated clicks", plan.estimated_clicks],
            ["Estimated results", plan.estimated_results],
            ["Estimated cost/result", money(plan.estimated_cost_per_result)],
          ].map(([label, value]) => (
            <div
              key={String(label)}
                            className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900"
            >
                            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">{label}</p>
                            <p className="mt-2 text-xl font-black text-slate-950 dark:text-slate-100">
                {value === null || value === undefined || value === "" ? "—" : String(value)}
              </p>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
          <h3 className="font-bold">Campaign setup</h3>
          <dl className="mt-3 space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">Objective</dt>
              <dd className="text-right font-semibold">{plan.objective || objective}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">Bidding strategy</dt>
              <dd className="text-right font-semibold">{plan.bidding_strategy || "AI recommendation"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">Target location</dt>
              <dd className="text-right font-semibold">{plan.target_location || "See strategy details"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">Devices</dt>
              <dd className="text-right font-semibold">
                {Array.isArray(plan.devices) ? plan.devices.join(", ") : "AI recommendation"}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">Confidence</dt>
              <dd className="text-right font-semibold">{plan.confidence || "—"}</dd>
            </div>
          </dl>
        </div>

        {Array.isArray(plan.reasoning) && plan.reasoning.length > 0 && (
          <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
            <h3 className="font-bold">Why this recommendation?</h3>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-slate-600 dark:text-slate-400">
              {plan.reasoning.map((item: string, index: number) => (
                <li key={`${index}-${item}`}>{item}</li>
              ))}
            </ul>
          </div>
        )}

                {conversionVerification?.conversionConfigurationVerified === true && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-900/50 dark:bg-slate-950/20">
            <h3 className="font-bold text-slate-900 dark:text-slate-200">
              ✓ Conversion configuration verified
            </h3>
          </div>
        )}

        {Array.isArray(plan.warnings) && plan.warnings.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-900/50 dark:bg-slate-950/20">
            <h3 className="font-bold text-slate-900 dark:text-slate-200">Important notes</h3>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-slate-800 dark:text-slate-200">
              {plan.warnings.map((item: string, index: number) => (
                <li key={`${index}-${item}`}>{item}</li>
              ))}
            </ul>
          </div>
        )}

          {createdBuild &&
            createdBuild.ready_for_review === true &&
            ["performance max", "performance_max", "pmax"].some(
              (type) =>
                String(plan.recommended_campaign_type ?? "")
                  .trim()
                  .toLowerCase()
                  .includes(type),
            ) && (
              <div className="space-y-5 rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-900/50 dark:bg-slate-950/20">
                                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-200">
                    Performance Max — Asset Review
                  </h3>
                  <p className="mt-1 text-sm text-slate-800 dark:text-slate-300">
                    Your creative assets passed review validation. No Google
                    Ads campaign has been created.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-900/50 dark:bg-slate-950">
                  <h4 className="font-bold">Campaign schedule</h4>
                  <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">
                        Start date
                      </dt>
                      <dd className="mt-1 font-semibold">{startDate}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">
                        End date
                      </dt>
                      <dd className="mt-1 font-semibold">
                        {noEndDate ? "No end date" : endDate}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">
                        Duration
                      </dt>
                      <dd className="mt-1 font-semibold">
                        {noEndDate ? "Ongoing" : `${campaignDurationDays} days`}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-900/50 dark:bg-slate-950">
                  <h4 className="font-bold">Business and destination</h4>
                  <dl className="mt-3 space-y-2 text-sm">
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">
                        Business name
                      </dt>
                      <dd className="font-semibold">
                        {createdBuild.performance_max_assets?.business_name || "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">
                        Final URL
                      </dt>
                      <dd className="break-all font-semibold">
                        {createdBuild.performance_max_assets?.final_url || "—"}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-900/50 dark:bg-slate-950">
                  <h4 className="font-bold">Headlines</h4>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                    {(createdBuild.performance_max_assets?.headlines || []).map(
                      (item: string, index: number) => (
                        <li key={`pmax-headline-${index}`}>{item}</li>
                      ),
                    )}
                  </ul>

                  <h4 className="mt-4 font-bold">Long headlines</h4>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                    {(createdBuild.performance_max_assets?.long_headlines || []).map(
                      (item: string, index: number) => (
                        <li key={`pmax-long-headline-${index}`}>{item}</li>
                      ),
                    )}
                  </ul>

                  <h4 className="mt-4 font-bold">Descriptions</h4>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                    {(createdBuild.performance_max_assets?.descriptions || []).map(
                      (item: string, index: number) => (
                        <li key={`pmax-description-${index}`}>{item}</li>
                      ),
                    )}
                  </ul>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-900/50 dark:bg-slate-950">
                  <h4 className="font-bold">Saved creative images</h4>
                  <div className="mt-3 grid grid-cols-2 gap-3 text-center text-sm sm:grid-cols-4">
                    {[
                      ["Landscape", createdBuild.pmax_asset_counts?.landscape],
                      ["Square", createdBuild.pmax_asset_counts?.square],
                      ["Portrait", createdBuild.pmax_asset_counts?.portrait],
                      ["Logo", createdBuild.pmax_asset_counts?.logo],
                    ].map(([label, count]) => (
                      <div
                        key={String(label)}
                        className="rounded-lg bg-slate-50 p-3 dark:bg-slate-900"
                      >
                        <p className="text-xl font-black">
                          {typeof count === "number" ? count : 0}
                        </p>
                        <p className="mt-1 text-slate-500 dark:text-slate-400">
                          {label}
                        </p>
                      </div>
                    ))}
                  </div>
                  <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                    Images are retrieved from your saved Business Profile
                    assets.
                  </p>
                </div>


<div className="rounded-xl border border-slate-200 bg-white p-4 text-sm dark:border-slate-700 dark:bg-slate-950">
  <h4 className="font-bold text-slate-900 dark:text-white">
    Performance Max — Live readiness status
  </h4>

  <div className="mt-4 space-y-4">
    <div>
      <p className="font-semibold text-slate-800 dark:text-slate-200">
        Campaign execution
      </p>
      {isCampaignCreationImplemented("PERFORMANCE_MAX") ? (
        <p className="mt-1 text-slate-700 dark:text-slate-400">
          Enabled. AdCampin can proceed through its Performance Max campaign
          creation workflow, subject to the remaining validation checks.
        </p>
      ) : (
        <p className="mt-1 text-slate-700 dark:text-slate-400">
          Disabled. Performance Max campaign execution is not currently enabled
          in the capability registry.
        </p>
      )}
    </div>

    <div className="border-t border-slate-200 pt-4 dark:border-slate-700">
      <p className="font-semibold text-slate-800 dark:text-slate-200">
        Conversion tracking
      </p>

      {conversionChecking ? (
        <p className="mt-1 text-slate-700 dark:text-slate-400">
          Verification is currently in progress.
        </p>
      ) : conversionVerification?.conversionConfigurationVerified === true ? (
        <p className="mt-1 text-slate-700 dark:text-slate-400">
          Verified. The latest conversion configuration check passed.
        </p>
      ) : conversionVerification?.conversionConfigurationVerified === false ? (
        <div className="mt-1 text-slate-700 dark:text-slate-400">
          <p>Verification did not pass.</p>
          {typeof conversionVerification.reason === "string" &&
            conversionVerification.reason.length > 0 && (
              <p className="mt-1">{conversionVerification.reason}</p>
            )}
        </div>
      ) : conversionTrackingChoice === "no" ? (
        <p className="mt-1 text-slate-600 dark:text-slate-400">
          Conversion verification has not been completed in this review.
          The campaign creation API will independently verify the required
          conversion configuration before submission.
        </p>
      ) : (
        <p className="mt-1 text-slate-600 dark:text-slate-400">
          Not yet verified in this review. The campaign creation API will
          independently verify the required conversion configuration before
          submission.
        </p>
      )}
    </div>

    <div className="border-t border-slate-200 pt-4 dark:border-slate-700">
      <p className="font-semibold text-slate-800 dark:text-slate-200">
        Google Ads resources
      </p>
      <p className="mt-1 text-slate-600 dark:text-slate-400">
        No campaign or campaign budget has been created during this asset
        review. These resources are created during the campaign submission
        workflow. The Performance Max campaign is configured to start in
        PAUSED status.
      </p>
    </div>
  </div>
</div>


                {Array.isArray(createdBuild.warnings) &&
                  createdBuild.warnings.length > 0 && (
                    <div className="text-sm">
                      <h4 className="font-bold">Additional notes</h4>
                      <ul className="mt-2 list-disc space-y-1 pl-5">
                        {createdBuild.warnings.map(
                          (warning: string, index: number) => (
                            <li key={`pmax-warning-${index}`}>
                              {warning}
                            </li>
                          ),
                        )}
                      </ul>
                    </div>
                  )}
              </div>
            )}

          {createdBuild &&
            createdBuild.ready_for_review !== true && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-900 dark:border-slate-900/50 dark:bg-slate-950/20 dark:text-slate-200">
              <h3 className="font-bold">
                Campaign creation is blocked
              </h3>

              <p className="mt-2">
                No campaign has been created. Fix the issues below before continuing.
              </p>

              {typeof createdBuild.blocking_reason === "string" && (
                <p className="mt-2">
                  {createdBuild.blocking_reason}
                </p>
              )}

              {Array.isArray(createdBuild.warnings) &&
                createdBuild.warnings.some(
                  (warning: unknown) =>
                    typeof warning === "string" &&
                    warning.startsWith("Performance Max asset validation"),
                ) && (
                  <div className="mt-3">
                    <h4 className="font-semibold">
                      Performance Max asset validation errors
                    </h4>
                    <ul className="mt-2 list-disc space-y-1 pl-5">
                      {createdBuild.warnings
                        .filter(
                          (warning: unknown) =>
                            typeof warning === "string" &&
                            warning.startsWith("Performance Max asset validation"),
                        )
                        .map((warning: string, index: number) => (
                          <li key={`pmax-error-${index}`}>{warning}</li>
                        ))}
                    </ul>
                  </div>
                )}

              {Array.isArray(createdBuild.warnings) &&
                createdBuild.warnings.some(
                  (warning: unknown) =>
                    typeof warning === "string" &&
                    warning.startsWith("Search ad asset validation"),
                ) && (
                  <div className="mt-3">
                    <h4 className="font-semibold">
                      Search ad asset validation errors
                    </h4>
                    <ul className="mt-2 list-disc space-y-1 pl-5">
                      {createdBuild.warnings
                        .filter(
                          (warning: unknown) =>
                            typeof warning === "string" &&
                            warning.startsWith("Search ad asset validation"),
                        )
                        .map((warning: string, index: number) => (
                          <li key={`search-error-${index}`}>{warning}</li>
                        ))}
                    </ul>
                  </div>
                )}
            </div>
          )}


      </div>
    )}
  </section>
)}

{currentStep === 6 && (
  <section
    data-campaign-step="6"
    className="mx-auto w-full max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white sm:p-8"
  >
    <div className="mb-6">
      <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
        STEP 6
      </p>
    </div>

    <div className="text-center">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-3xl dark:bg-slate-800">
        🚀
      </div>

      <h2 className="mt-5 text-2xl font-extrabold sm:text-3xl">
        Building your campaign
      </h2>

      <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        AdCampin is setting up your campaign in Google Ads. This may take a
        few moments. Please keep this page open while the process completes.
      </p>
    </div>

    <div className="mt-8">
    <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
      <div
        className="h-full rounded-full bg-slate-900 transition-all duration-700 ease-in-out dark:bg-white"
        style={{ width: `${campaignProgressPercent}%` }}
      />
    </div>

      <div className="mt-5 flex items-center justify-center gap-3">
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-400/30 border-t-slate-900 dark:border-slate-600/30 dark:border-t-white" />

        <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
          Campaign creation in progress...
        </p>
      </div>

      {campaignProgressStage && (
        <p className="mt-3 text-center text-xs text-slate-500 dark:text-slate-400">
          {campaignProgressStage}
        </p>
      )}
    </div>
  </section>
)}

{errorMessage && currentStep === 5 && (
  <div
    ref={errorRef}
    role="alert"
    className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm font-medium text-slate-700 dark:border-slate-900/50 dark:bg-slate-950/20 dark:text-slate-300"
  >
    <p>{errorMessage}</p>

    {profileIncomplete && (
      <Link
        href="/dashboard/settings"
        className="mt-3 inline-flex items-center rounded-lg bg-slate-700 px-4 py-2 font-bold text-white transition hover:bg-slate-800 dark:bg-slate-600 dark:hover:bg-slate-500"
      >
        Complete Business Profile →
      </Link>
    )}
  </div>
)}
</div>
)}
</div>
</main>
</div>
);
}
