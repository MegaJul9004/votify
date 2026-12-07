"use client";

import { useActionState } from "react";
import { signIn, type AuthActionState } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

interface LoginFormProps {
  nextPath: string;
  initialError?: string;
  disabled?: boolean;
}

const initialState: AuthActionState = {};

export function LoginForm({
  nextPath,
  initialError,
  disabled = false,
}: LoginFormProps) {
  const [state, formAction, isPending] = useActionState(signIn, initialState);
  const errorMessage = state.error ?? initialError;

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={nextPath} />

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
        placeholder="••••••••"
        autoComplete="current-password"
        required
        disabled={disabled || isPending}
      />

      {errorMessage && (
        <p
          role="alert"
          className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-600 dark:bg-rose-950/50 dark:text-rose-400"
        >
          {errorMessage}
        </p>
      )}

      <Button
        type="submit"
        size="lg"
        fullWidth
        disabled={disabled || isPending}
      >
        {isPending ? "Wird angemeldet..." : "Mit E-Mail anmelden"}
      </Button>
    </form>
  );
}
