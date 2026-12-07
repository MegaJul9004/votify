"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Eye, HeartHandshake, LogOut, Palette, User } from "lucide-react";
import { signOut } from "@/app/(auth)/actions";
import { updateSettings } from "@/app/(app)/profile/actions";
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

interface SettingsFormProps {
  username: string;
  email: string;
  initialDisplayName: string;
  initialShowNameDefault: boolean;
  initialAdsEnabled: boolean;
  disabled?: boolean;
}

export function SettingsForm({
  username,
  email,
  initialDisplayName,
  initialShowNameDefault,
  initialAdsEnabled,
  disabled = false,
}: SettingsFormProps) {
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [savedDisplayName, setSavedDisplayName] = useState(initialDisplayName);
  const [showNameDefault, setShowNameDefault] = useState(initialShowNameDefault);
  const [adsEnabled, setAdsEnabled] = useState(initialAdsEnabled);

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
            Verwalte dein Konto, deine Privatsphäre und deine Darstellung.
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
