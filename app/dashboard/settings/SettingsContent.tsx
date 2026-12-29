"use client";

import { useEffect, useState } from "react";
import NextImage from "next/image";
import DashboardProfileCompletion from "../components/DashboardProfileCompletion";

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

type BusinessVideo = {
  name: string;
  path: string;
  url: string;
  created_at: string | null;
  size_bytes: number | null;
  content_type: string | null;
};

type ApiResponse = {
  success?: boolean;
  error?: string;
  message?: string;
  videos?: BusinessVideo[];
  video?: {
    name?: string;
    path?: string;
    url?: string;
    size_bytes?: number;
    content_type?: string;
  };
  logo_url?: string;
  asset?: PmaxCreativeAsset;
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
  gstin: string | null;
  gstin_status: string | null;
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
  target_customer_demographics: Record<string, unknown> | null;
  conversion_tracking_status: string | null;
  conversion_tracking_notes: string | null;
  profile_completion_status: Record<string, unknown> | null;
};

type SettingsContentProps = {
  initialProfile: BusinessProfile | null;
};

type FormState = {
  business_name: string;
  industry: string;
  sub_industry: string;
  city: string;
  locality: string;
  pin_code: string;
  website: string;
  business_description: string;
  unique_selling_point: string;
  business_type: string;
  business_email: string;
  business_phone: string;
  business_address: string;
  country: string;
  product_service_details: string;
  logo_url: string;
  business_video_url: string;
  business_video_horizontal_url: string;
  business_video_square_url: string;
  gstin: string;
  gstin_status: string;
  google_business_profile_url: string;
  facebook_url: string;
  instagram_url: string;
  linkedin_url: string;
  youtube_channel_url: string;
  app_android_url: string;
  app_ios_url: string;
  target_customer_description: string;
  target_customer_locations: Array<{
    country: string;
    state: string;
    city: string;
  }>;
  target_customer_age_ranges: string;
  target_customer_languages: string[];
  target_customer_interests: string;
  target_customer_demographics: Record<string, unknown>;
  conversion_tracking_status: string;
  conversion_tracking_notes: string;
  profile_completion_status: Record<string, string>;
};

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 dark:border-white/10 dark:bg-white/5 dark:text-white";

const labelClass =
  "mb-2 block text-sm font-semibold text-slate-700 dark:text-slate-300";

const helpClass = "mt-1 text-xs text-slate-500 dark:text-slate-400";

async function readApiResponse(
  response: Response,
  action: string,
): Promise<ApiResponse> {
  const responseText = await response.text();
  let result: unknown;

  try {
    result = responseText ? JSON.parse(responseText) : {};
  } catch {
    const excerpt = responseText.replace(/\s+/g, " ").trim().slice(0, 220);

    if (response.status === 404) {
      throw new Error(
        `${action} endpoint was not found (HTTP 404). Check the API route.`,
      );
    }

    if (response.status >= 500) {
      throw new Error(
        `${action} failed on the server (HTTP ${response.status}). Check the terminal running Next.js for the detailed error.`,
      );
    }

    throw new Error(
      `${action} returned a non-JSON response (HTTP ${response.status}). ${excerpt || "No response details were provided."}`,
    );
  }

  const apiResult: ApiResponse =
    result !== null && typeof result === "object" && !Array.isArray(result)
      ? (result as ApiResponse)
      : {};

  if (!response.ok) {
    throw new Error(
      apiResult.error ||
        apiResult.message ||
        `${action} failed (HTTP ${response.status}).`,
    );
  }

  return apiResult;
}

const initialForm = (profile: BusinessProfile | null): FormState => ({
  business_name: profile?.business_name ?? "",
  industry: profile?.industry ?? "",
  sub_industry: profile?.sub_industry ?? "",
  city: profile?.city ?? "",
  locality: profile?.locality ?? "",
  pin_code: profile?.pin_code ?? "",
  website: profile?.website ?? "",
  business_description: profile?.business_description ?? "",
  unique_selling_point: profile?.unique_selling_point ?? "",
  business_type: profile?.business_type ?? "",
  business_email: profile?.business_email ?? "",
  business_phone: profile?.business_phone ?? "",
  business_address: profile?.business_address ?? "",
  country: profile?.country ?? "",
  product_service_details: profile?.product_service_details ?? "",
  logo_url: profile?.logo_url ?? "",
  business_video_url: profile?.business_video_url ?? "",
  business_video_horizontal_url: profile?.business_video_horizontal_url ?? "",
  business_video_square_url: profile?.business_video_square_url ?? "",
  gstin: profile?.gstin ?? "",
  gstin_status: profile?.gstin_status ?? "",
  google_business_profile_url: profile?.google_business_profile_url ?? "",
  facebook_url: profile?.facebook_url ?? "",
  instagram_url: profile?.instagram_url ?? "",
  linkedin_url: profile?.linkedin_url ?? "",
  youtube_channel_url: profile?.youtube_channel_url ?? "",
  app_android_url: profile?.app_android_url ?? "",
  app_ios_url: profile?.app_ios_url ?? "",
  target_customer_description: profile?.target_customer_description ?? "",
  target_customer_locations: Array.isArray(profile?.target_customer_locations)
    ? profile.target_customer_locations
        .map((location) => {
          if (typeof location === "string") {
            return { country: "", state: "", city: location };
          }

          if (
            location !== null &&
            typeof location === "object" &&
            !Array.isArray(location)
          ) {
            const item = location as Record<string, unknown>;

            return {
              country: typeof item.country === "string" ? item.country : "",
              state: typeof item.state === "string" ? item.state : "",
              city: typeof item.city === "string" ? item.city : "",
            };
          }

          return null;
        })
        .filter(
          (
            location,
          ): location is { country: string; state: string; city: string } =>
            location !== null,
        )
    : [],
  target_customer_age_ranges: Array.isArray(profile?.target_customer_age_ranges)
    ? profile.target_customer_age_ranges.join(", ")
    : "",
  target_customer_languages: Array.isArray(profile?.target_customer_languages)
    ? profile.target_customer_languages.filter(
        (language): language is string => typeof language === "string",
      )
    : [],
  target_customer_interests: profile?.target_customer_interests ?? "",
  target_customer_demographics: profile?.target_customer_demographics ?? {},
  conversion_tracking_status: profile?.conversion_tracking_status ?? "",
  conversion_tracking_notes: profile?.conversion_tracking_notes ?? "",
  profile_completion_status: Object.fromEntries(
    Object.entries(profile?.profile_completion_status ?? {}).map(
      ([key, value]) => [key, String(value)],
    ),
  ),
});

const INDUSTRY_OPTIONS: Record<string, string[]> = {
  Technology: [
    "App Development",
    "Software Development",
    "IT Services",
    "SaaS",
    "AI and Machine Learning",
    "Cybersecurity",
    "Web Development",
    "Electronics",
  ],
  "Real Estate": [
    "Residential Properties",
    "Commercial Properties",
    "Property Management",
    "Real Estate Agency",
    "Property Development",
    "Rental Services",
  ],
  "Retail and E-commerce": [
    "Clothing and Fashion",
    "Electronics Retail",
    "Home and Furniture",
    "Beauty and Personal Care",
    "Grocery",
    "Online Marketplace",
  ],
  Healthcare: [
    "Hospital",
    "Clinic",
    "Dental Care",
    "Diagnostics",
    "Pharmacy",
    "Wellness",
  ],
  Education: [
    "School",
    "College",
    "Coaching and Training",
    "Online Education",
    "Professional Courses",
  ],
  Finance: [
    "Accounting",
    "Insurance",
    "Financial Services",
    "Investment Services",
    "Loans",
  ],
  "Food and Beverage": [
    "Restaurant",
    "Cafe",
    "Catering",
    "Food Products",
    "Bakery",
  ],
  "Travel and Hospitality": [
    "Hotel",
    "Travel Agency",
    "Tour Operator",
    "Events",
  ],
  "Professional Services": [
    "Consulting",
    "Legal Services",
    "Marketing and Advertising",
    "Design Services",
    "Recruitment",
  ],
  Manufacturing: [
    "Consumer Goods",
    "Industrial Products",
    "Automotive",
    "Textiles",
    "Food Manufacturing",
  ],
  Construction: [
    "Building Contractor",
    "Architecture",
    "Interior Design",
    "Engineering",
    "Building Materials",
  ],
  Other: ["Other"],
};
const COUNTRY_OPTIONS = [
  "India",
  "United States",
  "United Kingdom",
  "Canada",
  "Australia",
  "United Arab Emirates",
  "Singapore",
  "New Zealand",
  "Germany",
  "France",
  "Other",
];
const STATE_OPTIONS: Record<string, string[]> = {
  India: [
    "Andhra Pradesh",
    "Arunachal Pradesh",
    "Assam",
    "Bihar",
    "Chhattisgarh",
    "Delhi",
    "Goa",
    "Gujarat",
    "Haryana",
    "Himachal Pradesh",
    "Jharkhand",
    "Karnataka",
    "Kerala",
    "Madhya Pradesh",
    "Maharashtra",
    "Manipur",
    "Meghalaya",
    "Mizoram",
    "Nagaland",
    "Odisha",
    "Punjab",
    "Rajasthan",
    "Sikkim",
    "Tamil Nadu",
    "Telangana",
    "Tripura",
    "Uttar Pradesh",
    "Uttarakhand",
    "West Bengal",
    "Jammu and Kashmir",
    "Ladakh",
    "Chandigarh",
    "Puducherry",
  ],
  "United States": [
    "Alabama",
    "Alaska",
    "Arizona",
    "California",
    "Colorado",
    "Florida",
    "Georgia",
    "Illinois",
    "Massachusetts",
    "Michigan",
    "New Jersey",
    "New York",
    "North Carolina",
    "Ohio",
    "Pennsylvania",
    "Texas",
    "Virginia",
    "Washington",
  ],
  "United Kingdom": ["England", "Scotland", "Wales", "Northern Ireland"],
  Canada: [
    "Alberta",
    "British Columbia",
    "Manitoba",
    "New Brunswick",
    "Newfoundland and Labrador",
    "Nova Scotia",
    "Ontario",
    "Quebec",
    "Saskatchewan",
  ],
  Australia: [
    "Australian Capital Territory",
    "New South Wales",
    "Northern Territory",
    "Queensland",
    "South Australia",
    "Tasmania",
    "Victoria",
    "Western Australia",
  ],
};
const CITY_OPTIONS: Record<string, string[]> = {
  Rajasthan: [
    "Jaipur",
    "Jodhpur",
    "Udaipur",
    "Kota",
    "Ajmer",
    "Bikaner",
    "Alwar",
    "Bharatpur",
    "Sikar",
  ],
  Delhi: ["New Delhi", "Delhi"],
  "Madhya Pradesh": ["Bhopal", "Indore", "Jabalpur", "Gwalior", "Ujjain"],
  Maharashtra: ["Mumbai", "Pune", "Nagpur", "Nashik", "Thane"],
  Karnataka: ["Bengaluru", "Mysuru", "Mangaluru", "Hubballi"],
  Gujarat: ["Ahmedabad", "Surat", "Vadodara", "Rajkot"],
  "Uttar Pradesh": [
    "Lucknow",
    "Noida",
    "Ghaziabad",
    "Kanpur",
    "Agra",
    "Varanasi",
    "Prayagraj",
  ],
  California: [
    "Los Angeles",
    "San Francisco",
    "San Diego",
    "San Jose",
    "Sacramento",
  ],
  Texas: ["Houston", "Austin", "Dallas", "San Antonio"],
  Ontario: ["Toronto", "Ottawa", "Mississauga", "Hamilton"],
};
const FREE_EMAIL_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "yahoo.co.in",
  "ymail.com",
  "rocketmail.com",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "msn.com",
  "icloud.com",
  "me.com",
  "mac.com",
  "aol.com",
  "proton.me",
  "protonmail.com",
  "zoho.com",
  "rediffmail.com",
  "gmx.com",
  "mail.com",
]);

