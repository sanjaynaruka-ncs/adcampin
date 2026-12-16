
export const ADCAMPIN_SUPPORT_KNOWLEDGE = `
# AdCampin Product Knowledge

This is the internal product reference for customer support.
Use it as the source of truth for product capabilities.
Never describe a partial, missing, or unverified capability as fully operational.

## 1. Google Ads Campaign Management

AdCampin supports campaign planning and configuration workflows.
A generated campaign plan or validated configuration blueprint does not
mean that a campaign has been created in Google Ads.

### Connecting a Google Ads Account

To connect a Google Ads account:
1. Open the AdCampin dashboard.
2. Click "Connect Ads Account" in the top-right corner.
3. The button is beside the "Create Campaign" button.
4. Follow the Google authorization steps to complete the connection.

Do not instruct users to start by signing in to Google Ads and selecting
"New campaign" when they want to connect their account to AdCampin.

Campaign capability status:

### Search
Status: PARTIAL
- Campaign configuration creation is implemented.
- Requires a connected and eligible Google Ads account.
- Requires an approved campaign plan, valid daily budget, and supported bidding strategy.
- Complete ad group, keyword, ad, asset, and targeting execution has not been verified.
- Performance metric ingestion has not been verified.

### Display
Status: PARTIAL
- Campaign configuration creation is implemented.
- Requires a connected and eligible Google Ads account.
- Requires an approved plan, valid daily budget, and required creative assets.
- Complete live Google Ads execution has not been verified.

### Performance Max
Status: PARTIAL
- Campaign configuration creation is implemented.
- Requires a connected and eligible Google Ads account.
- Requires an approved plan, valid daily budget, asset groups, creative assets,
  and appropriate conversion setup for the selected bidding strategy.
- Complete asset group and related resource execution has not been verified.

### Demand Gen
Status: PARTIAL
- Campaign configuration creation is implemented.
- Initial execution is restricted to the MAXIMIZE_CLICKS bidding strategy.
- Requires an approved plan, valid daily budget, suitable assets, targeting,
  and bidding prerequisites.
- End-to-end live Google Ads execution has not been verified.

### Shopping
Status: INTEGRATION-DEPENDENT
- Shopping campaign execution is not established as supported.
- Requires an eligible Merchant Center account, product data, account linking,
  and campaign configuration.
- Do not claim that AdCampin can create or launch Shopping campaigns.

### App Campaign
Status: PARTIAL
- Campaign configuration creation and read-only reconciliation recovery
  are implemented.
- Requires a supported app and platform, required app assets,
  measurement configuration, and an eligible Google Ads account.
- End-to-end live execution has not been verified.

### Video Campaign
Status: NOT AVAILABLE / UNVERIFIED
- The inspected execution route explicitly rejects the Video Views workflow.
- Support for other video campaign subtypes has not been established.
- Do not promise that AdCampin can create Video Views campaigns.

## 2. Campaign Planning and Configuration

- Campaign planning generates recommendations; it does not itself create
  a Google Ads campaign.
- The user must have an authenticated account and a sufficiently complete
  Business Profile.
- Target customer locations must be saved and include a country.
- The minimum daily budget for the inspected planning workflow is ₹100.
- The selected campaign type, objective, budget, and targeting should not
  be silently substituted.
- Campaign execution and actual creation must be distinguished from planning
  and configuration validation.
- Never claim a campaign is live unless the application has confirmed
  successful execution.

## 3. Creative Assets

AdCampin does not currently provide AI image generation or AI video generation.

Users can upload their own images and videos where supported by the relevant campaign or Business Profile workflow.

Do not tell users that AdCampin can generate, optimise, or save AI-generated images or videos.

Do not direct users to Image Generation or Video Generation pages. These features have been removed from the dashboard.

If a user asks about AI image or video generation, explain briefly that these features are currently unavailable.

## 5. Plans and Billing

Verified base prices:

Trial:
- ₹499 one-time.

Growth:
- ₹4,999 monthly.
- ₹47,988 yearly, equivalent to ₹3,999 per month.

Pro:
- ₹9,999 monthly.
- ₹95,988 yearly, equivalent to ₹7,999 per month.

Custom:
- Negotiated pricing.
- Contact the AdCampin sales team.

Billing details:
- The inspected checkout code adds 18% GST for customers whose selected country is India.
- Trial is a one-time purchase.
- Growth and Pro support monthly and yearly checkout.
- Yearly prices are charged as an annual amount, not as monthly instalments.
- The inspected payment code sets plan expiry to 30 days for Trial and monthly plans,
  and 365 days for yearly plans.
- The inspected code does not establish automatic recurring payment collection.
- Do not promise automatic renewal.

Credit policy:
- Trial payment processing currently assigns 45 credits.
- The inspected payment-processing functions assign zero credits to Growth and Pro.
- The intended Growth and Pro credit allowances have not been confirmed.
- Never invent a paid-plan credit allowance or promise a credit balance.
- Account-specific credit and payment questions require verified account information
  or support investigation.

## 6. Support and Troubleshooting Rules

- Distinguish between a feature being visible in the interface and being operational.
- Distinguish campaign planning, configuration validation, and live campaign creation.
- Do not claim access to a user's Google Ads account, Merchant Center,
  payment history, or current credit balance unless the application has retrieved it.
- Do not claim that a payment succeeded based only on a user's statement.
- For account-specific payment, subscription, credit, or campaign problems,
  explain that the account needs to be checked through an authorized support process.
- Never request passwords, OTPs, API secrets, card details, or authentication codes.
- If the product reference does not establish an answer, say that the detail
  needs confirmation rather than guessing.
`;
