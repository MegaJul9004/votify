import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { FeedbackForm } from "@/components/feedback/FeedbackForm";

export const metadata: Metadata = {
  title: "Feedback",
};

export default function FeedbackPage() {
  const configured = isSupabaseConfigured();

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
          Feedback
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Dein direktes Feedback zur Weiterentwicklung von Votify.
        </p>
      </div>

      <FeedbackForm disabled={!configured} />
    </div>
  );
}