function normalizeDomain(value: string): string {
  try {
    return new URL(
      value.startsWith("http") ? value : `https://${value}`,
    ).hostname
      .toLowerCase()
      .replace(/^www\./, "");
  } catch {
    return "";
  }
}

function SearchableField({
  id,
  label,
  value,
  options,
  onChange,
  placeholder,
  help,
}: {
  id: string;
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
  placeholder: string;
  help?: string;
}) {
  const listId = `${id}-options`;
  return (
    <div>
      <label className={labelClass} htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        list={listId}
        className={inputClass}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        autoComplete="off"
      />
      <datalist id={listId}>
        {options.map((option) => (
          <option key={option} value={option} />
        ))}
      </datalist>
      {help ? <p className={helpClass}>{help}</p> : null}
    </div>
  );
}

function SearchableDropdownField({
  id,
  label,
  value,
  options,
  onChange,
  placeholder,
  help,
  disabled = false,
}: {
  id: string;
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
  placeholder: string;
  help?: string;
  disabled?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");

  const availableOptions = Array.from(
    new Set([
      ...options,
      ...(value && !options.includes(value) ? [value] : []),
    ]),
  );

  const filteredOptions = availableOptions.filter((option) =>
    option.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <div className="relative">
      <label className={labelClass} htmlFor={id}>
        {label}
      </label>

      <div className="relative">
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-controls={`${id}-dropdown`}
          aria-autocomplete="list"
          className={`${inputClass} pr-10`}
          value={isOpen ? query : value}
          placeholder={placeholder}
          autoComplete="off"
          disabled={disabled}
          onFocus={() => {
            setQuery("");
            setIsOpen(true);
          }}
          onChange={(event) => {
            setQuery(event.target.value);
            setIsOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setIsOpen(false);
              setQuery("");
            }

            if (event.key === "Enter" && isOpen) {
              event.preventDefault();

              if (filteredOptions.length > 0) {
                onChange(filteredOptions[0]);
                setQuery("");
                setIsOpen(false);
              }
            }
          }}
          onBlur={() => {
            window.setTimeout(() => {
              setIsOpen(false);
              setQuery("");
            }, 150);
          }}
        />

        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          aria-label={`Toggle ${label} options`}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            if (isOpen) {
              setIsOpen(false);
              setQuery("");
            } else {
              setQuery("");
              setIsOpen(true);
            }
          }}
          className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-blue-600 disabled:cursor-not-allowed"
        >
          <svg
            className={`h-4 w-4 transition-transform ${
              isOpen ? "rotate-180" : ""
            }`}
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden="true"
          >
            <path
              d="m5 7.5 5 5 5-5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>

      {isOpen && !disabled && (
        <div
          id={`${id}-dropdown`}
          role="listbox"
          className="absolute z-40 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg dark:border-white/10 dark:bg-slate-900"
        >
          {filteredOptions.length > 0 ? (
            filteredOptions.map((option) => (
              <button
                key={option}
                type="button"
                role="option"
                aria-selected={value === option}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  onChange(option);
                  setQuery("");
                  setIsOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm ${
                  value === option
                    ? "bg-blue-50 font-semibold text-blue-700 dark:bg-blue-500/10 dark:text-blue-300"
                    : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10"
                }`}
              >
                <span>{option}</span>
                {value === option && (
                  <span aria-hidden="true" className="text-blue-600">
                    ✓
                  </span>
                )}
              </button>
            ))
          ) : (
            <p className="px-3 py-3 text-sm text-slate-500">
              No matching options found.
            </p>
          )}
        </div>
      )}

      {help ? <p className={helpClass}>{help}</p> : null}
    </div>
  );
}

const LANGUAGE_OPTIONS = [
  "Arabic",
  "Bengali",
  "Chinese (Simplified)",
  "Chinese (Traditional)",
  "Dutch",
  "English",
  "French",
  "German",
  "Greek",
  "Gujarati",
  "Hebrew",
  "Hindi",
  "Indonesian",
  "Italian",
  "Japanese",
  "Kannada",
  "Korean",
  "Malay",
  "Malayalam",
  "Marathi",
  "Norwegian",
  "Persian",
  "Polish",
  "Portuguese",
  "Punjabi",
  "Romanian",
  "Russian",
  "Spanish",
  "Swahili",
  "Swedish",
  "Tamil",
  "Telugu",
  "Thai",
  "Turkish",
  "Ukrainian",
  "Urdu",
  "Vietnamese",
];

function LanguageAutocomplete({
  selected,
  onChange,
}: {
  selected: string[];
  onChange: (languages: string[]) => void;
}) {
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);

  const suggestions = LANGUAGE_OPTIONS.filter(
    (language) =>
      language.toLowerCase().includes(query.trim().toLowerCase()) &&
      !selected.includes(language),
  ).slice(0, 8);

  return (
    <div>
      <label className={labelClass} htmlFor="target_customer_languages_search">
        Languages
      </label>

      <div className="relative">
        <input
          id="target_customer_languages_search"
          className={inputClass}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          onBlur={() => {
            window.setTimeout(() => setIsOpen(false), 150);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setIsOpen(false);
            }

            if (event.key === "Enter" && suggestions.length > 0) {
              event.preventDefault();
              onChange([...selected, suggestions[0]]);
              setQuery("");
              setIsOpen(false);
            }
          }}
          placeholder="Type to search languages..."
          autoComplete="off"
          role="combobox"
          aria-expanded={isOpen && suggestions.length > 0}
          aria-controls="target-language-suggestions"
        />

        {isOpen && suggestions.length > 0 && (
          <div
            id="target-language-suggestions"
            role="listbox"
            className="absolute z-30 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg dark:border-white/10 dark:bg-slate-900"
          >
            {suggestions.map((language) => (
              <button
                key={language}
                type="button"
                role="option"
                aria-selected={false}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  onChange([...selected, language]);
                  setQuery("");
                  setIsOpen(false);
                }}
                className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10"
              >
                <span>{language}</span>
                <span className="text-blue-600">+ Add</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {selected.map((language) => (
          <span
            key={language}
            className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1.5 text-sm text-blue-800 dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-200"
          >
            {language}
            <button
              type="button"
              aria-label={`Remove ${language}`}
              onClick={() =>
                onChange(selected.filter((item) => item !== language))
              }
              className="font-semibold hover:text-red-600"
            >
              ×
            </button>
          </span>
        ))}
      </div>

      <p className={helpClass}>
        Type to search, select multiple languages, or remove a selection using
        ×.
      </p>
    </div>
  );
}

type AudienceSelection = {
  id: string;
  category: "interest" | "purchase_intent" | "detailed_demographic";
  label: string;
};

const AUDIENCE_OPTIONS: AudienceSelection[] = [
  { id: "real_estate", category: "interest", label: "Real Estate" },
  { id: "travel", category: "interest", label: "Travel" },
  { id: "technology", category: "interest", label: "Technology" },
  { id: "beauty", category: "interest", label: "Beauty and Personal Care" },
  { id: "fashion", category: "interest", label: "Fashion" },
  { id: "fitness", category: "interest", label: "Fitness and Health" },
  { id: "food", category: "interest", label: "Food and Dining" },
  { id: "education", category: "interest", label: "Education" },
  { id: "home_garden", category: "interest", label: "Home and Garden" },
  { id: "electronics", category: "interest", label: "Consumer Electronics" },
  { id: "business", category: "interest", label: "Business and Industry" },
  { id: "finance", category: "interest", label: "Personal Finance" },
  { id: "luxury", category: "interest", label: "Luxury Goods" },
  {
    id: "online_shopping",
    category: "purchase_intent",
    label: "Online Shopping",
  },
  {
    id: "property_buyers",
    category: "purchase_intent",
    label: "Property Buyers",
  },
  {
    id: "travel_booking",
    category: "purchase_intent",
    label: "Travel Bookings",
  },
  {
    id: "car_shoppers",
    category: "purchase_intent",
    label: "Vehicle Shopping",
  },
  {
    id: "business_software",
    category: "purchase_intent",
    label: "Business Software",
  },
  {
    id: "home_improvement",
    category: "purchase_intent",
    label: "Home Improvement",
  },
  {
    id: "college_education",
    category: "purchase_intent",
    label: "College Education",
  },
  { id: "parents", category: "detailed_demographic", label: "Parents" },
  { id: "homeowners", category: "detailed_demographic", label: "Homeowners" },
  {
    id: "business_owners",
    category: "detailed_demographic",
    label: "Business Owners",
  },
];

function AudienceAutocomplete({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<
    AudienceSelection["category"] | "all"
  >("all");
  const [isOpen, setIsOpen] = useState(false);

  let selected: AudienceSelection[] = [];

  try {
    const parsed: unknown = JSON.parse(value || "[]");
    if (Array.isArray(parsed)) {
      selected = parsed.filter(
        (item): item is AudienceSelection =>
          item !== null &&
          typeof item === "object" &&
          typeof item.id === "string" &&
          typeof item.label === "string" &&
          ["interest", "purchase_intent", "detailed_demographic"].includes(
            item.category,
          ),
      );
    }
  } catch {
    // Keep legacy free-text values intact until the user makes a selection.
  }

  const legacyText =
    value && selected.length === 0 && !value.trim().startsWith("[")
      ? value
      : "";

  const suggestions = AUDIENCE_OPTIONS.filter(
    (option) =>
      (category === "all" || option.category === category) &&
      option.label.toLowerCase().includes(query.trim().toLowerCase()) &&
      !selected.some((item) => item.id === option.id),
  ).slice(0, 8);

  function saveSelections(next: AudienceSelection[]) {
    onChange(JSON.stringify(next));
  }

  return (
    <div>
      <label className={labelClass} htmlFor="target-audience-search">
        Interests and detailed demographics
      </label>

      {legacyText && (
        <p className={`${helpClass} mb-2`}>
          Previously saved notes: {legacyText}
        </p>
      )}

      <div className="mb-3">
        <label className={labelClass} htmlFor="target-audience-category">
          Audience category
        </label>
        <select
          id="target-audience-category"
          className={inputClass}
          value={category}
          onChange={(event) =>
            setCategory(
              event.target.value as AudienceSelection["category"] | "all",
            )
          }
        >
          <option value="all">All categories</option>
          <option value="interest">Interests</option>
          <option value="purchase_intent">Purchase intent</option>
          <option value="detailed_demographic">Detailed demographics</option>
        </select>
      </div>

      <div className="relative">
        <input
          id="target-audience-search"
          className={inputClass}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          onBlur={() => {
            window.setTimeout(() => setIsOpen(false), 150);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") setIsOpen(false);

            if (event.key === "Enter" && suggestions.length > 0) {
              event.preventDefault();
              saveSelections([...selected, suggestions[0]]);
              setQuery("");
              setIsOpen(false);
            }
          }}
          placeholder="Type to search audience categories..."
          autoComplete="off"
          role="combobox"
          aria-expanded={isOpen && suggestions.length > 0}
          aria-controls="target-audience-suggestions"
        />

        {isOpen && suggestions.length > 0 && (
          <div
            id="target-audience-suggestions"
            role="listbox"
            className="absolute z-30 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg dark:border-white/10 dark:bg-slate-900"
          >
            {suggestions.map((option) => (
              <button
                key={option.id}
                type="button"
                role="option"
                aria-selected={false}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  saveSelections([...selected, option]);
                  setQuery("");
                  setIsOpen(false);
                }}
                className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <span>
                  <span className="block font-medium text-slate-800 dark:text-slate-100">
                    {option.label}
                  </span>
                  <span className="text-xs text-slate-500">
                    {option.category === "interest"
                      ? "Interest"
                      : option.category === "purchase_intent"
                        ? "Purchase intent"
                        : "Detailed demographic"}
                  </span>
                </span>
                <span className="text-blue-600">+ Add</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {selected.map((item) => (
          <span
            key={item.id}
            className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1.5 text-sm text-blue-800 dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-200"
          >
            {item.label}
            <button
              type="button"
              aria-label={`Remove ${item.label}`}
              onClick={() =>
                saveSelections(selected.filter((entry) => entry.id !== item.id))
              }
              className="font-semibold hover:text-red-600"
            >
              ×
            </button>
          </span>
        ))}
      </div>

      <p className={helpClass}>
        Search by name, choose a category, and select multiple audience options.
      </p>
    </div>
  );
}

function splitList(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export default function SettingsContent({
  initialProfile,
}: SettingsContentProps) {
  const [activeTab, setActiveTab] = useState("Business Profile");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [logoUploading, setLogoUploading] = useState(false);

  const [pmaxAssets, setPmaxAssets] = useState<PmaxCreativeAsset[]>(
    () => initialProfile?.pmax_creative_assets ?? [],
  );
  const [pmaxUploading, setPmaxUploading] = useState<
    "landscape" | "square" | "portrait" | "logo" | null
  >(null);
  const [pmaxDeletingPath, setPmaxDeletingPath] = useState<string | null>(null);

  const [videoUploading, setVideoUploading] = useState(false);
  const [videoUploadTarget, setVideoUploadTarget] = useState<
    | "business_video_url"
    | "business_video_horizontal_url"
    | "business_video_square_url"
    | null
  >(null);
  const [videoValidationMessage, setVideoValidationMessage] = useState("");
  const [selectedVideoFileName, setSelectedVideoFileName] = useState("");

  const [noWebsite, setNoWebsite] = useState(
    () => !initialProfile?.website?.trim(),
  );

  const [form, setForm] = useState<FormState>(() =>
    initialForm(initialProfile),
  );

  const [googleAdsStatus, setGoogleAdsStatus] = useState<
    "checking" | "connected" | "not_connected"
  >("checking");

  const [googleAdsAccount, setGoogleAdsAccount] = useState<{
    customer_id: string;
    account_name: string | null;
  } | null>(null);

  const [googleAdsDisconnecting, setGoogleAdsDisconnecting] = useState(false);
  const [googleAdsActionMessage, setGoogleAdsActionMessage] = useState("");

  const [googleAdsDisconnectConfirm, setGoogleAdsDisconnectConfirm] =
    useState(false);

  const [googleAdsDeletionScope, setGoogleAdsDeletionScope] = useState<
    "connection_data" | "campaign_data" | "all_google_ads_data"
  >("connection_data");
  const [googleAdsDeletionNotes, setGoogleAdsDeletionNotes] = useState("");
  const [googleAdsDeletionSubmitting, setGoogleAdsDeletionSubmitting] =
    useState(false);
  const [googleAdsDeletionSubmitted, setGoogleAdsDeletionSubmitted] =
    useState(false);
  const [googleAdsDeletionMessage, setGoogleAdsDeletionMessage] = useState("");

  useEffect(() => {
    const tab = new URLSearchParams(window.location.search).get("tab");

    if (tab === "integrations") {
      setActiveTab("Integrations");
    } else if (tab === "billing") {
      setActiveTab("Billing");
    }
  }, []);

  useEffect(() => {
    async function checkGoogleAdsStatus() {
      try {
        const response = await fetch("/api/ad-manager/google/status");
        const result = await response.json();

        if (!response.ok || !result.success) {
          setGoogleAdsStatus("not_connected");
          return;
        }

        if (result.connected) {
          setGoogleAdsAccount(result.account ?? null);
          setGoogleAdsStatus("connected");
        } else {
          setGoogleAdsStatus("not_connected");
        }
      } catch {
        setGoogleAdsStatus("not_connected");
      }
    }

    checkGoogleAdsStatus();
  }, []);

  async function disconnectGoogleAds() {
    setGoogleAdsDisconnecting(true);
    setGoogleAdsActionMessage("");
    setGoogleAdsDisconnectConfirm(false);

    try {
      const response = await fetch("/api/ad-manager/google/disconnect", {
        method: "POST",
      });

      const result = await readApiResponse(response, "Disconnect Google Ads");

      setGoogleAdsStatus("not_connected");
      setGoogleAdsAccount(null);
      setGoogleAdsActionMessage(
        result.message ?? "Google Ads disconnected successfully.",
      );
    } catch (error) {
      setGoogleAdsActionMessage(
        error instanceof Error
          ? error.message
          : "Unable to disconnect Google Ads.",
      );
    } finally {
      setGoogleAdsDisconnecting(false);
    }
  }

  async function submitGoogleAdsDeletionRequest() {
    setGoogleAdsDeletionSubmitting(true);
    setGoogleAdsDeletionMessage("");

    try {
      const response = await fetch(
        "/api/ad-manager/google/data-deletion-request",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            requestedScope: googleAdsDeletionScope,
            requestNotes: googleAdsDeletionNotes,
          }),
        },
      );

      const result = await readApiResponse(
        response,
        "Google Ads data deletion request",
      );

      if (!result.success) {
        throw new Error(
          result.error || "Unable to submit the deletion request.",
        );
      }

      setGoogleAdsDeletionSubmitted(true);
      setGoogleAdsDeletionNotes("");
      setGoogleAdsDeletionMessage(
        result.message ||
          "Your deletion request has been submitted for verification. No data has been deleted.",
      );
    } catch (error) {
      setGoogleAdsDeletionMessage(
        error instanceof Error
          ? error.message
          : "Unable to submit your deletion request.",
      );
    } finally {
      setGoogleAdsDeletionSubmitting(false);
    }
  }

  function updateField<K extends keyof FormState>(
    field: K,
    value: FormState[K],
  ) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function updateCompletion(field: string, value: string) {
    setForm((current) => ({
      ...current,
      profile_completion_status: {
        ...current.profile_completion_status,
        [field]: value,
      },
    }));
  }

  async function handleBusinessVideoUpload(
    event: React.ChangeEvent<HTMLInputElement>,
    targetField:
      | "business_video_url"
      | "business_video_horizontal_url"
      | "business_video_square_url",
  ) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";

    setVideoValidationMessage("");
    setSelectedVideoFileName("");

    if (!file) return;

    console.log("[PMAX DEBUG] File selected:", {
      name: file.name,
      type: file.type,
      size: file.size,
    });

    setSelectedVideoFileName(file.name);

    const sizeMB = file.size / (1024 * 1024);

    if (file.size > 25 * 1024 * 1024) {
      setVideoValidationMessage(
        `File size: ${sizeMB.toFixed(2)} MB. The maximum allowed size is 25 MB. Choose a smaller video.`,
      );
      return;
    }

    if (file.size === 0) {
      setVideoValidationMessage(
        "This video file is empty. Please choose another file.",
      );
      return;
    }

    const allowedTypes = ["video/mp4", "video/webm", "video/quicktime"];

    if (!allowedTypes.includes(file.type.toLowerCase())) {
      setVideoValidationMessage(
        `Unsupported format: ${file.type || "unknown"}. Please choose MP4, WebM, or MOV.`,
      );
      return;
    }

    setVideoUploading(true);
    setVideoUploadTarget(targetField);
    setMessage(`Uploading ${file.name}...`);

    try {
      const body = new FormData();
      body.append("file", file);

      const response = await fetch(
        "/api/ad-manager/settings/business-profile/video",
        {
          method: "POST",
          body,
        },
      );

      const result = await readApiResponse(response, "Video upload");

      if (!result?.success || !result?.video?.url) {
        throw new Error(result?.error || "The upload was not confirmed.");
      }

      updateField(targetField, result.video.url);

      setVideoValidationMessage("");
      setMessage(
        "Video uploaded and selected. Click Save Changes to save your profile.",
      );
    } catch (error) {
      console.error("Business video upload failed:", error);
      setVideoValidationMessage(
        error instanceof Error
          ? error.message
          : "Unable to upload your video. Please try again.",
      );
      setMessage("");
    } finally {
      setVideoUploading(false);
      setVideoUploadTarget(null);
    }
  }

  function selectBusinessVideo(
    targetField:
      | "business_video_url"
      | "business_video_horizontal_url"
      | "business_video_square_url",
    url: string,
  ) {
    updateField(targetField, url);
    setMessage("Video selected. Click Save Changes to save your profile.");
  }

  async function handleLogoUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) return;

    if (!["image/jpeg", "image/png"].includes(file.type)) {
      setMessage("Please select a JPG or PNG logo.");
      return;
    }

    if (file.size === 0 || file.size > 150 * 1024) {
      setMessage("Your logo must be 150 KB or smaller.");
      return;
    }

    setLogoUploading(true);
    setMessage("");

    try {
      const imageUrl = URL.createObjectURL(file);

      try {
        const dimensions = await new Promise<{
          width: number;
          height: number;
        }>((resolve, reject) => {
          const image = new Image();

          image.onload = () =>
            resolve({
              width: image.naturalWidth,
              height: image.naturalHeight,
            });

          image.onerror = () => reject(new Error("Invalid image file."));
          image.src = imageUrl;
        });

        if (
          dimensions.width < 144 ||
          dimensions.height < 144 ||
          dimensions.width !== dimensions.height
        ) {
          throw new Error(
            "Use a square logo measuring at least 144 × 144 pixels.",
          );
        }
      } finally {
        URL.revokeObjectURL(imageUrl);
      }

      const body = new FormData();
      body.append("file", file);

      const response = await fetch(
        "/api/ad-manager/settings/business-profile/logo",
        {
          method: "POST",
          body,
        },
      );

      const result = await readApiResponse(response, "Logo upload");

      if (!result?.success || !result?.logo_url) {
        throw new Error(
          result?.error ||
            "The upload endpoint did not confirm that the logo was saved.",
        );
      }

      updateField("logo_url", result.logo_url);
      setMessage("Logo uploaded. Click Save Changes to save your profile.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to upload your logo.",
      );
    } finally {
      setLogoUploading(false);
    }
  }

  async function handlePmaxImageUpload(
    event: React.ChangeEvent<HTMLInputElement>,
    kind: "landscape" | "square" | "portrait" | "logo",
  ) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";

    if (!file) return;

    if (
      !["image/jpeg", "image/png", "image/gif"].includes(
        file.type.toLowerCase(),
      )
    ) {
      setMessage("Please select a JPG, PNG or GIF image.");
      return;
    }

    if (file.size === 0 || file.size > 5 * 1024 * 1024) {
      setMessage("Your original image must be smaller than 5 MB.");
      return;
    }

    setPmaxUploading(kind);
    setMessage(`Preparing ${file.name}...`);

    try {
      const imageUrl = URL.createObjectURL(file);

      let croppedFile: File;

      try {
        const image = await new Promise<HTMLImageElement>((resolve, reject) => {
          const img = new Image();

          img.onload = () => resolve(img);
          img.onerror = () =>
            reject(
              new Error(
                "Unable to read this image. Please choose another file.",
              ),
            );

          img.src = imageUrl;
        });

        const sourceWidth = image.naturalWidth;
        const sourceHeight = image.naturalHeight;

        const targetRatio =
          kind === "portrait" ? 0.8 : kind === "landscape" ? 1.91 : 1;

        let cropWidth = sourceWidth;
        let cropHeight = sourceHeight;

        const sourceRatio = sourceWidth / sourceHeight;

        if (sourceRatio > targetRatio) {
          cropWidth = sourceHeight * targetRatio;
        } else {
          cropHeight = sourceWidth / targetRatio;
        }

        const sourceX = (sourceWidth - cropWidth) / 2;
        const sourceY = (sourceHeight - cropHeight) / 2;

        const minimumWidth =
          kind === "landscape"
            ? 600
            : kind === "portrait"
              ? 480
              : kind === "square"
                ? 300
                : 128;

        const minimumHeight =
          kind === "landscape"
            ? 314
            : kind === "portrait"
              ? 600
              : kind === "square"
                ? 300
                : 128;

        // Upscale smaller source images to meet Google Ads minimum dimensions.
        const scale = Math.max(
          1,
          minimumWidth / cropWidth,
          minimumHeight / cropHeight,
        );

        const outputWidth = Math.ceil(cropWidth * scale);
        const outputHeight = Math.ceil(cropHeight * scale);

        const canvas = document.createElement("canvas");
        canvas.width = outputWidth;
        canvas.height = outputHeight;

        const context = canvas.getContext("2d");

        if (!context) {
          throw new Error("Unable to process the selected image.");
        }

        // Use a white background so transparent PNG/GIF areas remain clean.
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, outputWidth, outputHeight);

        context.drawImage(
          image,
          sourceX,
          sourceY,
          cropWidth,
          cropHeight,
          0,
          0,
          outputWidth,
          outputHeight,
        );

        const convertToJpeg = (quality: number) =>
          new Promise<Blob>((resolve, reject) => {
            canvas.toBlob(
              (blob) => {
                if (blob) {
                  resolve(blob);
                } else {
                  reject(new Error("Image conversion failed."));
                }
              },
              "image/jpeg",
              quality,
            );
          });

        let jpegBlob = await convertToJpeg(0.92);

        if (jpegBlob.size > 5 * 1024 * 1024) {
          jpegBlob = await convertToJpeg(0.78);
        }

        if (jpegBlob.size === 0 || jpegBlob.size > 5 * 1024 * 1024) {
          throw new Error(
            "The processed image is still larger than 5 MB. Please choose a smaller image.",
          );
        }

        const baseName = file.name.replace(/\.[^.]+$/, "");

        croppedFile = new File([jpegBlob], `${baseName}-pmax.jpg`, {
          type: "image/jpeg",
          lastModified: Date.now(),
        });

        console.log("[PMAX] Image processed:", {
          original: `${sourceWidth} × ${sourceHeight}`,
          cropped: `${outputWidth} × ${outputHeight}`,
          sizeKB: Math.round(croppedFile.size / 1024),
          kind,
        });
      } finally {
        URL.revokeObjectURL(imageUrl);
      }

      setMessage(`Uploading ${croppedFile.name}...`);

      const body = new FormData();
      body.append("file", croppedFile);
      body.append("kind", kind);

      const response = await fetch(
        "/api/ad-manager/settings/business-profile/pmax-assets",
        {
          method: "POST",
          body,
        },
      );

      const result = await readApiResponse(response, "PMax image upload");

      if (!result?.success || !result?.asset?.path || !result?.asset?.url) {
        throw new Error(
          result?.error ||
            "The upload endpoint did not confirm that the image was saved.",
        );
      }

      const uploadedAsset = result.asset as PmaxCreativeAsset;

      setPmaxAssets((current) => [
        ...current.filter((asset) => asset.path !== uploadedAsset.path),
        uploadedAsset,
      ]);

      setMessage(`${file.name} was cropped and uploaded successfully.`);
    } catch (error) {
      console.error("[PMAX] Image upload failed:", error);

      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to upload the PMax image.",
      );
    } finally {
      setPmaxUploading(null);
    }
  }

  async function handlePmaxImageDelete(path: string) {
    setPmaxDeletingPath(path);
    setMessage("");

    try {
      const response = await fetch(
        "/api/ad-manager/settings/business-profile/pmax-assets",
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ path }),
        },
      );

      const result = await readApiResponse(response, "PMax image deletion");

      if (!result?.success) {
        throw new Error(result?.error || "Image deletion was not confirmed.");
      }

      setPmaxAssets((current) =>
        current.filter((asset) => asset.path !== path),
      );

      setMessage("PMax image deleted successfully.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to delete the PMax image.",
      );
    } finally {
      setPmaxDeletingPath(null);
    }
  }

  async function saveProfile() {
    const websiteDomain = normalizeDomain(form.website.trim());
    const email = form.business_email.trim().toLowerCase();
    const emailDomain = email.includes("@") ? email.split("@").pop() || "" : "";

    if (!noWebsite && !websiteDomain) {
      setMessage(
        "Enter a valid business website or select the no-website checkbox.",
      );
      return;
    }
    if (
      !noWebsite &&
      email &&
      (!emailDomain ||
        FREE_EMAIL_DOMAINS.has(emailDomain) ||
        emailDomain !== websiteDomain)
    ) {
      setMessage(
        "Use a business email on your website's domain. Free email providers such as Gmail and Yahoo are not accepted.",
      );
      return;
    }
    if (noWebsite && email) {
      setMessage(
        "Business email is disabled when your business has no website. Clear the email or add a website.",
      );
      return;
    }
    if (form.gstin_status === "has_gstin" && !form.gstin.trim()) {
      setMessage("Enter your GSTIN or choose another GSTIN status.");
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      const payload = {
        ...form,
        website: noWebsite ? "" : form.website.trim(),
        business_email: noWebsite ? "" : form.business_email.trim(),
        target_customer_locations: form.target_customer_locations.filter(
          (location) =>
            location.country.trim() ||
            location.state.trim() ||
            location.city.trim(),
        ),
        target_customer_age_ranges: splitList(form.target_customer_age_ranges),
        target_customer_languages: form.target_customer_languages,
        target_customer_demographics: form.target_customer_demographics,
      };

      const response = await fetch(
        "/api/ad-manager/settings/business-profile",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );

      const result = await readApiResponse(
        response,
        "Saving your business profile",
      );

      if (!result?.success) {
        throw new Error(
          result?.error ||
            "The server did not confirm that your business profile was saved.",
        );
      }

      setMessage("Changes saved successfully.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to save business profile.",
      );
    } finally {
      setSaving(false);
    }
  }

  const tabs = ["Business Profile", "Integrations", "Billing"];

  function textField(
    field: Exclude<keyof FormState, "profile_completion_status">,
    label: string,
    placeholder = "",
    help?: string,
  ) {
    const value = form[field];

    if (typeof value !== "string") return null;

    return (
      <div key={field}>
        <label className={labelClass} htmlFor={field}>
          {label}
        </label>
        <input
          id={field}
          className={inputClass}
          value={value}
          onChange={(event) => updateField(field, event.target.value)}
          placeholder={placeholder}
        />
        {help ? <p className={helpClass}>{help}</p> : null}
      </div>
    );
  }

  function textArea(
    field:
      | "business_description"
      | "unique_selling_point"
      | "product_service_details"
      | "target_customer_description"
      | "target_customer_interests"
      | "conversion_tracking_notes",
    label: string,
    placeholder: string,
    rows = 4,
  ) {
    return (
      <div key={field}>
        <label className={labelClass} htmlFor={field}>
          {label}
        </label>
        <textarea
          id={field}
          rows={rows}
          className={`${inputClass} resize-y`}
          value={form[field]}
          onChange={(event) => updateField(field, event.target.value)}
          placeholder={placeholder}
        />
      </div>
    );
  }

  function selectField(
    field: "business_type" | "gstin_status" | "conversion_tracking_status",
    label: string,
    options: { value: string; label: string }[],
  ) {
    return (
      <div key={field}>
        <label className={labelClass} htmlFor={field}>
          {label}
        </label>
        <select
          id={field}
          className={inputClass}
          value={form[field]}
          onChange={(event) => updateField(field, event.target.value)}
        >
          <option value="">Select an option</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
    );
  }

  const cardClass =
    "rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#0d1119] sm:p-8";

  return (
    <section>
      <div className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
          Settings
        </h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Manage your business profile and account.
        </p>
      </div>

      <div className="mb-6 flex flex-wrap gap-2 border-b border-slate-200 dark:border-white/10">
        {tabs.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`border-b-2 px-4 py-3 text-sm font-semibold transition ${
              activeTab === tab
                ? "border-blue-600 text-blue-600 dark:text-blue-400"
                : "border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {activeTab === "Business Profile" && (
        <div className="space-y-6">
          <section
            id="business-information"
            className={`${cardClass} scroll-mt-24`}
          >
            <h2 className="mb-2 text-xl font-bold">Business information</h2>
            <p className={helpClass}>
              Complete the fields that apply to your business. Fields not yet
              answered remain distinguishable from explicit choices.
            </p>

            <div className="mt-6 grid gap-5 md:grid-cols-2">
              {textField(
                "business_name",
                "Business name",
                "Your business name",
              )}
              {selectField("business_type", "Business type", [
                { value: "individual", label: "Individual / Sole proprietor" },
                { value: "sole_proprietorship", label: "Sole proprietorship" },
                { value: "partnership", label: "Partnership" },
                { value: "llp", label: "LLP" },
                { value: "private_limited", label: "Private limited company" },
                { value: "public_limited", label: "Public limited company" },
                { value: "other", label: "Other" },
              ])}

              <SearchableDropdownField
                id="industry"
                label="Industry"
                value={form.industry}
                options={Object.keys(INDUSTRY_OPTIONS)}
                placeholder="Search or select an industry"
                onChange={(value) => {
                  updateField("industry", value);

                  const options = INDUSTRY_OPTIONS[value] ?? [];

                  if (!options.includes(form.sub_industry)) {
                    updateField("sub_industry", "");
                  }
                }}
              />

              <SearchableDropdownField
                id="sub_industry"
                label="Sub-industry"
                value={form.sub_industry}
                options={INDUSTRY_OPTIONS[form.industry] ?? []}
                placeholder={
                  form.industry
                    ? "Search or select a sub-industry"
                    : "Select an industry first"
                }
                disabled={!form.industry}
                onChange={(value) => updateField("sub_industry", value)}
                help="Options depend on the selected industry; type to search."
              />

              <SearchableField
                id="sub_industry"
                label="Sub-industry"
                value={form.sub_industry}
                options={
                  INDUSTRY_OPTIONS[form.industry] ??
                  (form.sub_industry ? [form.sub_industry] : [])
                }
                placeholder={
                  form.industry
                    ? "Search or select a sub-industry"
                    : "Select an industry first"
                }
                onChange={(value) => updateField("sub_industry", value)}
                help="Options depend on the selected industry; you can type to search."
              />
              {textField(
                "business_phone",
                "Business phone",
                "Business contact number",
              )}
              {textField(
                "business_address",
                "Street address",
                "Building, street and area",
              )}
              {textField("locality", "Area / locality", "e.g. Vaishali Nagar")}
              <SearchableField
                id="country"
                label="Country"
                value={form.country}
                options={COUNTRY_OPTIONS}
                placeholder="Search or select a country"
                onChange={(value) => {
                  updateField("country", value);
                  updateField("city", "");
                }}
              />
              <SearchableField
                id="state"
                label="State / province"
                value={form.profile_completion_status.state_name ?? ""}
                options={STATE_OPTIONS[form.country] ?? []}
                placeholder="Search or select a state"
                onChange={(value) => updateCompletion("state_name", value)}
              />
              <SearchableField
                id="city"
                label="City"
                value={form.city}
                options={
                  CITY_OPTIONS[
                    form.profile_completion_status.state_name ?? ""
                  ] ?? (form.city ? [form.city] : [])
                }
                placeholder="Search or select a city"
                onChange={(value) => updateField("city", value)}
              />
              {textField("pin_code", "PIN / postal code", "Postal code")}
              <div>
                <label className={labelClass} htmlFor="website">
                  Website
                </label>
                <input
                  id="website"
                  type="url"
                  className={inputClass}
                  value={form.website}
                  disabled={noWebsite}
                  onChange={(event) =>
                    updateField("website", event.target.value)
                  }
                  placeholder="https://example.com"
                />
                <label className="mt-3 flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={noWebsite}
                    onChange={(event) => {
                      const checked = event.target.checked;
                      setNoWebsite(checked);
                      if (checked) {
                        updateField("website", "");
                        updateField("business_email", "");
                      }
                    }}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  My business doesn&apos;t have a website
                </label>
                <p className={helpClass}>
                  Enter your business website, or select the checkbox if you do
                  not have one.
                </p>
              </div>
              <div>
                <label className={labelClass} htmlFor="business_email">
                  Business email
                </label>
                <input
                  id="business_email"
                  type="email"
                  className={inputClass}
                  value={form.business_email}
                  disabled={noWebsite}
                  onChange={(event) =>
                    updateField("business_email", event.target.value)
                  }
                  placeholder={
                    noWebsite
                      ? "Unavailable without a website"
                      : "you@yourbusiness.com"
                  }
                  autoComplete="email"
                />
                <p className={helpClass}>
                  {noWebsite
                    ? "Disabled because your business has no website."
                    : "Use an email on the same domain as your website. Free email providers are not accepted."}
                </p>
              </div>

              <div>
                <label className={labelClass} htmlFor="business-logo-upload">
                  Business logo
                </label>

                <div className="flex items-center gap-4">
                  <div className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-white/10 dark:bg-white/5">
                    {form.logo_url ? (
                      <NextImage
                        src={form.logo_url}
                        alt="Business logo preview"
                        fill
                        unoptimized
                        sizes="96px"
                        className="object-contain p-2"
                      />
                    ) : (
                      <span className="text-xs text-slate-500">No logo</span>
                    )}
                  </div>

                  <div className="min-w-0">
                    <label
                      htmlFor="business-logo-upload"
                      className={`inline-flex cursor-pointer items-center rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold dark:border-white/10 ${
                        logoUploading
                          ? "cursor-wait opacity-50"
                          : "hover:bg-slate-50 dark:hover:bg-white/5"
                      }`}
                    >
                      {logoUploading ? "Uploading..." : "Upload logo"}
                    </label>

                    <input
                      id="business-logo-upload"
                      type="file"
                      accept="image/jpeg,image/png"
                      disabled={logoUploading}
                      onChange={handleLogoUpload}
                      className="sr-only"
                    />

                    <p className={helpClass}>
                      JPG or PNG · Square · Minimum 144 × 144 px · Maximum 150
                      KB
                    </p>

                    {form.logo_url && (
                      <button
                        type="button"
                        disabled={logoUploading}
                        onClick={() => updateField("logo_url", "")}
                        className="mt-2 text-xs font-semibold text-red-600 hover:text-red-700 disabled:opacity-50 dark:text-red-400"
                      >
                        Remove logo
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-8 border-t border-slate-200 pt-6 dark:border-white/10">
              <h3 className="text-lg font-bold">
                Performance Max creative images
              </h3>
              <p className={helpClass}>
                Upload images for Google Performance Max campaigns. Images are
                saved automatically and remain available when you return.
                <br />
                <strong>Recommended minimum uploads:</strong> 6 Landscape
                (16:9), 4 Square (1:1), and 2 Vertical (9:16) images.
                <br />
                Maximum original file size: 5 MB. Accepted formats: JPG, PNG and
                GIF. Images are automatically center-cropped and converted to
                JPEG for Google Ads requirements.
              </p>

              <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-2">
                {(
                  [
                    {
                      kind: "landscape",
                      title: "Landscape images",
                      dimensions: "Minimum 600 × 314 px",
                    },
                    {
                      kind: "square",
                      title: "Square marketing images",
                      dimensions: "Minimum 300 × 300 px",
                    },
                    {
                      kind: "portrait",
                      title: "Portrait marketing images",
                      dimensions:
                        "Recommended 960 × 1200 px; minimum 480 × 600 px",
                    },
                    {
                      kind: "logo",
                      title: "Performance Max logos",
                      dimensions: "Minimum 128 × 128 px",
                    },
                  ] as const
                ).map((group) => {
                  const assets = pmaxAssets.filter(
                    (asset) => asset.kind === group.kind,
                  );

                  return (
                        <div
                          key={group.kind}
                          className={`rounded-xl border border-slate-200 p-4 dark:border-white/10 ${
                            group.kind === "landscape" || group.kind === "square"
                              ? "xl:col-span-2"
                              : ""
                          }`}
                        >
                      <div className="mb-4">
                        <h4 className="text-sm font-semibold">{group.title}</h4>
                        <p className={helpClass}>{group.dimensions}</p>

                        <label
                          htmlFor={`pmax-upload-${group.kind}`}
                          className={`mt-3 inline-flex cursor-pointer items-center rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold dark:border-white/10 ${
                            pmaxUploading === group.kind
                              ? "cursor-wait opacity-50"
                              : "hover:bg-slate-50 dark:hover:bg-white/5"
                          }`}
                        >
                          {pmaxUploading === group.kind
                            ? "Uploading..."
                            : "Upload image"}
                        </label>

                        <input
                          id={`pmax-upload-${group.kind}`}
                          type="file"
                          accept=".jpg,.jpeg,.png,.gif,image/jpeg,image/png,image/gif"
                          disabled={pmaxUploading !== null}
                          onChange={(event) =>
                            handlePmaxImageUpload(event, group.kind)
                          }
                          className="sr-only"
                        />
                      </div>

                      {assets.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          No images uploaded yet.
                        </p>
                      ) : (
                        <div
                          className={`grid gap-3 ${
                            group.kind === "portrait" || group.kind === "logo"
                              ? "grid-cols-2 sm:grid-cols-3 xl:grid-cols-5"
                              : "grid-cols-2 sm:grid-cols-3 xl:grid-cols-4"
                          }`}
                        >
                          {assets.map((asset) => (
                            <div
                              key={asset.path}
                              className="min-w-0 rounded-lg bg-slate-50 p-2 dark:bg-white/5"
                            >
                              <div
                                className={`relative flex items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-white dark:border-white/10 ${
                                  group.kind === "logo"
                                    ? "aspect-square w-full max-w-40"
                                    : "h-40 w-full"
                                }`}
                              >
                                <NextImage
                                  src={asset.url}
                                  alt={asset.fileName}
                                  fill
                                  unoptimized
                                  sizes="(max-width: 640px) 50vw, 25vw"
                                  className="object-contain"
                                />
                              </div>
                              <div className="mt-2 min-w-0">
                                <p className="truncate text-xs font-medium">
                                  {asset.fileName}
                                </p>
                                <p className="text-xs text-slate-500">
                                  {asset.width} × {asset.height}
                                </p>
                                <p className="text-xs text-slate-500">
                                  {(asset.fileSizeBytes / 1024).toFixed(0)} KB
                                </p>
                                <button
                                  type="button"
                                  disabled={
                                    pmaxDeletingPath === asset.path ||
                                    pmaxUploading !== null
                                  }
                                  onClick={() =>
                                    handlePmaxImageDelete(asset.path)
                                  }
                                  className="mt-2 text-xs font-semibold text-red-600 hover:text-red-700 disabled:opacity-50 dark:text-red-400"
                                >
                                  {pmaxDeletingPath === asset.path
                                    ? "Deleting..."
                                    : "Delete"}
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      <p className="mt-4 text-xs text-slate-500">
                        {assets.length} image
                        {assets.length === 1 ? "" : "s"} saved
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          <section className={cardClass}>
            <h2 className="text-xl font-bold">Products and services</h2>
            <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-2">
              {textArea(
                "product_service_details",
                "Products / services offered",
                "Describe what you sell, service categories, pricing, and key offerings.",
              )}
              {textArea(
                "business_description",
                "Business description",
                "Describe your business, customers, and service area.",
              )}
              {textArea(
                "unique_selling_point",
                "Unique selling point (USP)",
                "What makes your business different?",
              )}
            </div>
          </section>

          <section
            id="tax-local-business-presence"
            className={`${cardClass} scroll-mt-24`}
          >
            <h2 className="text-xl font-bold">
              Tax and local business presence
            </h2>
            <div className="mt-5 grid gap-5 md:grid-cols-2">
              {selectField("gstin_status", "GSTIN status", [
                { value: "has_gstin", label: "Yes, I have a GSTIN" },
                { value: "no_gstin", label: "I don't have a GSTIN" },
                {
                  value: "not_applicable",
                  label: "Not applicable to my business",
                },
                { value: "pending", label: "GSTIN application is pending" },
              ])}
              {form.gstin_status === "has_gstin" &&
                textField("gstin", "GSTIN", "Enter your GSTIN")}

              <div>
                <label
                  className={labelClass}
                  htmlFor="google_business_profile_url"
                >
                  Google Business Profile URL
                </label>

                <input
                  id="google_business_profile_url"
                  type="url"
                  className={inputClass}
                  value={form.google_business_profile_url}
                  disabled={
                    form.profile_completion_status.google_business_profile ===
                    "not_applicable"
                  }
                  onChange={(event) =>
                    updateField(
                      "google_business_profile_url",
                      event.target.value,
                    )
                  }
                  placeholder="https://maps.google.com/..."
                />

                <label className="mt-3 flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={
                      form.profile_completion_status.google_business_profile ===
                      "not_applicable"
                    }
                    onChange={(event) => {
                      const checked = event.target.checked;

                      updateCompletion(
                        "google_business_profile",
                        checked ? "not_applicable" : "",
                      );

                      if (checked) {
                        updateField("google_business_profile_url", "");
                      }
                    }}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  I don&apos;t have a Google Business Profile
                </label>
                <p className={helpClass}>
                  If you don&apos;t have a profile, select the checkbox. You can
                  add your profile URL later.
                </p>
              </div>
            </div>
          </section>

          <section
            id="online-presence-assets"
            className={`${cardClass} scroll-mt-24`}
          >
            <h2 className="text-xl font-bold">Online presence and assets</h2>
            <div className="mt-5 grid gap-5 md:grid-cols-2">
              {textField(
                "facebook_url",
                "Facebook page URL",
                "https://facebook.com/...",
              )}
              {textField(
                "instagram_url",
                "Instagram profile URL",
                "https://instagram.com/...",
              )}
              {textField(
                "linkedin_url",
                "LinkedIn URL",
                "https://linkedin.com/...",
              )}
              {textField(
                "youtube_channel_url",
                "YouTube channel URL",
                "https://youtube.com/...",
              )}

              <div>
                {textField(
                  "app_android_url",
                  "Android app URL",
                  "Google Play Store URL",
                )}
                <label className="mt-2 flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={
                      form.profile_completion_status.android_app_status ===
                      "not_applicable"
                    }
                    onChange={(event) =>
                      updateCompletion(
                        "android_app_status",
                        event.target.checked ? "not_applicable" : "",
                      )
                    }
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  No Android app
                </label>
              </div>

              <div>
                {textField("app_ios_url", "iOS app URL", "Apple App Store URL")}
                <label className="mt-2 flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={
                      form.profile_completion_status.ios_app_status ===
                      "not_applicable"
                    }
                    onChange={(event) =>
                      updateCompletion(
                        "ios_app_status",
                        event.target.checked ? "not_applicable" : "",
                      )
                    }
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  No iOS app
                </label>
              </div>
            </div>
          </section>

          <div
            id="pmax-videos"
            className="mt-6 scroll-mt-24 border-t border-slate-200 pt-6 dark:border-white/10"
          >
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Performance Max videos
            </h3>
            <p className={helpClass}>
              Manage your business video formats independently. Upload a video
              or select an existing video from your shared library. Click Save
              Changes after making your selections.
            </p>

            <div className="mt-5 grid gap-5 lg:grid-cols-3">
              {(
                [
                  {
                    field: "business_video_url",
                    title: "Vertical Business Video (9:16)",
                    description:
                      "Portrait video for vertical placements, Reels, and Shorts",
                    ratio: "aspect-[9/16]",
                    uploadId: "business-video-upload",
                  },
                  {
                    field: "business_video_horizontal_url",
                    title: "Horizontal Video",
                    description: "Recommended format: 16:9",
                    ratio: "aspect-video",
                    uploadId: "business-video-horizontal-upload",
                  },
                  {
                    field: "business_video_square_url",
                    title: "Square Video",
                    description: "Recommended format: 1:1",
                    ratio: "aspect-square",
                    uploadId: "business-video-square-upload",
                  },
                ] as const
              ).map((slot) => {
                const selectedUrl = form[slot.field];
                const isUploadingThisSlot = videoUploadTarget === slot.field;

                return (
                  <div
                    key={slot.field}
                    className="rounded-2xl border border-slate-200 p-4 dark:border-white/10"
                  >
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      {slot.title}
                    </h4>
                    <p className={`mt-1 ${helpClass}`}>{slot.description}</p>

                    <div className="mt-4">
                      <label
                        htmlFor={slot.uploadId}
                        className={`inline-flex cursor-pointer items-center rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 ${
                          videoUploading ? "cursor-not-allowed opacity-50" : ""
                        }`}
                      >
                        {isUploadingThisSlot
                          ? "Uploading video..."
                          : "Upload video"}
                      </label>

                      <input
                        id={slot.uploadId}
                        type="file"
                        accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
                        className="sr-only"
                        disabled={videoUploading}
                        onChange={(event) =>
                          handleBusinessVideoUpload(event, slot.field)
                        }
                      />
                    </div>

                    {selectedUrl ? (
                      <div className="mt-4 rounded-xl border border-blue-500/40 p-3">
                        <p className="mb-2 text-xs font-semibold text-blue-600 dark:text-blue-400">
                          Selected video
                        </p>

                        <video
                          key={selectedUrl}
                          src={selectedUrl}
                          controls
                          preload="metadata"
                          className={`mx-auto mt-2 ${slot.ratio} w-full rounded-lg bg-black object-contain ${
                            slot.field === "business_video_url"
                              ? "max-w-[180px]"
                              : slot.field === "business_video_horizontal_url"
                                ? "max-w-[360px]"
                                : "max-w-[240px]"
                          }`}
                        />

                        <button
                          type="button"
                          onClick={() => selectBusinessVideo(slot.field, "")}
                          className="mt-3 text-sm font-semibold text-red-600 hover:text-red-700 dark:text-red-400"
                        >
                          Remove selection
                        </button>
                      </div>
                    ) : (
                      <div
                        className={`mx-auto mt-4 flex w-full ${slot.ratio} items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 text-center dark:border-white/15 dark:bg-white/[0.03] ${
                          slot.field === "business_video_url"
                            ? "max-w-[180px]"
                            : slot.field === "business_video_horizontal_url"
                              ? "max-w-[360px]"
                              : "max-w-[240px]"
                        }`}
                      >
                        <p className="px-3 text-sm text-slate-500 dark:text-slate-400">
                          No video selected
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {selectedVideoFileName && (
              <p className={`mt-3 ${helpClass}`}>
                Selected file: {selectedVideoFileName}
              </p>
            )}

            {videoValidationMessage && (
              <div
                role="alert"
                className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
              >
                <p className="font-semibold">Unable to upload this video</p>
                <p className="mt-1">{videoValidationMessage}</p>
              </div>
            )}
          </div>

          <section
            id="target-customers"
            className={`${cardClass} scroll-mt-24`}
          >
            <h2 className="text-xl font-bold">Target customers</h2>
            <p className={helpClass}>
              Choose the audience you want to reach. Available targeting options
              may vary by campaign type and Google Ads eligibility.
            </p>

            {textArea(
              "target_customer_description",
              "Describe your target customers",
              "Describe the people or businesses you want to reach, their needs, and what they are looking for.",
              3,
            )}

            <div className="mt-5 space-y-6">
              <div>
                <label className={labelClass}>Gender</label>
                <div className="flex flex-wrap gap-4">
                  {["Male", "Female", "Unknown"].map((gender) => {
                    const selectedGenders = Array.isArray(
                      form.target_customer_demographics.gender,
                    )
                      ? (form.target_customer_demographics.gender as string[])
                      : [];

                    return (
                      <label
                        key={gender}
                        className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300"
                      >
                        <input
                          type="checkbox"
                          checked={selectedGenders.includes(gender)}
                          onChange={(event) => {
                            const next = event.target.checked
                              ? [...selectedGenders, gender]
                              : selectedGenders.filter(
                                  (value) => value !== gender,
                                );

                            updateField("target_customer_demographics", {
                              ...form.target_customer_demographics,
                              gender: next,
                            });
                          }}
                        />
                        {gender}
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <label className={labelClass} htmlFor="target-age-min">
                    Minimum age
                  </label>
                  <select
                    id="target-age-min"
                    className={inputClass}
                    value={String(
                      form.target_customer_demographics.min_age ?? "",
                    )}
                    onChange={(event) => {
                      const nextMinAge = event.target.value
                        ? Number(event.target.value)
                        : null;

                      const currentMaxAge =
                        form.target_customer_demographics.max_age;

                      const shouldResetMaxAge =
                        currentMaxAge !== null &&
                        currentMaxAge !== undefined &&
                        currentMaxAge !== "" &&
                        Number(currentMaxAge) !== 65 &&
                        nextMinAge !== null &&
                        Number(currentMaxAge) <= nextMinAge;

                      updateField("target_customer_demographics", {
                        ...form.target_customer_demographics,
                        min_age: nextMinAge,
                        ...(shouldResetMaxAge ? { max_age: null } : {}),
                      });
                    }}
                  >
                    {[18, 25, 35, 45, 55].map((age) => (
                      <option key={age} value={age}>
                        {age}
                      </option>
                    ))}
                    <option value="65">65+</option>
                  </select>
                </div>

                <div>
                  <label className={labelClass} htmlFor="target-age-max">
                    Maximum age
                  </label>
                  <select
                    id="target-age-max"
                    className={inputClass}
                    value={String(
                      form.target_customer_demographics.max_age ?? "",
                    )}
                    onChange={(event) =>
                      updateField("target_customer_demographics", {
                        ...form.target_customer_demographics,
                        max_age: event.target.value
                          ? Number(event.target.value)
                          : null,
                      })
                    }
                  >
                    <option value="">Select maximum age</option>

                    {[24, 34, 44, 54, 64]
                      .filter(
                        (age) =>
                          age >
                          Number(
                            form.target_customer_demographics.min_age ?? 18,
                          ),
                      )
                      .map((age) => (
                        <option key={age} value={age}>
                          {age}
                        </option>
                      ))}

                    <option value="65">65+</option>
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={
                    form.target_customer_demographics.unknown_age === true
                  }
                  onChange={(event) =>
                    updateField("target_customer_demographics", {
                      ...form.target_customer_demographics,
                      unknown_age: event.target.checked,
                    })
                  }
                />
                Include unknown age
              </label>

              <div>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                      Target locations
                    </h3>
                    <p className={helpClass}>
                      Add each country, state or province, and city you want to
                      target.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      updateField("target_customer_locations", [
                        ...form.target_customer_locations,
                        { country: "", state: "", city: "" },
                      ])
                    }
                    className="rounded-lg border border-blue-500 px-3 py-2 text-sm font-semibold text-blue-600 hover:bg-blue-50 dark:hover:bg-white/5"
                  >
                    + Add Location
                  </button>
                </div>

                <div className="space-y-4">
                  {form.target_customer_locations.map((location, index) => (
                    <div
                      key={index}
                      className="rounded-xl border border-slate-200 p-4 dark:border-white/10"
                    >
                      <div className="mb-3 flex items-center justify-between gap-3">
                        <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                          Location {index + 1}
                        </span>

                        <button
                          type="button"
                          onClick={() =>
                            updateField(
                              "target_customer_locations",
                              form.target_customer_locations.filter(
                                (_, locationIndex) => locationIndex !== index,
                              ),
                            )
                          }
                          className="text-sm font-medium text-red-600 hover:text-red-700"
                        >
                          Remove
                        </button>
                      </div>

                      <div className="grid gap-4 md:grid-cols-3">
                        <SearchableField
                          id={`target-country-${index}`}
                          label="Country"
                          value={location.country}
                          options={COUNTRY_OPTIONS}
                          placeholder="Search country"
                          onChange={(value) =>
                            updateField(
                              "target_customer_locations",
                              form.target_customer_locations.map(
                                (item, itemIndex) =>
                                  itemIndex === index
                                    ? { country: value, state: "", city: "" }
                                    : item,
                              ),
                            )
                          }
                        />

                        <SearchableField
                          id={`target-state-${index}`}
                          label="State / Province"
                          value={location.state}
                          options={STATE_OPTIONS[location.country] ?? []}
                          placeholder="Search state or province"
                          onChange={(value) =>
                            updateField(
                              "target_customer_locations",
                              form.target_customer_locations.map(
                                (item, itemIndex) =>
                                  itemIndex === index
                                    ? { ...item, state: value, city: "" }
                                    : item,
                              ),
                            )
                          }
                        />

                        <SearchableField
                          id={`target-city-${index}`}
                          label="City"
                          value={location.city}
                          options={CITY_OPTIONS[location.state] ?? []}
                          placeholder="Search city"
                          onChange={(value) =>
                            updateField(
                              "target_customer_locations",
                              form.target_customer_locations.map(
                                (item, itemIndex) =>
                                  itemIndex === index
                                    ? { ...item, city: value }
                                    : item,
                              ),
                            )
                          }
                        />
                      </div>
                    </div>
                  ))}

                  {form.target_customer_locations.length === 0 && (
                    <p className="rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
                      No target locations added yet.
                    </p>
                  )}
                </div>
              </div>

              <LanguageAutocomplete
                selected={form.target_customer_languages}
                onChange={(languages) =>
                  updateField("target_customer_languages", languages)
                }
              />

              <AudienceAutocomplete
                value={form.target_customer_interests}
                onChange={(value) =>
                  updateField("target_customer_interests", value)
                }
              />
            </div>
          </section>

          <DashboardProfileCompletion
            profile={{
              ...form,
              target_customer_age_ranges: form.target_customer_age_ranges
                .split(",")
                .map((value) => value.trim())
                .filter(Boolean),
              profile_completion_status: form.profile_completion_status,
            }}
            showAction={false}
          />

          <section className={cardClass}>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-bold">Save business profile</h2>
                <p className={helpClass}>
                  Save your answers before using them to configure a campaign.
                </p>
                {message ? (
                  <p
                    className={`mt-3 text-sm font-medium ${
                      message.includes("successfully")
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-red-600 dark:text-red-400"
                    }`}
                    role="status"
                  >
                    {message}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={saveProfile}
                disabled={saving}
                className="rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </section>
        </div>
      )}

      {activeTab === "Integrations" && (
        <div className="space-y-6">
          <section className={cardClass}>
            <div className="mb-6">
              <h2 className="text-xl font-bold">Advertising platforms</h2>
              <p className={helpClass}>
                Connect the platforms where AdCampin will manage your
                advertising.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 p-5 dark:border-white/10">
              <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-lg font-black text-white">
                    G
                  </div>

                  <div>
                    <p className="font-bold">Google Ads</p>
                    <p className={helpClass}>
                      Search, Display, Performance Max and Demand Gen
                    </p>
                  </div>
                </div>

                {googleAdsStatus === "checking" && (
                  <span className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-500 dark:border-white/10">
                    Checking connection...
                  </span>
                )}

                {googleAdsStatus === "not_connected" && (
                  <a
                    href="/api/ad-manager/google/connect"
                    className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-700"
                  >
                    Connect Google Ads
                  </a>
                )}

                {googleAdsStatus === "connected" && (
                  <div className="text-right">
                    <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-3 text-sm font-bold text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400">
                      <span>✓</span>
                      Google Ads account connected
                    </div>

                    {googleAdsAccount?.customer_id && (
                      <p className={helpClass}>
                        Account: {googleAdsAccount.customer_id}
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap justify-end gap-2">
                      <a
                        href="/api/ad-manager/google/connect"
                        className="inline-flex items-center justify-center rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-bold transition hover:bg-slate-50 dark:border-white/20 dark:hover:bg-white/5"
                      >
                        Reconnect Google Ads
                      </a>

                      <button
                        type="button"
                        onClick={() => {
                          setGoogleAdsActionMessage("");
                          setGoogleAdsDisconnectConfirm(true);
                        }}
                        disabled={
                          googleAdsDisconnecting || googleAdsDisconnectConfirm
                        }
                        className="inline-flex items-center justify-center rounded-xl border border-red-300 px-5 py-2.5 text-sm font-bold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-red-500/30 dark:text-red-400 dark:hover:bg-red-500/10"
                      >
                        Disconnect Google Ads
                      </button>
                    </div>

                    {googleAdsDisconnectConfirm && (
                      <div
                        role="alertdialog"
                        aria-labelledby="google-ads-disconnect-title"
                        aria-describedby="google-ads-disconnect-description"
                        className="ml-auto mt-4 max-w-md rounded-2xl border border-red-200 bg-red-50 p-4 text-left shadow-sm dark:border-red-500/30 dark:bg-red-500/5"
                      >
                        <div className="flex items-start gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-100 text-lg font-bold text-red-600 dark:bg-red-500/15 dark:text-red-400">
                            !
                          </div>

                          <div className="min-w-0">
                            <h3
                              id="google-ads-disconnect-title"
                              className="font-bold text-red-800 dark:text-red-300"
                            >
                              Disconnect Google Ads?
                            </h3>

                            <p
                              id="google-ads-disconnect-description"
                              className="mt-2 text-sm leading-6 text-red-700 dark:text-red-300/90"
                            >
                              AdCampin will stop Google Ads synchronization and
                              campaign operations. Your previously imported
                              campaign and performance history will be retained.
                              You can reconnect later.
                            </p>
                          </div>
                        </div>

                        <div className="mt-4 flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setGoogleAdsDisconnectConfirm(false)}
                            disabled={googleAdsDisconnecting}
                            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-60 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                          >
                            Cancel
                          </button>

                          <button
                            type="button"
                            onClick={disconnectGoogleAds}
                            disabled={googleAdsDisconnecting}
                            className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {googleAdsDisconnecting
                              ? "Disconnecting..."
                              : "Confirm Disconnect"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="mt-6 rounded-xl border border-blue-200 bg-blue-50/70 p-4 dark:border-blue-500/20 dark:bg-blue-500/5">
                <h3 className="mb-2 text-sm font-bold text-slate-900 dark:text-white">
                  Google Ads Data Access and Usage
                </h3>

                <p className="mb-3 text-sm leading-6 text-slate-700 dark:text-slate-300">
                  When you connect Google Ads and authorize access through
                  Google, AdCampin accesses the accounts you select. This may
                  include account details, campaign names, statuses, budgets,
                  dates and advertising performance metrics such as impressions,
                  clicks, costs and conversions.
                </p>

                <p className="mb-3 text-sm leading-6 text-slate-700 dark:text-slate-300">
                  We use this information to synchronize and display your
                  campaigns, analytics and reports, and to provide the Google
                  Ads management, diagnostics and optimization features you use.
                </p>

                <p className="mb-3 text-sm leading-6 text-slate-700 dark:text-slate-300">
                  Your synchronized Google Ads information is stored in AdCampin
                  database infrastructure, including Supabase. Disconnecting
                  Google Ads disables the connection, clears stored AdCampin
                  connection credentials and marks linked accounts inactive.
                  Previously imported campaign and performance history is
                  retained unless separately deleted following a valid request.
                </p>

                <p className="mb-3 text-sm leading-6 text-slate-700 dark:text-slate-300">
                  AdCampin does not sell Google Ads data. We process it to
                  provide the functionality you request, subject to our Privacy
                  Policy and Google API Services User Data Policy, including its
                  Limited Use requirements.
                </p>

                <a
                  href="/privacy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-semibold text-blue-600 hover:underline dark:text-blue-400"
                >
                  Read our Privacy Policy
                </a>
              </div>
            </div>

            {googleAdsActionMessage && (
              <p
                role="status"
                aria-live="polite"
                className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
              >
                {googleAdsActionMessage}
              </p>
            )}
          </section>

          <section className={cardClass}>
            <h2 className="text-xl font-bold">
              Request Google Ads Data Deletion
            </h2>

            <p className={`${helpClass} mt-2`}>
              You can request deletion of Google Ads information stored in
              AdCampin. Your request will be reviewed and verified before any
              deletion takes place.
            </p>

            <div className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="google-ads-deletion-scope"
                  className={labelClass}
                >
                  What would you like us to delete?
                </label>

                <select
                  id="google-ads-deletion-scope"
                  className={inputClass}
                  value={googleAdsDeletionScope}
                  disabled={googleAdsDeletionSubmitted}
                  onChange={(event) =>
                    setGoogleAdsDeletionScope(
                      event.target.value as
                        | "connection_data"
                        | "campaign_data"
                        | "all_google_ads_data",
                    )
                  }
                >
                  <option value="connection_data">
                    Google Ads connection data only
                  </option>
                  <option value="campaign_data">
                    Imported Google Ads campaigns and related data
                  </option>
                  <option value="all_google_ads_data">
                    All Google Ads data and connection
                  </option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="google-ads-deletion-notes"
                  className={labelClass}
                >
                  Additional information (optional)
                </label>

                <textarea
                  id="google-ads-deletion-notes"
                  className={`${inputClass} resize-y`}
                  rows={3}
                  maxLength={2000}
                  value={googleAdsDeletionNotes}
                  disabled={googleAdsDeletionSubmitted}
                  onChange={(event) =>
                    setGoogleAdsDeletionNotes(event.target.value)
                  }
                  placeholder="Provide any additional details about your request."
                />
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900 dark:border-amber-500/20 dark:bg-amber-500/5 dark:text-amber-200">
                Submitting this request does not immediately delete your
                information. AdCampin will verify your request before processing
                it.
              </div>

              {googleAdsDeletionMessage && (
                <p
                  role="status"
                  aria-live="polite"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                >
                  {googleAdsDeletionMessage}
                </p>
              )}

              <button
                type="button"
                onClick={submitGoogleAdsDeletionRequest}
                disabled={
                  googleAdsDeletionSubmitting || googleAdsDeletionSubmitted
                }
                className="inline-flex items-center justify-center rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {googleAdsDeletionSubmitting
                  ? "Submitting request..."
                  : googleAdsDeletionSubmitted
                    ? "Request submitted"
                    : "Submit Data Deletion Request"}
              </button>
            </div>
          </section>

          <section className="rounded-3xl border border-blue-100 bg-blue-50 p-6 dark:border-blue-500/20 dark:bg-blue-500/5">
            <h3 className="font-bold text-blue-900 dark:text-blue-300">
              WhatsApp support
            </h3>
            <p className="mt-1 text-sm text-blue-700 dark:text-blue-400">
              Need help connecting your advertising accounts? Contact AdCampin
              support.
            </p>
          </section>
        </div>
      )}

      {activeTab === "Billing" && (
        <section className={cardClass}>
          <h2 className="text-xl font-bold">Billing</h2>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Manage your AdCampin plan, credits and payments.
          </p>
          <a
            href="/dashboard/billing"
            className="mt-6 inline-flex rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white hover:bg-blue-700"
          >
            Open Billing
          </a>
        </section>
      )}
    </section>
  );
}
