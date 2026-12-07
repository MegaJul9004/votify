import Link from "next/link";
import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { SupabaseBanner } from "@/components/SupabaseBanner";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Logo } from "@/components/ui/Logo";
import { OAuthButtons } from "@/components/auth/OAuthButtons";
import { RegisterForm } from "@/components/auth/RegisterForm";

export const metadata: Metadata = {
  title: "Registrieren",
};

export default function RegisterPage() {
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
            <CardTitle>Konto erstellen</CardTitle>
            <CardDescription>
              Werde Teil von Votify und erstelle deine ersten Abstimmungen.
            </CardDescription>
          </CardHeader>

          <CardContent className="flex flex-col gap-5">
            <OAuthButtons disabled={!configured} />

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-zinc-200 dark:border-zinc-800" />
              <span className="mx-3 shrink-0 text-xs font-medium uppercase tracking-wider text-zinc-400">
                oder
              </span>
              <div className="flex-grow border-t border-zinc-200 dark:border-zinc-800" />
            </div>

            <RegisterForm disabled={!configured} />

            <p className="text-center text-sm text-zinc-500 dark:text-zinc-400">
              Bereits registriert?{" "}
              <Link
                href="/login"
                className="font-medium text-violet-600 hover:underline dark:text-violet-400"
              >
                Anmelden
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
