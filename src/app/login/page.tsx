import { redirect } from "next/navigation";
import { PasswordForm } from "@/components/PasswordForm";
import { adminPassword, isAdmin } from "@/lib/auth";
import { login } from "../actions";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  if (await isAdmin()) redirect(next && next.startsWith("/") ? next : "/");
  const configured = Boolean(adminPassword());
  const devDefault = !process.env.ADMIN_PASSWORD && configured;

  return (
    <main className="grid min-h-dvh place-items-center bg-gradient-to-b from-stone-50 to-white px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <h1 className="text-xl font-semibold tracking-tight">Sign in to edit</h1>
          <p className="mt-1 text-sm text-stone-500">Enter the editor password.</p>
        </div>
        <div className="menu-surface p-5">
          {configured ? (
            <PasswordForm action={login} hidden={{ next: next ?? "/" }} submitLabel="Sign in" />
          ) : (
            <p className="text-sm text-stone-600">
              Set the <code className="rounded bg-stone-100 px-1">ADMIN_PASSWORD</code> environment variable to enable editing.
            </p>
          )}
        </div>
        {devDefault ? (
          <p className="mt-4 text-center text-xs text-stone-400">
            Local development: the password is <code>admin</code> until ADMIN_PASSWORD is set.
          </p>
        ) : null}
      </div>
    </main>
  );
}
