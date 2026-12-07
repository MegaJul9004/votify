"use server";

import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export interface FeedbackActionState {
  ok?: boolean;
  error?: string;
}

const VALID_CATEGORIES = new Set(["bug", "feature", "other"]);

export async function submitFeedback(
  _prevState: FeedbackActionState,
  formData: FormData,
): Promise<FeedbackActionState> {
  if (!isSupabaseConfigured()) {
    return {
      error: "Supabase ist nicht konfiguriert. Feedback kann derzeit nicht gespeichert werden.",
    };
  }

  const category = String(formData.get("category") ?? "").trim();
  const message = String(formData.get("message") ?? "").trim();

  if (!VALID_CATEGORIES.has(category)) {
    return { error: "Bitte wähle eine gültige Kategorie aus." };
  }

  if (message.length < 10 || message.length > 4000) {
    return {
      error: "Deine Nachricht muss zwischen 10 und 4000 Zeichen lang sein.",
    };
  }

  const supabase = await createClient();
  if (!supabase) {
    return { error: "Datenbankverbindung nicht verfügbar." };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { error: insertError } = await supabase.from("feedback").insert({
    user_id: user?.id ?? null,
    category: category as "bug" | "feature" | "other",
    message,
  });

  if (insertError) {
    return {
      error: `Feedback konnte nicht gespeichert werden: ${insertError.message}`,
    };
  }

  return { ok: true };
}
