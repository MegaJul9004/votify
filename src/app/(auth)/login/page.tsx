import Link from "next/link";
import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { SupabaseBanner } from "@/components/SupabaseBanner";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Logo } from "@/components/ui/Logo";
import { OAuthButtons } from "@/components/auth/OAuthButtons";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Anmelden",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const rawNext = params.next ?? "/";
  const nextPath =
    rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/";
  const configured = isSupabaseConfigured();

  return (
    <div className="flex min-h-screen flex-col justify-center bg-zinc-50 px-4 py-10 dark:bg-zinc-950">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 flex items-center justify-between">
          <Logo size="lg" />
          <ThemeToggle />
        </div>

        {!configured && <SupabaseBanner />}

        <Card>
          <CardHeader>
            <CardTitle>Willkommen zurück</CardTitle>
            <CardDescription>
              Melde dich an, um abzustimmen und mit deiner Fraktion zu diskutieren.
            </CardDescription>
          </CardHeader>

          <CardContent className="flex flex-col gap-5">
            <OAuthButtons nextPath={nextPath} disabled={!configured} />

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-zinc-200 dark:border-zinc-800" />
              <span className="mx-3 shrink-0 text-xs font-medium uppercase tracking-wider text-zinc-400">
                oder
              </span>
              <div className="flex-grow border-t border-zinc-200 dark:border-zinc-800" />
            </div>

            <LoginForm
              nextPath={nextPath}
              initialError={params.error}
              disabled={!configured}
            />

            <p className="text-center text-sm text-zinc-500 dark:text-zinc-400">
              Noch kein Konto?{" "}
              <Link
                href="/register"
                className="font-medium text-violet-600 hover:underline dark:text-violet-400"
              >
                Jetzt registrieren
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
