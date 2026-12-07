"use client";

import { useActionState } from "react";
import { signUp, type AuthActionState } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

interface RegisterFormProps {
  disabled?: boolean;
}

const initialState: AuthActionState = {};

export function RegisterForm({ disabled = false }: RegisterFormProps) {
  const [state, formAction, isPending] = useActionState(signUp, initialState);

  if (state.successMessage) {
    return (
      <div
        role="status"
        className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200"
      >
        <p className="font-semibold">Fast geschafft!</p>
        <p className="mt-1 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
          {state.successMessage}
        </p>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <Input
        name="username"
        type="text"
        label="Benutzername"
        placeholder="z. B. doener_fan"
        hint="3–20 Zeichen (Buchstaben, Zahlen, Unterstriche)"
        pattern="^[a-zA-Z0-9_]{3,20}$"
        minLength={3}
        maxLength={20}
        autoComplete="username"
        required
        disabled={disabled || isPending}
      />

      <Input
        name="email"
        type="email"
        label="E-Mail-Adresse"
        placeholder="du@beispiel.de"
        autoComplete="email"
        required
        disabled={disabled || isPending}
      />

      <Input
        name="password"
        type="password"
        label="Passwort"
        placeholder="Mindestens 6 Zeichen"
        minLength={6}
        autoComplete="new-password"
        required
        disabled={disabled || isPending}
      />

      {state.error && (
        <p
          role="alert"
          className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-600 dark:bg-rose-950/50 dark:text-rose-400"
        >
          {state.error}
        </p>
      )}

      <Button
        type="submit"
        size="lg"
        fullWidth
        disabled={disabled || isPending}
      >
        {isPending ? "Konto wird erstellt..." : "Konto erstellen"}
      </Button>
    </form>
  );
}
