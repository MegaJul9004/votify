import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { isValidUuid } from "@/lib/poll-utils";
import { hashVoterToken } from "@/lib/server-fingerprint";

const HTTPONLY_TOKEN_COOKIE = "votify_vth";

export async function GET(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ answers: [] });
  }

  const { searchParams } = new URL(request.url);
  const pollId = searchParams.get("pollId")?.trim() ?? "";
  const queryToken = searchParams.get("voterToken")?.trim() ?? "";

  if (!isValidUuid(pollId)) {
    return NextResponse.json({ error: "Ungültige Poll-ID." }, { status: 400 });
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ answers: [] });
  }

  const cookieStore = await cookies();
  const cookieToken = cookieStore.get(HTTPONLY_TOKEN_COOKIE)?.value?.trim() ?? "";
  const rawToken = cookieToken || queryToken;
  const tokenHash = rawToken ? hashVoterToken(rawToken) : null;

  const { data, error } = await supabase.rpc("get_poll_custom_answers", {
    p_poll_id: pollId,
    p_voter_token_hash: tokenHash,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ answers: data ?? [] });
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase ist nicht konfiguriert." },
      { status: 503 },
    );
  }

  let body: { pollId?: unknown; body?: unknown; authorLabel?: unknown };
  try {
    body = (await request.json()) as {
      pollId?: unknown;
      body?: unknown;
      authorLabel?: unknown;
    };
  } catch {
    return NextResponse.json({ error: "Ungültige Anfrage." }, { status: 400 });
  }

  const pollId = typeof body.pollId === "string" ? body.pollId.trim() : "";
  const text = typeof body.body === "string" ? body.body.trim() : "";
  const authorLabel =
    typeof body.authorLabel === "string" && body.authorLabel.trim().length > 0
      ? body.authorLabel.trim().slice(0, 60)
      : "Gast";

  if (!isValidUuid(pollId)) {
    return NextResponse.json({ error: "Ungültige Poll-ID." }, { status: 400 });
  }

  if (text.length < 1 || text.length > 500) {
    return NextResponse.json(
      { error: "Deine Antwort muss zwischen 1 und 500 Zeichen lang sein." },
      { status: 400 },
    );
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Datenbankverbindung nicht verfügbar." },
      { status: 503 },
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { error } = await supabase.from("poll_custom_answers").insert({
    poll_id: pollId,
    author_id: user?.id ?? null,
    author_label: user ? "Mitglied" : authorLabel,
    body: text,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
