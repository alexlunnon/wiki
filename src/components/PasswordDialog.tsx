"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Lock, LockOpen, X } from "lucide-react";
import { setPagePassword } from "@/app/actions";

export function PasswordDialog({
  pageId,
  locked,
  onClose,
}: {
  pageId: string;
  locked: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const apply = (value: string | null) =>
    start(async () => {
      try {
        await setPagePassword(pageId, value);
        router.refresh();
        onClose();
      } catch (e) {
        setError((e as Error).message);
      }
    });

  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-stone-900/30 p-4 backdrop-blur-sm" onMouseDown={onClose}>
      <div className="menu-surface w-full max-w-md p-6" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between">
          <div className="grid size-10 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
            {locked ? <Lock className="size-5" /> : <LockOpen className="size-5" />}
          </div>
          <button className="tb-btn" onClick={onClose} aria-label="Close">
            <X className="size-4" />
          </button>
        </div>
        <h2 className="mt-4 text-lg font-semibold tracking-tight">
          {locked ? "This page is password protected" : "Password protect this page"}
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-stone-500">
          {locked
            ? "Visitors need the password to read it, and it's hidden from the home page. Set a new password to sign everyone out, or remove it to make the page public."
            : "Anyone with the link will need this password to read the page and its images. You can still edit it while signed in."}
        </p>
        <form
          className="mt-5 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (pw.length < 4) return setError("Use at least 4 characters.");
            apply(pw);
          }}
        >
          <div className="relative">
            <input
              className="input h-11 pr-16"
              type={show ? "text" : "password"}
              placeholder={locked ? "New password" : "Choose a password"}
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              autoFocus
              autoComplete="new-password"
            />
            <button
              type="button"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-xs text-stone-500 hover:bg-stone-100"
              onClick={() => setShow((s) => !s)}
            >
              {show ? "Hide" : "Show"}
            </button>
          </div>
          {error ? <p className="text-sm text-red-600">{error}</p> : null}
          <div className="flex gap-2 pt-1">
            {locked ? (
              <button type="button" className="btn btn-outline flex-1 justify-center" disabled={pending} onClick={() => apply(null)}>
                <LockOpen className="size-4" /> Remove password
              </button>
            ) : null}
            <button type="submit" className="btn btn-accent flex-1 justify-center" disabled={pending}>
              {pending ? <Loader2 className="size-4 animate-spin" /> : <Lock className="size-4" />}
              {locked ? "Change password" : "Lock page"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
