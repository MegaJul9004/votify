"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export interface UpdateSettingsPayload {
  display_name?: string;
  show_name_default?: boolean;
  ads_enabled?: boolean;
}

export interface UpdateSettingsResult {
  ok: boolean;
  error?: string;
}

export async function updateSettings(
  payload: UpdateSettingsPayload,
): Promise<UpdateSettingsResult> {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      error: "Supabase ist nicht konfiguriert. Änderungen können nicht gespeichert werden.",
    };
  }

  const supabase = await createClient();
  if (!supabase) {
    return { ok: false, error: "Datenbankverbindung nicht verfügbar." };
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, error: "Nicht angemeldet." };
  }

  const updates: {
    display_name?: string;
    show_name_default?: boolean;
    ads_enabled?: boolean;
  } = {};

  if (payload.display_name !== undefined) {
    if (typeof payload.display_name !== "string") {
      return { ok: false, error: "Ungültiger Anzeigename." };
    }
    const trimmed = payload.display_name.trim();
    if (trimmed.length < 1 || trimmed.length > 50) {
      return {
        ok: false,
        error: "Der Anzeigename muss zwischen 1 und 50 Zeichen lang sein.",
      };
    }
    updates.display_name = trimmed;
  }

  if (payload.show_name_default !== undefined) {
    if (typeof payload.show_name_default !== "boolean") {
      return { ok: false, error: "Ungültiger Privatsphäre-Wert." };
    }
    updates.show_name_default = payload.show_name_default;
  }

  if (payload.ads_enabled !== undefined) {
    if (typeof payload.ads_enabled !== "boolean") {
      return { ok: false, error: "Ungültiger Werbe-Status." };
    }
    updates.ads_enabled = payload.ads_enabled;
  }

  if (Object.keys(updates).length === 0) {
    return { ok: true };
  }

  const { error: updateError } = await supabase
    .from("profiles")
    .update(updates)
    .eq("id", user.id);

  if (updateError) {
    return {
      ok: false,
      error: `Speichern fehlgeschlagen: ${updateError.message}`,
    };
  }

  revalidatePath("/profile");
  revalidatePath("/", "layout");

  return { ok: true };
}
