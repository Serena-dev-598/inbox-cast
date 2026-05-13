import { Provider } from "@prisma/client";

import { requireSession } from "@/server/auth/session";
import { listConnectedAccounts } from "@/server/integrations/connected-account.service";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { isoDateToRange, todayISO } from "@/lib/utils";
import { prisma } from "@/server/db/prisma";
import { serializeSummary } from "@/server/summaries/serialize";

function resolveDate(value: string | undefined) {
  if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  return todayISO();
}

function resolveTab(value: string | undefined) {
  if (value === "outlook") return "outlook" as const;
  return "gmail" as const;
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; tab?: string }>;
}) {
  const session = await requireSession();
  const params = await searchParams;
  const date = resolveDate(params.date);
  const tab = resolveTab(params.tab);
  const { start } = isoDateToRange(date);

  const [accounts, gmailSummary, outlookSummary] = await Promise.all([
    listConnectedAccounts(session.user.id),
    prisma.summary.findUnique({
      where: {
        userId_provider_date: {
          userId: session.user.id,
          provider: Provider.GMAIL,
          date: start,
        },
      },
      include: { insights: { orderBy: { urgencyScore: "desc" } } },
    }),
    prisma.summary.findUnique({
      where: {
        userId_provider_date: {
          userId: session.user.id,
          provider: Provider.OUTLOOK,
          date: start,
        },
      },
      include: { insights: { orderBy: { urgencyScore: "desc" } } },
    }),
  ]);

  return (
    <DashboardShell
      initialDate={date}
      initialTab={tab}
      accounts={accounts.map((account) => ({
        id: account.id,
        provider: account.provider,
        emailAddress: account.emailAddress,
      }))}
      summaries={{
        GMAIL: gmailSummary ? serializeSummary(gmailSummary) : null,
        OUTLOOK: outlookSummary ? serializeSummary(outlookSummary) : null,
      }}
    />
  );
}
