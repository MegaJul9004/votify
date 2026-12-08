"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { isValidUuid } from "@/lib/poll-utils";

export interface AdminActionResult {
  ok: boolean;
  error?: string;
}

export async function adminUpdateSettingsAction(payload: {
  showCreditsNav?: boolean;
  guestVotingEnabled?: boolean;
  announcementText?: string;
  clearAnnouncement?: boolean;
}): Promise<AdminActionResult> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: "Supabase ist nicht konfiguriert." };
  }

  const supabase = await createClient();
  if (!supabase) {
    return { ok: false, error: "Verbindung fehlgeschlagen." };
  }

  const { error } = await supabase.rpc("admin_update_settings", {
    p_show_credits_nav: payload.showCreditsNav ?? null,
    p_guest_voting_enabled: payload.guestVotingEnabled ?? null,
    p_announcement_text: payload.announcementText ?? null,
    p_clear_announcement: Boolean(payload.clearAnnouncement),
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/", "layout");
  revalidatePath("/admin");
  return { ok: true };
}

export async function adminDeletePollAction(
  pollId: string,
): Promise<AdminActionResult> {
  if (!isValidUuid(pollId)) {
    return { ok: false, error: "Ungültige Voting-ID." };
  }
  const supabase = await createClient();
  if (!supabase) {
    return { ok: false, error: "Verbindung fehlgeschlagen." };
  }

  const { error } = await supabase.rpc("admin_delete_poll", {
    p_poll_id: pollId,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/", "layout");
  revalidatePath("/admin");
  return { ok: true };
}

export async function adminEndPollNowAction(
  pollId: string,
): Promise<AdminActionResult> {
  if (!isValidUuid(pollId)) {
    return { ok: false, error: "Ungültige Voting-ID." };
  }
  const supabase = await createClient();
  if (!supabase) {
    return { ok: false, error: "Verbindung fehlgeschlagen." };
  }

  const { error } = await supabase.rpc("admin_end_poll_now", {
    p_poll_id: pollId,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/", "layout");
  revalidatePath(`/poll/${pollId}`);
  revalidatePath("/admin");
  return { ok: true };
}

export async function adminDeleteFeedbackAction(
  feedbackId: string,
): Promise<AdminActionResult> {
  if (!isValidUuid(feedbackId)) {
    return { ok: false, error: "Ungültige Feedback-ID." };
  }
  const supabase = await createClient();
  if (!supabase) {
    return { ok: false, error: "Verbindung fehlgeschlagen." };
  }

  const { error } = await supabase.rpc("admin_delete_feedback", {
    p_feedback_id: feedbackId,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/admin");
  return { ok: true };
}
