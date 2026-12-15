import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-4 text-center">
      <div>
        <p className="text-sm font-medium text-indigo-600">404</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Page not found</h1>
        <p className="mt-2 text-stone-500">It may have been deleted, or the link is wrong.</p>
        <Link href="/" className="btn btn-primary mt-6">
          Back to all pages
        </Link>
      </div>
    </main>
  );
}
