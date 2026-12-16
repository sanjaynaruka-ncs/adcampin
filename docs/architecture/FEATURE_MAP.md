# AdCampin — Project Feature Map

Last updated: 2026-11-20

## 1. Project Architecture

| Directory | Responsibility |
|---|---|
| app/ | Next.js application, pages and API routes |
| app/dashboard/ | User dashboard and campaign management UI |
| app/dashboard/components/ | Dashboard components |
| app/dashboard/settings/ | Business Profile and integration settings |
| app/api/ | Backend API routes |
| app/api/ad-manager/ | Advertising campaign and account APIs |
| app/api/ad-manager/google/ | Google Ads integration |
| app/api/ad-manager/google-business-profile/ | Business Profile OAuth |
| app/api/video-generation/ | Video generation APIs |
| app/components/ | Shared application UI components |
| lib/ad-manager/ | Advertising business logic |
| lib/ad-manager/google/ | Google Ads and PMax services |
| lib/ | Shared services, authentication, billing and utilities |
| supabase/migrations/ | Database schema and migrations |
| public/ | Static images, videos, fonts and branding |
| scripts/ | Maintenance and analysis scripts |

## 2. Dashboard Features

| Feature | Main Files |
|---|---|
| Dashboard | app/dashboard/page.tsx |
| Campaign management | app/dashboard/campaigns/ |
| Create campaign | app/dashboard/create-campaign/page.tsx |
| Campaign review | app/dashboard/create-campaign/review/page.tsx |
| Settings | app/dashboard/settings/page.tsx |
| Settings functionality | app/dashboard/settings/SettingsContent.tsx |
| Ad accounts | app/dashboard/ad-accounts/page.tsx |
| Analytics | app/dashboard/analytics/page.tsx |
| Performance | app/dashboard/performance/page.tsx |
| Reports | app/dashboard/reports/ |
| Leads | app/dashboard/leads/ |
| Image generation | app/dashboard/image-generation/ |
| Video generation | app/dashboard/video-generation/ |

## 3. Advertising APIs

| Feature | Main Files |
|---|---|
| Campaign preparation | app/api/ad-manager/build-campaign/route.ts |
| Campaign plan | app/api/ad-manager/campaign-plan/route.ts |
| Google Ads campaign creation | app/api/ad-manager/google/create-campaign/route.ts |
| Google Ads connection | app/api/ad-manager/google/connect/route.ts |
| Google Ads callback | app/api/ad-manager/google/callback/route.ts |
| Google Ads accounts | app/api/ad-manager/google/accounts/route.ts |
| Campaign status | app/api/ad-manager/google/campaign-status/route.ts |
| PMax diagnostics | app/api/ad-manager/google/pmax-diagnostics/route.ts |
| PMax reconciliation | app/api/ad-manager/google/reconcile-pmax/route.ts |
| PMax validation | app/api/ad-manager/google/validate-pmax/route.ts |
| Test account verification | app/api/ad-manager/google/verify-test-account/route.ts |
| Dashboard campaigns | app/api/ad-manager/dashboard-campaigns/route.ts |
| Dashboard summary | app/api/ad-manager/dashboard-summary/route.ts |

## 4. Business Profile and Creative Assets

| Feature | Main Files |
|---|---|
| Business Profile UI | app/dashboard/settings/SettingsContent.tsx |
| Business Profile API | app/api/ad-manager/settings/business-profile/route.ts |
| Image asset API | app/api/ad-manager/settings/business-profile/pmax-assets/route.ts |
| Logo API | app/api/ad-manager/settings/business-profile/logo/route.ts |
| Video upload API | app/api/ad-manager/settings/business-profile/video/route.ts |
| Asset metadata migration | supabase/migrations/20261112100000_pmax_creative_asset_metadata_rpc.sql |
| Private asset migration | supabase/migrations/20261112110000_pmax_creative_assets_private.sql |
| Asset storage migration | supabase/migrations/20261030100000_pmax_creative_assets.sql |

## 5. Google Ads and PMax Services

Directory: lib/ad-manager/google/

