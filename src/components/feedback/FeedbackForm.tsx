"use client";

import { useActionState, useEffect, useState } from "react";
import { Bug, CheckCircle2, Lightbulb, MessageSquareHeart, Send } from "lucide-react";
import {
  submitFeedback,
  type FeedbackActionState,
} from "@/app/(app)/feedback/actions";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { cn } from "@/lib/utils";

const CATEGORIES = [
  {
    value: "bug",
    label: "Bug",
    description: "Etwas funktioniert nicht wie erwartet",
    icon: Bug,
  },
  {
    value: "feature",
    label: "Feature-Wunsch",
    description: "Idee für eine neue Funktion",
    icon: Lightbulb,
  },
  {
    value: "other",
    label: "Sonstiges",
    description: "Allgemeines Lob, Kritik oder Fragen",
    icon: MessageSquareHeart,
  },
] as const;

const initialState: FeedbackActionState = {};

export function FeedbackForm({ disabled = false }: { disabled?: boolean }) {
  const [state, formAction, isPending] = useActionState(
    submitFeedback,
    initialState,
  );
  const [category, setCategory] = useState<"bug" | "feature" | "other">(
    "feature",
  );
  const [message, setMessage] = useState("");
  const [showSuccess, setShowSuccess] = useState(false);

  useEffect(() => {
    if (state.ok) {
      setShowSuccess(true);
      setMessage("");
    }
  }, [state]);

  if (showSuccess) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
              Danke für dein Feedback!
            </h2>
            <p className="max-w-md text-sm text-zinc-500 dark:text-zinc-400">
              Deine Rückmeldung wurde gespeichert und hilft dabei, Votify weiter
              zu verbessern.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => setShowSuccess(false)}
          >
            Weiteres Feedback senden
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Rückmeldung senden</CardTitle>
        <CardDescription>
          Hilf uns, Fehler zu beheben und neue Ideen umzusetzen.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="flex flex-col gap-5">
          <input type="hidden" name="category" value={category} />

          <div className="grid gap-3 sm:grid-cols-3">
            {CATEGORIES.map(({ value, label, description, icon: Icon }) => {
              const active = category === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => setCategory(value)}
                  disabled={disabled || isPending}
                  className={cn(
                    "flex flex-col items-start gap-1.5 rounded-2xl border p-4 text-left transition cursor-pointer",
                    active
                      ? "border-violet-500 bg-violet-50/70 ring-2 ring-violet-500/20 dark:border-violet-400 dark:bg-violet-950/40"
                      : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900",
                  )}
                >
                  <Icon
                    className={cn(
                      "h-5 w-5",
                      active
                        ? "text-violet-600 dark:text-violet-400"
                        : "text-zinc-500 dark:text-zinc-400",
                    )}
                  />
                  <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    {label}
                  </span>
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">
                    {description}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="feedback-message"
              className="text-sm font-medium text-zinc-800 dark:text-zinc-200"
            >
              Nachricht
            </label>
            <textarea
              id="feedback-message"
              name="message"
              rows={5}
              minLength={10}
              maxLength={4000}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              disabled={disabled || isPending}
              placeholder="Beschreibe dein Anliegen möglichst genau (mindestens 10 Zeichen)..."
              className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 transition focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20 disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
            />
            <div className="flex justify-between text-xs text-zinc-400">
              <span>Mindestens 10 Zeichen</span>
              <span className="tabular-nums">{message.trim().length}/4000</span>
            </div>
          </div>

          {state.error && (
            <p
              role="alert"
              className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-600 dark:bg-rose-950/40 dark:text-rose-400"
            >
              {state.error}
            </p>
          )}

          <div className="flex justify-end">
            <Button
              type="submit"
              size="lg"
              disabled={disabled || isPending || message.trim().length < 10}
            >
              <Send className="h-4 w-4" />
              <span>{isPending ? "Wird gesendet..." : "Feedback absenden"}</span>
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
