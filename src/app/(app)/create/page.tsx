import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { CreatePollForm } from "@/components/poll/CreatePollForm";
import { Card, CardContent } from "@/components/ui/Card";

export const metadata: Metadata = {
  title: "Voting erstellen",
};

export default async function CreatePollPage() {
  if (!isSupabaseConfigured()) {
    return (
      <Card>
        <CardContent className="p-6">
          <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-50">
            Voting erstellen
          </h1>
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
            Bitte konfiguriere zuerst Supabase in{" "}
            <code className="font-mono">.env.local</code>, um neue Votings zu
            veröffentlichen.
          </p>
        </CardContent>
      </Card>
    );
  }

  const supabase = await createClient();
  if (!supabase) {
    redirect("/login?next=/create");
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/create");
  }

  return <CreatePollForm userId={user.id} />;
}
