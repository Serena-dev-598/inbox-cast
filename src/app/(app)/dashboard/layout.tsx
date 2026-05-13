import { ReactNode } from "react";

import { requireSession } from "@/server/auth/session";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const session = await requireSession();

  return (
    <div className="relative isolate min-h-screen">
      <div className="absolute inset-0 -z-10 gradient-mesh" aria-hidden />
      <DashboardHeader
        user={{
          name: session.user.name ?? session.user.username,
          username: session.user.username,
          email: session.user.email ?? null,
          image: session.user.image ?? null,
        }}
      />
      <main className="container pb-24 pt-6">{children}</main>
    </div>
  );
}
