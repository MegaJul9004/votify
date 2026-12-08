"use client";

import { useEffect, useRef, useState } from "react";
import {
  Bell,
  Check,
  Eye,
  HeartHandshake,
  LogOut,
  MessageSquareLock,
  Palette,
  ShieldBan,
  User,
} from "lucide-react";
import { signOut } from "@/app/(auth)/actions";
import {
  unblockUserAction,
  updateSettings,
} from "@/app/(app)/profile/actions";
import { getInitials } from "@/components/app-shell/nav-items";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Switch } from "@/components/ui/Switch";
import { cn } from "@/lib/utils";

export interface BlockedUserEntry {
  userId: string;
  username: string;
  displayName: string | null;
  blockLevel: "full" | "dm_only";
}

interface SettingsFormProps {
  username: string;
  email: string;
  initialDisplayName: string;
  initialShowNameDefault: boolean;
  initialAdsEnabled: boolean;
  initialDmPrivacy: "everyone" | "friends";
  initialPushEnabled: boolean;
  initialPushChats: boolean;
  initialPushReplies: boolean;
  initialPushTrends: boolean;
  initialBlockedUsers: BlockedUserEntry[];
  disabled?: boolean;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function SettingsForm({
  username,
  email,
  initialDisplayName,
  initialShowNameDefault,
  initialAdsEnabled,
  initialDmPrivacy,
  initialPushEnabled,
  initialPushChats,
  initialPushReplies,
  initialPushTrends,
  initialBlockedUsers,
  disabled = false,
}: SettingsFormProps) {
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [savedDisplayName, setSavedDisplayName] = useState(initialDisplayName);
  const [showNameDefault, setShowNameDefault] = useState(initialShowNameDefault);
  const [adsEnabled, setAdsEnabled] = useState(initialAdsEnabled);
  const [dmPrivacy, setDmPrivacy] = useState<"everyone" | "friends">(
    initialDmPrivacy,
  );

  const [pushEnabled, setPushEnabled] = useState(initialPushEnabled);
  const [pushChats, setPushChats] = useState(initialPushChats);
  const [pushReplies, setPushReplies] = useState(initialPushReplies);
  const [pushTrends, setPushTrends] = useState(initialPushTrends);
  const [blockedUsers, setBlockedUsers] =
    useState<BlockedUserEntry[]>(initialBlockedUsers);

  const [savingName, setSavingName] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  function showSavedNotice(text = "Gespeichert") {
    setErrorMessage(null);
    setStatusMessage(text);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setStatusMessage(null);
    }, 2500);
  }

  async function handleToggleShowName(nextValue: boolean) {
    if (disabled) return;
    const prev = showNameDefault;
    setShowNameDefault(nextValue);
    setErrorMessage(null);

    const res = await updateSettings({ show_name_default: nextValue });
    if (!res.ok) {
      setShowNameDefault(prev);
      setErrorMessage(res.error ?? "Einstellung konnte nicht gespeichert werden.");
      return;
    }
    showSavedNotice("Privatsphäre-Einstellung gespeichert");
  }

  async function handleToggleAds(nextValue: boolean) {
    if (disabled) return;
    const prev = adsEnabled;
    setAdsEnabled(nextValue);
    setErrorMessage(null);

    const res = await updateSettings({ ads_enabled: nextValue });
    if (!res.ok) {
      setAdsEnabled(prev);
      setErrorMessage(res.error ?? "Einstellung konnte nicht gespeichert werden.");
      return;
    }
    showSavedNotice(
      nextValue
        ? "Unterstützer-Modus aktiviert – danke!"
        : "Unterstützer-Modus deaktiviert",
    );
  }

  async function handleDmPrivacyChange(nextValue: "everyone" | "friends") {
    if (disabled || nextValue === dmPrivacy) return;
    const prev = dmPrivacy;
    setDmPrivacy(nextValue);
    setErrorMessage(null);

    const res = await updateSettings({ dm_privacy: nextValue });
    if (!res.ok) {
      setDmPrivacy(prev);
      setErrorMessage(res.error ?? "Einstellung konnte nicht gespeichert werden.");
      return;
    }
    showSavedNotice("Kontakt-Privatsphäre gespeichert");
  }

  async function handleToggleMasterPush(nextValue: boolean) {
    if (disabled) return;
    const prev = pushEnabled;
    setErrorMessage(null);

    if (nextValue) {
      if (
        typeof window === "undefined" ||
        !("serviceWorker" in navigator) ||
        !("PushManager" in window) ||
        typeof Notification === "undefined"
      ) {
        setErrorMessage(
          "Dieser Browser unterstützt leider keine Web-Push-Benachrichtigungen.",
        );
        return;
      }

      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setErrorMessage(
          "Bitte erlaube Benachrichtigungen in deinen Browser-Einstellungen.",
        );
        return;
      }

      const vapidPublicKey =
        process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() ?? "";

      try {
        const reg = await navigator.serviceWorker.register("/sw.js");
        if (vapidPublicKey) {
          const existing = await reg.pushManager.getSubscription();
          const sub =
            existing ??
            (await reg.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: urlBase64ToUint8Array(
                vapidPublicKey,
              ) as BufferSource,
            }));

          await fetch("/api/push/subscribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(sub.toJSON()),
          });
        }
      } catch {
        setErrorMessage(
          "Push-Registrierung fehlgeschlagen. Prüfe ggf. deine VAPID-Keys.",
        );
        return;
      }
    } else if (
      typeof window !== "undefined" &&
      "serviceWorker" in navigator
    ) {
      try {
        const reg = await navigator.serviceWorker.getRegistration("/sw.js");
        const sub = await reg?.pushManager.getSubscription();
        if (sub) {
          await fetch("/api/push/subscribe", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ endpoint: sub.endpoint }),
          });
          await sub.unsubscribe();
        }
      } catch {
        // ignore unsubscribe errors
      }
    }

    setPushEnabled(nextValue);
    const res = await updateSettings({ push_enabled: nextValue });
    if (!res.ok) {
      setPushEnabled(prev);
      setErrorMessage(res.error ?? "Einstellung konnte nicht gespeichert werden.");
      return;
    }
    showSavedNotice(
      nextValue
        ? "Push-Benachrichtigungen aktiviert"
        : "Push-Benachrichtigungen deaktiviert",
    );
  }

  async function handleTogglePushCategory(
    key: "push_chats" | "push_replies" | "push_trends",
    nextValue: boolean,
  ) {
    if (disabled) return;
    const setter =
      key === "push_chats"
        ? setPushChats
        : key === "push_replies"
          ? setPushReplies
          : setPushTrends;
    const prev =
      key === "push_chats"
        ? pushChats
        : key === "push_replies"
          ? pushReplies
          : pushTrends;

    setter(nextValue);
    const res = await updateSettings({ [key]: nextValue });
    if (!res.ok) {
      setter(prev);
      setErrorMessage(res.error ?? "Einstellung konnte nicht gespeichert werden.");
      return;
    }
    showSavedNotice("Benachrichtigungs-Kategorie gespeichert");
  }

  async function handleUnblock(userId: string) {
    if (disabled) return;
    const prev = blockedUsers;
    setBlockedUsers((list) => list.filter((u) => u.userId !== userId));
    const res = await unblockUserAction(userId);
    if (!res.ok) {
      setBlockedUsers(prev);
      setErrorMessage(res.error ?? "Blockierung konnte nicht aufgehoben werden.");
      return;
    }
    showSavedNotice("Blockierung aufgehoben");
  }

  async function handleSaveDisplayName(e: React.FormEvent) {
    e.preventDefault();
    if (disabled || savingName) return;

    const trimmed = displayName.trim();
    if (trimmed.length < 1 || trimmed.length > 50) {
      setErrorMessage("Der Anzeigename muss zwischen 1 und 50 Zeichen lang sein.");
      return;
    }

    setSavingName(true);
    setErrorMessage(null);

    const res = await updateSettings({ display_name: trimmed });
    setSavingName(false);

    if (!res.ok) {
      setErrorMessage(res.error ?? "Anzeigename konnte nicht gespeichert werden.");
      return;
    }

    setDisplayName(trimmed);
    setSavedDisplayName(trimmed);
    showSavedNotice("Profil aktualisiert");
  }

  const nameDirty = displayName.trim() !== savedDisplayName;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            Profil & Einstellungen
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Verwalte dein Konto, deine Privatsphäre, Benachrichtigungen und Darstellung.
          </p>
        </div>

        {statusMessage && (
          <div
            role="status"
            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300"
          >
            <Check className="h-3.5 w-3.5" />
            <span>{statusMessage}</span>
          </div>
        )}
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300"
        >
          {errorMessage}
        </div>
      )}

      {/* Profil */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <User className="h-4.5 w-4.5 text-violet-600 dark:text-violet-400" />
            <CardTitle>Profil</CardTitle>
          </div>
          <CardDescription>
            Deine öffentlichen Profildaten auf Votify.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-fuchsia-600 text-lg font-bold text-white shadow-sm">
              {getInitials(displayName || username)}
            </div>
            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-zinc-900 dark:text-zinc-100">
                {savedDisplayName || username}
              </p>
              <p className="truncate text-sm text-zinc-500 dark:text-zinc-400">
                @{username}
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveDisplayName} className="flex flex-col gap-4">
            <Input
              name="display_name"
              label="Anzeigename"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={50}
              disabled={disabled || savingName}
              hint="Dieser Name erscheint neben deinen Abstimmungen und Kommentaren (max. 50 Zeichen)."
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                name="username"
                label="Benutzername"
                value={`@${username}`}
                readOnly
                disabled
              />
              <Input
                name="email"
                label="E-Mail-Adresse"
                value={email}
                readOnly
                disabled
              />
            </div>

            {nameDirty && (
              <div className="flex justify-end">
                <Button type="submit" disabled={disabled || savingName}>
                  {savingName ? "Speichert..." : "Anzeigename speichern"}
                </Button>
              </div>
            )}
          </form>
        </CardContent>
      </Card>

      {/* Privatsphäre-Standard */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Eye className="h-4.5 w-4.5 text-violet-600 dark:text-violet-400" />
            <CardTitle>Privatsphäre-Standard</CardTitle>
          </div>
          <CardDescription>
            Lege fest, wie deine Stimmabgaben bei öffentlichen Abstimmungen behandelt werden.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between gap-4 rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/50">
            <div className="space-y-1">
              <label
                htmlFor="switch-show-name"
                className="block text-sm font-medium text-zinc-900 dark:text-zinc-100 cursor-pointer"
              >
                Meinen Namen standardmäßig bei öffentlichen Votings anzeigen
              </label>
              <p className="text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                Wenn deaktiviert, bleibst du in öffentlichen Voter-Listen anonym,
                auch wenn der Ersteller des Votings die Stimmenliste freigeschaltet hat.
              </p>
            </div>
            <Switch
              id="switch-show-name"
              checked={showNameDefault}
              onCheckedChange={handleToggleShowName}
              disabled={disabled}
            />
          </div>
        </CardContent>
      </Card>

      {/* Kontakt-Privatsphäre */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <MessageSquareLock className="h-4.5 w-4.5 text-violet-600 dark:text-violet-400" />
            <CardTitle>Kontakt-Privatsphäre</CardTitle>
          </div>
          <CardDescription>
            Wer darf mir Direktnachrichten senden?
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => void handleDmPrivacyChange("everyone")}
              disabled={disabled}
              className={cn(
                "rounded-2xl border p-4 text-left transition cursor-pointer",
                dmPrivacy === "everyone"
                  ? "border-violet-500 bg-violet-50/70 ring-2 ring-violet-500/20 dark:border-violet-400 dark:bg-violet-950/40"
                  : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900",
              )}
            >
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Jeder
              </p>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                Alle registrierten Votify-Nutzer können dir schreiben.
              </p>
            </button>

            <button
              type="button"
              onClick={() => void handleDmPrivacyChange("friends")}
              disabled={disabled}
              className={cn(
                "rounded-2xl border p-4 text-left transition cursor-pointer",
                dmPrivacy === "friends"
                  ? "border-violet-500 bg-violet-50/70 ring-2 ring-violet-500/20 dark:border-violet-400 dark:bg-violet-950/40"
                  : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900",
              )}
            >
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Nur Freunde
              </p>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                Nur angenommene Freunde dürfen dir Direktnachrichten senden.
              </p>
            </button>
          </div>
        </CardContent>
      </Card>

      {/* Benachrichtigungen (Web Push) */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Bell className="h-4.5 w-4.5 text-violet-600 dark:text-violet-400" />
            <CardTitle>Benachrichtigungen (Web Push)</CardTitle>
          </div>
          <CardDescription>
            Steuere Push-Benachrichtigungen komplett oder gezielt nach Kategorie.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-4 rounded-xl border border-violet-200/80 bg-violet-50/50 p-4 dark:border-violet-800/40 dark:bg-violet-950/20">
            <div className="space-y-0.5">
              <label
                htmlFor="switch-push-master"
                className="block text-sm font-semibold text-zinc-900 dark:text-zinc-100 cursor-pointer"
              >
                Push-Benachrichtigungen aktivieren
              </label>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Hauptschalter für dieses Gerät & dein Konto.
              </p>
            </div>
            <Switch
              id="switch-push-master"
              checked={pushEnabled}
              onCheckedChange={handleToggleMasterPush}
              disabled={disabled}
            />
          </div>

          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between gap-4 rounded-xl border border-zinc-200/80 px-4 py-3 dark:border-zinc-800">
              <div>
                <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  Chats & Gruppenchats
                </p>
                <p className="text-xs text-zinc-500">
                  Bei neuen Direktnachrichten und Gruppen-Nachrichten
                </p>
              </div>
              <Switch
                checked={pushChats}
                onCheckedChange={(v) =>
                  void handleTogglePushCategory("push_chats", v)
                }
                disabled={disabled || !pushEnabled}
              />
            </div>

            <div className="flex items-center justify-between gap-4 rounded-xl border border-zinc-200/80 px-4 py-3 dark:border-zinc-800">
              <div>
                <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  Kommentar-Antworten
                </p>
                <p className="text-xs text-zinc-500">
                  Wenn jemand auf deinen Kommentar unter einem Voting antwortet
                </p>
              </div>
              <Switch
                checked={pushReplies}
                onCheckedChange={(v) =>
                  void handleTogglePushCategory("push_replies", v)
                }
                disabled={disabled || !pushEnabled}
              />
            </div>

            <div className="flex items-center justify-between gap-4 rounded-xl border border-zinc-200/80 px-4 py-3 dark:border-zinc-800">
              <div>
                <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  News & Heiße Abstimmungen
                </p>
                <p className="text-xs text-zinc-500">
                  Hinweise bei besonders aktiven Trend-Abstimmungen
                </p>
              </div>
              <Switch
                checked={pushTrends}
                onCheckedChange={(v) =>
                  void handleTogglePushCategory("push_trends", v)
                }
                disabled={disabled || !pushEnabled}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Blockierte Nutzer */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <ShieldBan className="h-4.5 w-4.5 text-rose-600 dark:text-rose-400" />
            <CardTitle>Blockierte Nutzer ({blockedUsers.length})</CardTitle>
          </div>
          <CardDescription>
            Verwalte Nutzer, die du komplett oder nur für Privatnachrichten gesperrt hast.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {blockedUsers.length === 0 ? (
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Du hast aktuell niemanden blockiert.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {blockedUsers.map((u) => {
                const name = u.displayName?.trim() || `@${u.username}`;
                return (
                  <li
                    key={u.userId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200/80 p-3 dark:border-zinc-800"
                  >
                    <div>
                      <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {name}{" "}
                        <span className="text-xs font-normal text-zinc-400">
                          @{u.username}
                        </span>
                      </p>
                      <span
                        className={cn(
                          "mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium",
                          u.blockLevel === "full"
                            ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                            : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
                        )}
                      >
                        {u.blockLevel === "full"
                          ? "Komplett blockiert (Vollständige Sperre)"
                          : "Privatnachrichten blockiert (Nur DMs sperren)"}
                      </span>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void handleUnblock(u.userId)}
                    >
                      Entblocken
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Unterstützer-Modus */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <HeartHandshake className="h-4.5 w-4.5 text-fuchsia-600 dark:text-fuchsia-400" />
            <CardTitle>Unterstützer-Modus</CardTitle>
          </div>
          <CardDescription>
            Freiwillige Unterstützung für den Betrieb von Votify.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between gap-4 rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/50">
            <div className="space-y-1">
              <label
                htmlFor="switch-ads-enabled"
                className="block text-sm font-medium text-zinc-900 dark:text-zinc-100 cursor-pointer"
              >
                Unaufdringliche Werbung aktivieren, um Votify zu unterstützen
              </label>
              <p className="text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                Standardmäßig deaktiviert. Wenn aktiviert, werden dezente
                Banner zwischen Voting-Karten angezeigt – niemals Pop-ups.
              </p>
            </div>
            <Switch
              id="switch-ads-enabled"
              checked={adsEnabled}
              onCheckedChange={handleToggleAds}
              disabled={disabled}
            />
          </div>
        </CardContent>
      </Card>

      {/* Darstellung */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Palette className="h-4.5 w-4.5 text-violet-600 dark:text-violet-400" />
            <CardTitle>Darstellung</CardTitle>
          </div>
          <CardDescription>
            Wähle zwischen hellem, dunklem oder System-Design.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              Farbschema
            </span>
            <ThemeToggle variant="segmented" />
          </div>
        </CardContent>
      </Card>

      {/* Abmelden */}
      {!disabled && (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
            <div>
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Sitzung beenden
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Melde dich von diesem Gerät ab.
              </p>
            </div>
            <form action={signOut}>
              <Button type="submit" variant="outline">
                <LogOut className="h-4 w-4" />
                <span>Abmelden</span>
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
