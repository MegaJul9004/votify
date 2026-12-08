import { NextResponse } from "next/server";
import { sendNotification, setVapidDetails } from "web-push";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

interface SendPushBody {
  recipientIds?: unknown;
  category?: unknown;
  title?: unknown;
  body?: unknown;
  url?: unknown;
}

export async function POST(request: Request) {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject =
    process.env.VAPID_SUBJECT?.trim() || "mailto:admin@votify.app";

  if (!publicKey || !privateKey || !isSupabaseConfigured()) {
    return NextResponse.json({ ok: true, skipped: true });
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ ok: true, skipped: true });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Nicht angemeldet." }, { status: 401 });
  }

  let payload: SendPushBody;
  try {
    payload = (await request.json()) as SendPushBody;
  } catch {
    return NextResponse.json({ error: "Ungültige Daten." }, { status: 400 });
  }

  const recipientIds = Array.isArray(payload.recipientIds)
    ? payload.recipientIds.filter((v): v is string => typeof v === "string")
    : [];
  const category =
    payload.category === "chats" ||
    payload.category === "replies" ||
    payload.category === "trends"
      ? payload.category
      : "chats";
  const title =
    typeof payload.title === "string" && payload.title.trim()
      ? payload.title.trim().slice(0, 80)
      : "Votify";
  const bodyText =
    typeof payload.body === "string" && payload.body.trim()
      ? payload.body.trim().slice(0, 160)
      : "Neue Benachrichtigung";
  const url =
    typeof payload.url === "string" && payload.url.startsWith("/")
      ? payload.url
      : "/";

  if (recipientIds.length === 0) {
    return NextResponse.json({ ok: true, sent: 0 });
  }

  const { data: targets, error } = await supabase.rpc("get_push_targets", {
    p_recipient_ids: recipientIds,
    p_category: category,
  });

  if (error || !targets || targets.length === 0) {
    return NextResponse.json({ ok: true, sent: 0 });
  }

  setVapidDetails(subject, publicKey, privateKey);

  let sentCount = 0;
  const message = JSON.stringify({ title, body: bodyText, url });

  await Promise.all(
    targets.map(async (target) => {
      try {
        await sendNotification(
          {
            endpoint: target.endpoint,
            keys: {
              p256dh: target.p256dh,
              auth: target.auth,
            },
          },
          message,
        );
        sentCount += 1;
      } catch (err) {
        const statusCode = (err as { statusCode?: number })?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          await supabase
            .from("push_subscriptions")
            .delete()
            .eq("endpoint", target.endpoint);
        }
      }
    }),
  );

  return NextResponse.json({ ok: true, sent: sentCount });
}
