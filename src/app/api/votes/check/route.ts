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

interface CheckVoteBody {
  pollId?: unknown;
  voterToken?: unknown;
  clientFingerprint?: unknown;
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ optionId: null });
  }

  let body: CheckVoteBody;
  try {
    body = (await request.json()) as CheckVoteBody;
  } catch {
    return NextResponse.json({ optionId: null }, { status: 400 });
  }

  const pollId = typeof body.pollId === "string" ? body.pollId.trim() : "";
  if (!isValidUuid(pollId)) {
    return NextResponse.json({ optionId: null }, { status: 400 });
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ optionId: null });
  }

  const cookieStore = await cookies();
  const cookieToken = cookieStore.get(HTTPONLY_TOKEN_COOKIE)?.value?.trim() ?? "";
  const bodyToken =
    typeof body.voterToken === "string" ? body.voterToken.trim() : "";
  const rawToken = cookieToken || bodyToken;

  const clientFingerprint =
    typeof body.clientFingerprint === "string"
      ? body.clientFingerprint.trim()
      : "";

  const voterTokenHash = rawToken ? hashVoterToken(rawToken) : null;
  const serverSignals = extractServerHandshakeSignals(request.headers);
  const fingerprintHash = clientFingerprint
    ? hashDeviceFingerprint(clientFingerprint, serverSignals)
    : null;

  const { data } = await supabase.rpc("get_my_vote_status", {
    p_poll_id: pollId,
    p_voter_token_hash: voterTokenHash,
    p_fingerprint_hash: fingerprintHash,
  });

  return NextResponse.json({ optionId: data ?? null });
}
