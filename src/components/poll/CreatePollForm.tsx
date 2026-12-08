"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  ImagePlus,
  Infinity as InfinityIcon,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { uploadPollImage } from "@/lib/storage";
import { toLocalInputValue } from "@/lib/timeline";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/utils";

interface OptionDraft {
  key: string;
  label: string;
  file: File | null;
  previewUrl: string | null;
}

interface CreatePollFormProps {
  userId: string;
  disabled?: boolean;
}

export function CreatePollForm({
  userId,
  disabled = false,
}: CreatePollFormProps) {
  const router = useRouter();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);

  const [options, setOptions] = useState<OptionDraft[]>([
    { key: "opt-1", label: "", file: null, previewUrl: null },
    { key: "opt-2", label: "", file: null, previewUrl: null },
  ]);
  const nextKeyRef = useRef(3);

  const [durationMode, setDurationMode] = useState<"endless" | "scheduled">(
    "endless",
  );
  const [endsAtInput, setEndsAtInput] = useState<string>("");
  const [minDateStr, setMinDateStr] = useState<string>("");
  const [voterListPublic, setVoterListPublic] = useState(false);
  const [allowCustomAnswers, setAllowCustomAnswers] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const urlsToCleanupRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const nowPlus5 = Date.now() + 5 * 60 * 1000;
    const tomorrow = Date.now() + 24 * 60 * 60 * 1000;
    setMinDateStr(toLocalInputValue(nowPlus5));
    setEndsAtInput(toLocalInputValue(tomorrow));

    const urls = urlsToCleanupRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  function registerObjectUrl(file: File): string {
    const url = URL.createObjectURL(file);
    urlsToCleanupRef.current.add(url);
    return url;
  }

  function releaseObjectUrl(url: string | null) {
    if (!url) return;
    URL.revokeObjectURL(url);
    urlsToCleanupRef.current.delete(url);
  }

  function handleCoverChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    releaseObjectUrl(coverPreview);
    setCoverFile(file);
    setCoverPreview(registerObjectUrl(file));
    e.target.value = "";
  }

  function removeCover() {
    releaseObjectUrl(coverPreview);
    setCoverFile(null);
    setCoverPreview(null);
  }

  function handleOptionLabelChange(key: string, label: string) {
    setOptions((prev) =>
      prev.map((opt) => (opt.key === key ? { ...opt, label } : opt)),
    );
  }

  function handleOptionImageChange(
    key: string,
    e: React.ChangeEvent<HTMLInputElement>,
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    setOptions((prev) =>
      prev.map((opt) => {
        if (opt.key !== key) return opt;
        releaseObjectUrl(opt.previewUrl);
        return {
          ...opt,
          file,
          previewUrl: registerObjectUrl(file),
        };
      }),
    );
    e.target.value = "";
  }

  function removeOptionImage(key: string) {
    setOptions((prev) =>
      prev.map((opt) => {
        if (opt.key !== key) return opt;
        releaseObjectUrl(opt.previewUrl);
        return { ...opt, file: null, previewUrl: null };
      }),
    );
  }

  function addOption() {
    if (options.length >= 10) return;
    const key = `opt-${nextKeyRef.current++}`;
    setOptions((prev) => [
      ...prev,
      { key, label: "", file: null, previewUrl: null },
    ]);
  }

  function removeOption(key: string) {
    if (options.length <= 2) return;
    setOptions((prev) => {
      const target = prev.find((o) => o.key === key);
      if (target) releaseObjectUrl(target.previewUrl);
      return prev.filter((o) => o.key !== key);
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (disabled || submitting) return;
    setError(null);

    const trimmedTitle = title.trim();
    if (trimmedTitle.length < 3 || trimmedTitle.length > 200) {
      setError("Die Frage / der Titel muss zwischen 3 und 200 Zeichen lang sein.");
      return;
    }

    const trimmedOptions = options.map((opt) => ({
      ...opt,
      trimmedLabel: opt.label.trim(),
    }));

    if (trimmedOptions.some((o) => o.trimmedLabel.length < 1 || o.trimmedLabel.length > 120)) {
      setError("Alle Antwortmöglichkeiten müssen zwischen 1 und 120 Zeichen lang sein.");
      return;
    }

    let endsAtIso: string | null = null;
    if (durationMode === "scheduled") {
      if (!endsAtInput) {
        setError("Bitte wähle ein Enddatum und eine Uhrzeit aus.");
        return;
      }
      const endMs = new Date(endsAtInput).getTime();
      if (Number.isNaN(endMs) || endMs <= Date.now() + 60 * 1000) {
        setError("Der Endzeitpunkt muss mindestens 1 Minute in der Zukunft liegen.");
        return;
      }
      endsAtIso = new Date(endMs).toISOString();
    }

    const supabase = createClient();
    if (!supabase) {
      setError("Supabase ist nicht konfiguriert. Siehe README.md.");
      return;
    }

    setSubmitting(true);
    try {
      let coverUrl: string | null = null;
      if (coverFile) {
        coverUrl = await uploadPollImage(supabase, userId, coverFile);
      }

      const uploadedOptions = await Promise.all(
        trimmedOptions.map(async (opt) => {
          const imageUrl = opt.file
            ? await uploadPollImage(supabase, userId, opt.file)
            : null;
          return {
            label: opt.trimmedLabel,
            image_url: imageUrl,
          };
        }),
      );

      const { data: pollId, error: rpcError } = await supabase.rpc(
        "create_poll",
        {
          p_title: trimmedTitle,
          p_description: description.trim() || null,
          p_cover_image_url: coverUrl,
          p_ends_at: endsAtIso,
          p_voter_list_public: voterListPublic,
          p_options: uploadedOptions,
          p_allow_custom_answers: allowCustomAnswers,
        },
      );

      if (rpcError || !pollId) {
        throw new Error(
          rpcError?.message ?? "Voting konnte nicht erstellt werden.",
        );
      }

      router.push(`/poll/${pollId}`);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Beim Erstellen ist ein Fehler aufgetreten.",
      );
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
          Neues Voting erstellen
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Stelle eine Frage, lade optional Bilder hoch und starte die Diskussion.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300"
        >
          {error}
        </div>
      )}

      {/* Frage & Titelbild */}
      <Card>
        <CardHeader>
          <CardTitle>Frage & Titelbild</CardTitle>
          <CardDescription>
            Formuliere eine klare Frage oder Kontroverse für die Community.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Input
            name="title"
            label="Titel / Frage"
            placeholder="Berliner, Krapfen oder Marmeladendöner?"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={200}
            required
            disabled={disabled || submitting}
          />

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="poll-description"
              className="text-sm font-medium text-zinc-800 dark:text-zinc-200"
            >
              Beschreibung (optional)
            </label>
            <textarea
              id="poll-description"
              rows={3}
              maxLength={1000}
              placeholder="Hintergrund, Kontext oder Regeln für die Abstimmung..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={disabled || submitting}
              className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 transition-colors focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20 disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
            />
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              Titelbild (optional)
            </span>
            {coverPreview ? (
              <div className="relative overflow-hidden rounded-2xl border border-zinc-200 dark:border-zinc-800">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={coverPreview}
                  alt="Titelbild-Vorschau"
                  className="max-h-56 w-full object-cover"
                />
                <button
                  type="button"
                  onClick={removeCover}
                  disabled={submitting}
                  aria-label="Titelbild entfernen"
                  className="absolute top-2.5 right-2.5 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-white transition hover:bg-black cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-zinc-300 bg-zinc-50/70 px-4 py-6 text-sm font-medium text-zinc-600 transition hover:border-violet-400 hover:bg-violet-50/40 dark:border-zinc-700 dark:bg-zinc-950/40 dark:text-zinc-400 dark:hover:border-violet-600">
                <ImagePlus className="h-5 w-5 text-violet-600 dark:text-violet-400" />
                <span>Titelbild auswählen (max. 5 MB)</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleCoverChange}
                  disabled={disabled || submitting}
                />
              </label>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Antwortmöglichkeiten */}
      <Card>
        <CardHeader>
          <CardTitle>Antwortmöglichkeiten</CardTitle>
          <CardDescription>
            Mindestens 2 und maximal 10 Optionen – optional jeweils mit eigenem Bild.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {options.map((opt, idx) => (
            <div
              key={opt.key}
              className="flex flex-col gap-3 rounded-2xl border border-zinc-200/80 bg-zinc-50/60 p-3.5 sm:flex-row sm:items-center dark:border-zinc-800 dark:bg-zinc-950/50"
            >
              <div className="flex-1">
                <Input
                  name={`option-${idx}`}
                  placeholder={`Option ${idx + 1}`}
                  value={opt.label}
                  onChange={(e) =>
                    handleOptionLabelChange(opt.key, e.target.value)
                  }
                  maxLength={120}
                  required
                  disabled={disabled || submitting}
                />
              </div>

              <div className="flex items-center justify-between gap-2 sm:justify-end">
                {opt.previewUrl ? (
                  <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-700">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={opt.previewUrl}
                      alt={`Vorschau Option ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => removeOptionImage(opt.key)}
                      aria-label={`Bild für Option ${idx + 1} entfernen`}
                      className="absolute inset-0 flex items-center justify-center bg-black/50 text-white opacity-0 transition hover:opacity-100 cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <label className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800">
                    <ImagePlus className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                    <span>Bild</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleOptionImageChange(opt.key, e)}
                      disabled={disabled || submitting}
                    />
                  </label>
                )}

                {options.length > 2 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => removeOption(opt.key)}
                    disabled={disabled || submitting}
                    aria-label={`Option ${idx + 1} entfernen`}
                    className="h-10 w-10 p-0 text-zinc-500 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>
          ))}

          {options.length < 10 && (
            <Button
              type="button"
              variant="outline"
              onClick={addOption}
              disabled={disabled || submitting}
              className="mt-1 self-start"
            >
              <Plus className="h-4 w-4" />
              <span>Option hinzufügen ({options.length}/10)</span>
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Laufzeit & Transparenz */}
      <Card>
        <CardHeader>
          <CardTitle>Laufzeit & Transparenz</CardTitle>
          <CardDescription>
            Bestimme, wie lange abgestimmt werden kann und ob Namen sichtbar sind.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setDurationMode("endless")}
              disabled={disabled || submitting}
              className={cn(
                "flex items-start gap-3 rounded-2xl border p-4 text-left transition cursor-pointer",
                durationMode === "endless"
                  ? "border-violet-500 bg-violet-50/70 ring-2 ring-violet-500/20 dark:border-violet-500 dark:bg-violet-950/40"
                  : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900",
              )}
            >
              <InfinityIcon className="mt-0.5 h-5 w-5 shrink-0 text-violet-600 dark:text-violet-400" />
              <div>
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Never-ending (unbegrenzt)
                </p>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  Abstimmung bleibt dauerhaft offen.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setDurationMode("scheduled")}
              disabled={disabled || submitting}
              className={cn(
                "flex items-start gap-3 rounded-2xl border p-4 text-left transition cursor-pointer",
                durationMode === "scheduled"
                  ? "border-violet-500 bg-violet-50/70 ring-2 ring-violet-500/20 dark:border-violet-500 dark:bg-violet-950/40"
                  : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900",
              )}
            >
              <CalendarClock className="mt-0.5 h-5 w-5 shrink-0 text-fuchsia-600 dark:text-fuchsia-400" />
              <div>
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Exakter Endzeitpunkt
                </p>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  Endet automatisch zu Datum & Uhrzeit.
                </p>
              </div>
            </button>
          </div>

          {durationMode === "scheduled" && (
            <Input
              name="ends_at"
              type="datetime-local"
              label="Endzeitpunkt"
              value={endsAtInput}
              min={minDateStr}
              onChange={(e) => setEndsAtInput(e.target.value)}
              required
              disabled={disabled || submitting}
            />
          )}

          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-zinc-200/80 bg-zinc-50/60 p-4 dark:border-zinc-800 dark:bg-zinc-950/50">
            <input
              type="checkbox"
              checked={voterListPublic}
              onChange={(e) => setVoterListPublic(e.target.checked)}
              disabled={disabled || submitting}
              className="mt-0.5 h-4 w-4 rounded border-zinc-300 text-violet-600 focus:ring-violet-500"
            />
            <span className="text-sm text-zinc-800 dark:text-zinc-200">
              Stimmenliste öffentlich machen (zeigt Namen der Voter pro Seite,
              sofern deren Account-Setting es erlaubt)
            </span>
          </label>

          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-zinc-200/80 bg-zinc-50/60 p-4 dark:border-zinc-800 dark:bg-zinc-950/50">
            <input
              type="checkbox"
              checked={allowCustomAnswers}
              onChange={(e) => setAllowCustomAnswers(e.target.checked)}
              disabled={disabled || submitting}
              className="mt-0.5 h-4 w-4 rounded border-zinc-300 text-violet-600 focus:ring-violet-500"
            />
            <span className="text-sm text-zinc-800 dark:text-zinc-200">
              Eigene Antworten erlauben (Teilnehmende können zusätzlich eine
              individuelle Antwort im YouTube-Kommentar-Stil verfassen & liken)
            </span>
          </label>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button
          type="submit"
          size="lg"
          disabled={disabled || submitting}
          className="w-full sm:w-auto"
        >
          {submitting ? "Wird veröffentlicht…" : "Voting veröffentlichen"}
        </Button>
      </div>
    </form>
  );
}
