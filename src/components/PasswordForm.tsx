"use client";

import { useActionState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import type { FormState } from "@/app/actions";

export function PasswordForm({
  action,
  hidden,
  placeholder = "Password",
  submitLabel = "Continue",
}: {
  action: (prev: FormState, form: FormData) => Promise<FormState>;
  hidden?: Record<string, string>;
  placeholder?: string;
  submitLabel?: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="space-y-3">
      {Object.entries(hidden ?? {}).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <input
        className="input h-11"
        type="password"
        name="password"
        placeholder={placeholder}
        autoFocus
        autoComplete="current-password"
        required
      />
      {state?.error ? <p className="text-sm text-red-600">{state.error}</p> : null}
      <button className="btn btn-primary h-11 w-full justify-center" disabled={pending}>
        {pending ? <Loader2 className="size-4 animate-spin" /> : null}
        {submitLabel}
        {!pending ? <ArrowRight className="size-4" /> : null}
      </button>
    </form>
  );
}
