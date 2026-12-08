import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { isValidUuid } from "@/lib/poll-utils";
import {
  extractServerHandshakeSignals,
  hashDeviceFingerprint,
  hashVoterToken,
} from "@/lib/server-fingerprint";

const HTTPONLY_TOKEN_COOKIE = "votify_vth";

interface CastVoteBody {
  pollId?: unknown;
  optionId?: unknown;
  showUsername?: unknown;
  voterToken?: unknown;
  clientFingerprint?: unknown;
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase ist nicht konfiguriert." },
      { status: 503 },
    );
  }

  let body: CastVoteBody;
  try {
    body = (await request.json()) as CastVoteBody;
  } catch {
    return NextResponse.json(
      { error: "Ungültige Anfrage." },
      { status: 400 },
    );
  }

  const pollId = typeof body.pollId === "string" ? body.pollId.trim() : "";
  const optionId =
    typeof body.optionId === "string" ? body.optionId.trim() : "";
  const showUsername =
    typeof body.showUsername === "boolean" ? body.showUsername : null;
  const bodyToken =
    typeof body.voterToken === "string" ? body.voterToken.trim() : "";
  const clientFingerprint =
    typeof body.clientFingerprint === "string"
      ? body.clientFingerprint.trim()
      : "";

  if (!isValidUuid(pollId) || !isValidUuid(optionId)) {
    return NextResponse.json(
      { error: "Ungültige Voting- oder Options-ID." },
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

  const cookieStore = await cookies();
  const cookieToken = cookieStore.get(HTTPONLY_TOKEN_COOKIE)?.value?.trim() ?? "";
  const rawToken = cookieToken || bodyToken || crypto.randomUUID();
  const safeClientFp = clientFingerprint || "fallback-client";

  const voterTokenHash = hashVoterToken(rawToken);
  const serverSignals = extractServerHandshakeSignals(request.headers);
  const fingerprintHash = hashDeviceFingerprint(safeClientFp, serverSignals);

  const { error } = await supabase.rpc("cast_vote", {
    p_poll_id: pollId,
    p_option_id: optionId,
    p_show_username: showUsername,
    p_voter_token_hash: voterTokenHash,
    p_fingerprint_hash: fingerprintHash,
  });

  if (error) {
    const isDuplicate =
      error.code === "23505" ||
      error.message.toLowerCase().includes("bereits abgestimmt");

    if (isDuplicate) {
      const { data: existingOptionId } = await supabase.rpc(
        "get_my_vote_status",
        {
          p_poll_id: pollId,
          p_voter_token_hash: voterTokenHash,
          p_fingerprint_hash: fingerprintHash,
        },
      );

      const dupResponse = NextResponse.json(
        {
          error: "Du hast bei diesem Voting bereits abgestimmt.",
          alreadyVoted: true,
          optionId: existingOptionId ?? null,
        },
        { status: 409 },
      );

      if (!cookieToken) {
        dupResponse.cookies.set(HTTPONLY_TOKEN_COOKIE, rawToken, {
          httpOnly: true,
          sameSite: "lax",
          secure: process.env.NODE_ENV === "production",
          path: "/",
          maxAge: 60 * 60 * 24 * 365,
        });
      }

      return dupResponse;
    }

    return NextResponse.json(
      { error: error.message },
      { status: 400 },
    );
  }

  const response = NextResponse.json({ ok: true, optionId });
  response.cookies.set(HTTPONLY_TOKEN_COOKIE, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });

  return response;
}
