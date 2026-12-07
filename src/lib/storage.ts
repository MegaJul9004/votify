import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export async function uploadPollImage(
  supabase: SupabaseClient<Database>,
  userId: string,
  file: File,
): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Bitte wähle eine gültige Bilddatei aus (PNG, JPG, WebP, GIF).");
  }

  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("Das Bild darf maximal 5 MB groß sein.");
  }

  const rawExt = file.name.split(".").pop()?.toLowerCase() ?? "";
  const safeExt = /^[a-z0-9]{2,5}$/.test(rawExt) ? rawExt : "png";
  const path = `${userId}/${crypto.randomUUID()}.${safeExt}`;

  const { error: uploadError } = await supabase.storage
    .from("poll-images")
    .upload(path, file, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Bild-Upload fehlgeschlagen: ${uploadError.message}`);
  }

  const { data } = supabase.storage.from("poll-images").getPublicUrl(path);
  return data.publicUrl;
}
