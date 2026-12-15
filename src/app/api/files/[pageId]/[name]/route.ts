import { NextResponse } from "next/server";
import { canView, getPage, isValidId } from "@/lib/pages";
import { readFile } from "@/lib/storage";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ pageId: string; name: string }> },
) {
  const { pageId, name } = await params;
  if (!isValidId(pageId) || !/^[\w-]+\.[a-z0-9]{2,5}$/i.test(name)) {
    return new NextResponse("Not found", { status: 404 });
  }
  const page = await getPage(pageId);
  if (!page) return new NextResponse("Not found", { status: 404 });
  if (!(await canView(page))) return new NextResponse("Locked", { status: 403 });

  const file = await readFile(`files/${pageId}/${name}`);
  if (!file) return new NextResponse("Not found", { status: 404 });

  return new NextResponse(file.body as BodyInit, {
    headers: {
      "Content-Type": file.contentType,
      // Files are immutable (random names), but must stay private.
      "Cache-Control": page.passwordHash
        ? "private, max-age=31536000, immutable"
        : "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox",
    },
  });
}
