import type { Metadata } from "next";
import { Award, Code2, ExternalLink, Heart } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";

export const metadata: Metadata = {
  title: "Credits",
};

const OPEN_SOURCE_LIBS = [
  {
    name: "Next.js",
    license: "MIT",
    url: "https://nextjs.org",
    role: "React-Framework & App Router",
  },
  {
    name: "React",
    license: "MIT",
    url: "https://react.dev",
    role: "UI-Bibliothek",
  },
  {
    name: "Tailwind CSS",
    license: "MIT",
    url: "https://tailwindcss.com",
    role: "Utility-First Styling",
  },
  {
    name: "Supabase JS & @supabase/ssr",
    license: "MIT",
    url: "https://supabase.com",
    role: "Auth, Postgres-Datenbank, Realtime & Storage",
  },
  {
    name: "Recharts",
    license: "MIT",
    url: "https://recharts.org",
    role: "Verlaufs- und Flächendiagramme",
  },
  {
    name: "Lucide Icons",
    license: "ISC",
    url: "https://lucide.dev",
    role: "Icon-Set",
  },
  {
    name: "next-themes",
    license: "MIT",
    url: "https://github.com/pacocoursey/next-themes",
    role: "Hell-/Dunkel-/System-Theme",
  },
  {
    name: "clsx",
    license: "MIT",
    url: "https://github.com/lukeed/clsx",
    role: "Klassen-Verknüpfung",
  },
  {
    name: "tailwind-merge",
    license: "MIT",
    url: "https://github.com/dcastil/tailwind-merge",
    role: "Konfliktfreies Tailwind-Merging",
  },
  {
    name: "Inter Font",
    license: "SIL OFL 1.1",
    url: "https://rsms.me/inter/",
    role: "Typografie",
  },
  {
    name: "TypeScript",
    license: "Apache-2.0",
    url: "https://www.typescriptlang.org",
    role: "Statische Typisierung",
  },
] as const;

export default function CreditsPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
          Credits & Open Source
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Projekt-Informationen, Mitwirkende und verwendete Bibliotheken.
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Award className="h-4.5 w-4.5 text-violet-600 dark:text-violet-400" />
              <CardTitle>Über Votify</CardTitle>
            </div>
            <CardDescription>Version 1.0</CardDescription>
          </CardHeader>
          <CardContent className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
            Votify ist eine interaktive Social-Voting-Plattform für alltägliche
            Debatten, visuelle Echtzeit-Auswertungen, nachvollziehbare
            Zeitreise-Analysen und fraktionsbasierte Diskussionen.
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Heart className="h-4.5 w-4.5 text-fuchsia-600 dark:text-fuchsia-400" />
              <CardTitle>Entwickler-Credits</CardTitle>
            </div>
            <CardDescription>Team & Mitwirkende</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-zinc-600 dark:text-zinc-300">
            <p className="font-medium text-zinc-900 dark:text-zinc-100">
              Konzept & Entwicklung: Dein Name / Votify-Team
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Vielen Dank an alle Tester und die Open-Source-Community.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Code2 className="h-4.5 w-4.5 text-violet-600 dark:text-violet-400" />
            <CardTitle>Verwendete Open-Source-Bibliotheken</CardTitle>
          </div>
          <CardDescription>
            Übersicht der eingesetzten Pakete und ihrer Lizenzen.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-2xl border border-zinc-200/80 dark:border-zinc-800">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-zinc-50 text-zinc-500 dark:bg-zinc-950/60 dark:text-zinc-400">
                <tr>
                  <th className="px-4 py-3 font-semibold">Bibliothek</th>
                  <th className="px-4 py-3 font-semibold">Einsatz</th>
                  <th className="px-4 py-3 font-semibold">Lizenz</th>
                  <th className="px-4 py-3 text-right font-semibold">Link</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800">
                {OPEN_SOURCE_LIBS.map((lib) => (
                  <tr key={lib.name}>
                    <td className="px-4 py-3 font-medium text-zinc-900 dark:text-zinc-100">
                      {lib.name}
                    </td>
                    <td className="px-4 py-3 text-zinc-600 dark:text-zinc-400">
                      {lib.role}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                        {lib.license}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <a
                        href={lib.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-violet-600 hover:underline dark:text-violet-400"
                      >
                        <span>Website</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
