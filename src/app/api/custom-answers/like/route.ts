import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { isValidUuid } from "@/lib/poll-utils";
import { hashVoterToken } from "@/lib/server-fingerprint";

const HTTPONLY_TOKEN_COOKIE = "votify_vth";

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase ist nicht konfiguriert." },
      { status: 503 },
    );
  }

  let body: { answerId?: unknown; voterToken?: unknown };
  try {
    body = (await request.json()) as { answerId?: unknown; voterToken?: unknown };
  } catch {
    return NextResponse.json({ error: "Ungültige Anfrage." }, { status: 400 });
  }

  const answerId =
    typeof body.answerId === "string" ? body.answerId.trim() : "";
  const bodyToken =
    typeof body.voterToken === "string" ? body.voterToken.trim() : "";

  if (!isValidUuid(answerId)) {
    return NextResponse.json({ error: "Ungültige Antwort-ID." }, { status: 400 });
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Datenbankverbindung nicht verfügbar." },
      { status: 503 },
    );
  }

  const cookieStore = await cookies();
  const cookieToken = cookieStore.get(HTTPONLY_TOKEN_COOKIE)?.value?.trim() ?? "";
  const rawToken = cookieToken || bodyToken || crypto.randomUUID();
  const tokenHash = hashVoterToken(rawToken);

  const { data: liked, error } = await supabase.rpc(
    "toggle_custom_answer_like",
    {
      p_answer_id: answerId,
      p_voter_token_hash: tokenHash,
    },
  );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  const response = NextResponse.json({ liked: Boolean(liked) });
  if (!cookieToken) {
    response.cookies.set(HTTPONLY_TOKEN_COOKIE, rawToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }

  return response;
}
