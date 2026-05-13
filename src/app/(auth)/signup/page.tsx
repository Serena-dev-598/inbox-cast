import Link from "next/link";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { SignupForm } from "@/components/auth/signup-form";
import { ThemeToggle } from "@/components/theme-toggle";
import { Mail } from "lucide-react";

export default async function SignupPage() {
  const session = await auth();
  if (session?.user) redirect("/dashboard");

  return (
    <div className="relative isolate flex min-h-screen flex-col">
      <div className="absolute inset-0 -z-10 gradient-mesh" aria-hidden />
      <header className="container flex items-center justify-between py-6">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary/15 text-primary">
            <Mail className="h-4 w-4" />
          </span>
          InboxCast
        </Link>
        <ThemeToggle />
      </header>
      <main className="container flex flex-1 items-center justify-center pb-16">
        <SignupForm />
      </main>
    </div>
  );
}
