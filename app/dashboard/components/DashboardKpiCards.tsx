import Link from "next/link";

type DashboardKpiCardsProps = {
  activeCampaigns: number;
  totalLeads: number;
  hotLeads: number;
  totalSpend: number;
  currency: string;
};

const cards = [
  {
    key: "campaigns",
    label: "Active campaigns",
    sublabel: "campaigns currently active",
    icon: "⚑",
    href: "/dashboard/campaigns",
    className:
      "bg-gradient-to-br from-[#171735] via-[#22224d] to-[#3d3b73]",
  },
  {
    key: "leads",
    label: "Total leads",
    sublabel: "0 hot · 0 warm",
    icon: "♧",
    href: "/dashboard/leads",
    className:
      "bg-gradient-to-br from-[#e93856] via-[#dc4051] to-[#c94b3d]",
  },
  {
    key: "hot",
    label: "Hot leads",
    sublabel: "Score ≥ 75",
    icon: "♨",
    href: "/dashboard/leads",
    className:
      "bg-gradient-to-br from-[#f79b08] via-[#ee9709] to-[#df8517]",
  },
  {
    key: "spend",
    label: "Total spend",
    sublabel: "Across all campaigns",
    icon: "▣",
    href: "/dashboard/performance",
    className:
      "bg-gradient-to-br from-[#5559e8] via-[#5a56e9] to-[#6253dd]",
  },
];

function formatCurrency(value: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency || "INR",
      maximumFractionDigits: 0,
    }).format(value);
  } catch {
    return `₹${Math.round(value).toLocaleString("en-IN")}`;
  }
}

export default function DashboardKpiCards({
  activeCampaigns,
  totalLeads,
  hotLeads,
  totalSpend,
  currency,
}: DashboardKpiCardsProps) {
  return (
    <section
      aria-label="Dashboard overview"
      className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4"
    >
      {cards.map((card) => {
        const value =
          card.key === "campaigns"
            ? activeCampaigns
            : card.key === "leads"
              ? totalLeads
              : card.key === "hot"
                ? hotLeads
                : formatCurrency(totalSpend, currency);

        return (
          <Link
            key={card.key}
            href={card.href}
            className={`group relative min-h-[220px] overflow-hidden rounded-[28px] p-7 text-white shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-xl ${card.className}`}
          >
            <span className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full bg-white/10" />
            <span className="pointer-events-none absolute -bottom-16 right-0 h-40 w-40 rounded-full bg-white/10" />

            <div className="relative flex h-full flex-col">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 text-2xl backdrop-blur-sm">
                {card.icon}
              </div>

              <div className="mt-auto">
                <p className="text-4xl font-bold tracking-tight">
                  {value}
                </p>

                <p className="mt-1 text-base font-medium text-white/85">
                  {card.label}
                </p>

                <p className="mt-1 text-sm text-white/45">
                  {card.sublabel}
                </p>
              </div>
            </div>
          </Link>
        );
      })}
    </section>
  );
}
