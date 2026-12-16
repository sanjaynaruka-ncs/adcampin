import { SupabaseClient } from "@supabase/supabase-js";

type Organization = {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
};

export async function getOrCreateOrganization(
  supabase: SupabaseClient,
  userId: string
) {
  // First, check whether the user already belongs to an organization.
  const { data: membership, error: membershipError } = await supabase
    .from("organization_members")
    .select(`
      organization_id,
      role,
      organizations (
        id,
        name,
        created_at,
        updated_at
      )
    `)
    .eq("user_id", userId)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (membershipError) {
    throw new Error(
      `Failed to load organization membership: ${membershipError.message}`
    );
  }

  if (membership?.organization_id) {
    const organization = Array.isArray(membership.organizations)
      ? membership.organizations[0]
      : membership.organizations;

    return {
      organizationId: membership.organization_id,
      organization: organization as Organization | null,
      role: membership.role,
    };
  }

  // No organization exists yet.
  // Use the SECURITY DEFINER database function because
  // client-side INSERT is intentionally blocked by RLS.
  const { data: organizationId, error: bootstrapError } = await supabase.rpc(
    "create_default_organization"
  );

  if (bootstrapError || !organizationId) {
    throw new Error(
      `Failed to create organization: ${
        bootstrapError?.message ?? "Unknown error"
      }`
    );
  }

  // Load the organization created by the bootstrap function.
  const { data: newMembership, error: newMembershipError } = await supabase
    .from("organization_members")
    .select(`
      organization_id,
      role,
      organizations (
        id,
        name,
        created_at,
        updated_at
      )
    `)
    .eq("organization_id", organizationId)
    .eq("user_id", userId)
    .single();

  if (newMembershipError) {
    throw new Error(
      `Organization was created but could not be loaded: ${newMembershipError.message}`
    );
  }

  const organization = Array.isArray(newMembership.organizations)
    ? newMembership.organizations[0]
    : newMembership.organizations;

  return {
    organizationId: newMembership.organization_id,
    organization: organization as Organization | null,
    role: newMembership.role,
  };
}