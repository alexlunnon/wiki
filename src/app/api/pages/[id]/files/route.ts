import { NextResponse } from "next/server";
import { nanoid } from "nanoid";
import { isAdmin } from "@/lib/auth";
import { getPage } from "@/lib/pages";
import { writeFile } from "@/lib/storage";

const TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/svg+xml": "svg",
};

const MAX_BYTES = 4.5 * 1024 * 1024; // Vercel's request body limit

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const { id } = await params;
  const page = await getPage(id);
  if (!page) return NextResponse.json({ error: "Page not found" }, { status: 404 });

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No file" }, { status: 400 });
  const ext = TYPES[file.type];
  if (!ext) return NextResponse.json({ error: "Only images can be uploaded" }, { status: 415 });
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "Images must be under 4.5 MB" }, { status: 413 });
  }

  const name = `${nanoid(16).replace(/[^\w-]/g, "")}.${ext}`;
  await writeFile(`files/${id}/${name}`, Buffer.from(await file.arrayBuffer()), file.type);
  return NextResponse.json({ url: `/api/files/${id}/${name}` });
}
