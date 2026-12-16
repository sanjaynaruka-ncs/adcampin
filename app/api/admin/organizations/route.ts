import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";

type OrganizationRow = Record<string, unknown> & {
  id: string;
};

type OrganizationMemberRow = {
  organization_id: string | null;
};

export async function GET() {
  try {
    const { supabase } = await requireAdmin();

    const { data: organizations, error } = await supabase
      .from("organizations")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      throw error;
    }

    const organizationRows = (organizations ?? []) as OrganizationRow[];
    const totalOrganizations = organizationRows.length;

    const organizationIds = organizationRows
      .map((organization) => organization.id)
      .filter(Boolean);

    let members: OrganizationMemberRow[] = [];

    if (organizationIds.length > 0) {
      const { data: memberData, error: membersError } =
        await supabase
          .from("organization_members")
          .select("*")
          .in("organization_id", organizationIds);

      if (membersError) {
        throw membersError;
      }

      members = (memberData ?? []) as OrganizationMemberRow[];
    }

    const memberCounts = members.reduce(
      (acc: Record<string, number>, member) => {
        const organizationId = member.organization_id;

        if (organizationId) {
          acc[organizationId] =
            (acc[organizationId] || 0) + 1;
        }

        return acc;
      },
      {},
    );

    const result = organizationRows.map((organization) => ({
      ...organization,
      member_count: memberCounts[organization.id] || 0,
    }));

    return NextResponse.json({
      success: true,
      organizations: result,
      summary: {
        totalOrganizations,
        totalMembers: members.length,
      },
    });
  } catch (error: unknown) {
    console.error(
      "Admin Organizations Error:",
      error,
    );

    const message =
      error instanceof Error
        ? error.message
        : "Unauthorized";

    if (message === "Unauthorized") {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 },
      );
    }

    if (message === "Forbidden") {
      return NextResponse.json(
        { error: "Forbidden" },
        { status: 403 },
      );
    }

    return NextResponse.json(
      { error: message },
      { status: 500 },
    );
  }
}