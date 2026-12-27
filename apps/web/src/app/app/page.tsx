import Link from "next/link";
import { requireAgent } from "@/lib/session";
import { getReportData } from "@/lib/reports";
import { duration } from "@/lib/format";
import { getT } from "@/i18n/server";
import { soverixText } from "@/i18n/soverix";
import { PageHeader, PageShell, card } from "@/components/v2-page";

export default async function DashboardPage() {
  const t = await getT();
  const { tenant } = await requireAgent();
  const data = await getReportData(tenant.id, 30);

  const metrics = [
    { label: t("app.reports.kpiCreated"), value: t.fmt.number(data.current.created) },
    { label: t("app.reports.kpiResolved"), value: t.fmt.number(data.current.resolved) },
    {
      label: t("app.reports.kpiMedianFirstReply"),
      value:
        data.current.medianFirstReplySec === null
          ? "—"
          : duration(t, data.current.medianFirstReplySec * 1000),
    },
    {
      label: t("app.reports.kpiMedianResolve"),
      value:
        data.current.medianResolveSec === null
          ? "—"
          : duration(t, data.current.medianResolveSec * 1000),
    },
  ];

  const shortcuts = [
    { href: "/tickets", label: t("app.shell.inbox") },
    { href: "/contacts", label: t("app.shell.contacts") },
    { href: "/organizations", label: t("app.shell.organizations") },
    { href: "/reports", label: t("app.shell.reports") },
    { href: "/kb", label: t("app.shell.knowledgeBase") },
  ];

  return (
    <PageShell>
      <PageHeader title={soverixText(t.locale.code, "dashboard")}
        subtitle={soverixText(t.locale.code, "dashboardSubtitle")} />
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => (
          <article
            key={metric.label}
            style={{
              ...card,
              padding: 18,
              display: "flex",
              flexDirection: "column",
              gap: 10,
              minHeight: 112,
            }}
          >
            <p style={{ color: "var(--ink-3)", fontSize: 12.5 }}>{metric.label}</p>
            <p style={{ color: "var(--ink)", fontSize: 27, fontWeight: 650 }}>{metric.value}</p>
          </article>
        ))}
      </section>
      <section
        style={{
          ...card,
          padding: 18,
          display: "flex",
          flexDirection: "column",
          gap: 12,
        }}
      >
        <h2 style={{ fontSize: 15, fontWeight: 600 }}>{soverixText(t.locale.code, "quickAccess")}</h2>
        <div className="flex flex-wrap gap-2">
          {shortcuts.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-lg border px-3 py-2 text-sm"
              style={{ borderColor: "var(--line)", color: "var(--ink)" }}
            >
              {item.label}
            </Link>
          ))}
        </div>
      </section>
    </PageShell>
  );
}