| File | Responsibility |
|---|---|
| oauth.ts | Google Ads OAuth |
| client.ts | Google Ads API client |
| accounts.ts | Account operations |
| performance-max-campaign.ts | PMax campaign operation builder |
| performance-max-asset-group.ts | PMax asset group operations |
| performance-max-asset-uploader.ts | Asset upload operations |
| performance-max-asset-resolver.ts | Asset resolution |
| performance-max-assets.ts | PMax asset definitions and helpers |
| performance-max-image-download.ts | Image downloading |
| performance-max-image-safety.ts | Image validation and safety |
| performance-max-validation.ts | PMax validation |
| performance-max-reconciliation-verification.ts | Reconciliation verification |
| campaign-operation-idempotency.ts | Campaign operation idempotency |
| campaign-recovery-verification.ts | Campaign recovery verification |
| campaign-status-verification.ts | Campaign status verification |
| business-profile-oauth.ts | Business Profile OAuth |
| business-profile-token-crypto.ts | Business Profile token encryption |
| resolve-business-geo-targets.ts | Business location targeting |
| geo-target-resolver.ts | Geographic targeting |
| location-targeting.ts | Location targeting |
| bidding-configuration.ts | Bidding configuration |
| bidding-strategy-normalizer.ts | Bidding strategy normalization |
| campaign-goal-config.ts | Campaign goal configuration |
| customer-acquisition.ts | Customer acquisition logic |
| customer-acquisition-goals.ts | Customer acquisition goals |
| customer-acquisition-readiness.ts | Customer acquisition readiness |
| device-targeting.ts | Device targeting |
| search-ad-assets.ts | Search campaign assets |
| search-resource-builder.ts | Search campaign resource construction |
| capability-registry.ts | Capability registry |
| capability-validation.ts | Capability validation |

## 6. OAuth and Security

| Feature | Main Files |
|---|---|
| Google Ads OAuth | lib/ad-manager/google/oauth.ts |
| Business Profile OAuth | lib/ad-manager/google/business-profile-oauth.ts |
| Business Profile token encryption | lib/ad-manager/google/business-profile-token-crypto.ts |
| Business Profile OAuth connect | app/api/ad-manager/google-business-profile/connect/route.ts |
| Business Profile OAuth callback | app/api/ad-manager/google-business-profile/callback/route.ts |
| Supabase server client | lib/supabase-server.ts |
| Supabase admin client | lib/supabase-admin.ts |
| Supabase browser client | lib/supabase-browser.ts |
| Organization management | lib/ad-manager/organization.ts |

## 7. Database Migrations

| Migration | Feature |
|---|---|
| 20261004083247_remote_schema.sql | Initial remote schema |
| 20261004083400_ad_manager_core.sql | Ad Manager core |
| 20261007110000_business_profiles.sql | Business Profiles |
| 20261008130000_admin_core.sql | Admin functionality |
| 20261015100000_expand_business_profiles.sql | Business Profile expansion |
| 20261015120000_google_ads_campaign_operations.sql | Google Ads campaign operations |
| 20261016130000_google_ads_campaign_idempotency.sql | Campaign idempotency |
| 20261023120000_app_promotion_drafts.sql | App promotion drafts |
| 20261029100000_campaign_origin.sql | Campaign origin |
| 20261030100000_pmax_creative_assets.sql | PMax creative assets |
| 20261112100000_pmax_creative_asset_metadata_rpc.sql | PMax asset metadata RPC |
| 20261112110000_pmax_creative_assets_private.sql | Private PMax assets |
| 20261114100000_google_business_profile_connections.sql | Business Profile OAuth connections |

## 8. Video Generation

| Feature | Main Files |
|---|---|
| Video generation UI | app/dashboard/video-generation/ |
| Video generation create API | app/api/video-generation/create/route.ts |
| Video status API | app/api/video-generation/status/route.ts |
| Video library API | app/api/video-generation/list/route.ts |
| Video download API | app/api/video-generation/download/route.ts |
| Video save API | app/api/video-generation/save/route.ts |
| Business Profile video upload | app/api/ad-manager/settings/business-profile/video/route.ts |

## 9. Current YouTube + PMax Integration

Status: Planned, not implemented.

Existing functionality:
- Business Profile stores the selected video URL.
- Business Profile supports video upload and selection.
- Google Ads OAuth is independent.
- Business Profile OAuth is independent.
- PMax image asset pipeline already exists.

Planned functionality:
- Separate YouTube OAuth connection.
- Separate YouTube connection table.
- Dedicated YouTube token encryption key.
- Publish the selected Business Profile video to YouTube.
- Obtain YouTube video ID.
- Create Google Ads VIDEO asset.
- Associate the video asset with the PMax asset group.
- Report upload and association failures explicitly.

Important constraints:
- Do not modify the existing Google Ads OAuth connection.
- Do not modify the existing Business Profile OAuth connection.
- Do not introduce another video picker in Create Campaign.
- Business Profile remains the source of truth for creative assets.
- Preserve all existing image, headline and description functionality.
- Verify Google Ads test-account status before campaign creation.
- Do not create live campaigns for integration testing.

## 10. Development Rules

1. Consult this map before starting a feature.
2. Inspect only files relevant to the requested change.
3. Do not repeatedly search the entire repository.
4. Preserve existing working functionality.
5. Use precise file paths and exact code replacements.
6. Make incremental changes.
7. Run targeted TypeScript, lint and build checks.
8. Update this map whenever architecture or file responsibilities change.
9. Record new database migrations and API routes.
10. Never expose OAuth tokens or encryption keys to browser clients.

## 11. Important Note

This is the initial structural map based on the repository tree and files inspected so far.

File responsibilities are provisional where implementation has not been inspected. Update entries as code is verified or changed.
