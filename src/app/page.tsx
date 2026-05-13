import Link from "next/link";
import {
  ArrowRight,
  AudioLines,
  Brain,
  Inbox,
  Mail,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import { auth } from "@/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ThemeToggle } from "@/components/theme-toggle";

const features = [
  {
    icon: Brain,
    title: "Executive AI summary",
    description:
      "Get a calm, executive-level briefing of everything in your inbox for the day.",
  },
  {
    icon: Inbox,
    title: "Urgent + opportunities",
    description:
      "Surface payments, deadlines, partnerships, and intros automatically.",
  },
  {
    icon: AudioLines,
    title: "Natural audio briefing",
    description:
      "Listen on the move with a one-tap, podcast-style audio summary.",
  },
  {
    icon: ShieldCheck,
    title: "Secure by design",
    description:
      "Encrypted OAuth tokens, read-only scopes, bcrypt-hashed passwords.",
  },
];

export default async function HomePage() {
  const session = await auth();

  return (
    <div className="relative isolate min-h-screen">
      <div className="absolute inset-0 -z-10 gradient-mesh" aria-hidden />
      <header className="container flex items-center justify-between py-6">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary/15 text-primary">
            <Mail className="h-4 w-4" />
          </span>
          <span>InboxCast</span>
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {session?.user ? (
            <Button asChild>
              <Link href="/dashboard">
                Open dashboard <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          ) : (
            <>
              <Button variant="ghost" asChild>
                <Link href="/login">Sign in</Link>
              </Button>
              <Button variant="gradient" asChild>
                <Link href="/signup">Get started</Link>
              </Button>
            </>
          )}
        </div>
      </header>

      <main className="container pb-24">
        <section className="pt-12 pb-20 sm:pt-20 sm:pb-28">
          <div className="mx-auto max-w-3xl text-center">
            {/* <span className="inline-flex items-center gap-1 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              AI inbox briefings, powered by GPT and TTS
            </span> */}
            <h1 className="mt-6 text-balance text-4xl font-bold tracking-tight sm:text-6xl">
              Your inbox, summarized and{" "}
              <span className="bg-gradient-to-r from-blue-500 via-indigo-500 to-violet-500 bg-clip-text text-transparent">
                spoken aloud
              </span>
              .
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
              Connect Gmail and Outlook, pick a date, and InboxCast turns hundreds of
              emails into a short executive briefing — with a natural audio version
              you can listen to anywhere.
            </p>
            <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
              <Button size="lg" variant="gradient" asChild>
                <Link href={session?.user ? "/dashboard" : "/signup"}>
                  {session?.user ? "Open dashboard" : "Create free account"}{" "}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/login">I already have an account</Link>
              </Button>
            </div>
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((feature) => (
            <Card key={feature.title} className="border-border/60">
              <CardContent className="space-y-3 p-6">
                <span className="grid h-10 w-10 place-items-center rounded-lg bg-primary/10 text-primary">
                  <feature.icon className="h-5 w-5" />
                </span>
                <h3 className="font-semibold">{feature.title}</h3>
                <p className="text-sm text-muted-foreground">
                  {feature.description}
                </p>
              </CardContent>
            </Card>
          ))}
        </section>
      </main>
    </div>
  );
}
