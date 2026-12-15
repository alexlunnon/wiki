import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/auth";
import { applyPageSave, isValidId, type SavePayload } from "@/lib/pages";

/**
 * Saves go through a plain route rather than a Server Action: Server Action
 * ids change with every deploy, so an editor left open across a deploy
 * couldn't save. A URL keeps working.
 */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return NextResponse.json({ error: "You've been signed out. Sign in again to save." }, { status: 401 });
  const { id } = await params;
  if (!isValidId(id)) return NextResponse.json({ error: "Page not found" }, { status: 404 });
  let data: SavePayload;
  try {
    data = (await req.json()) as SavePayload;
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  try {
    const result = await applyPageSave(id, data);
    revalidatePath(`/p/${id}`);
    revalidatePath("/");
    return NextResponse.json(result);
  } catch (e) {
    const msg = (e as Error).message;
    return NextResponse.json({ error: msg }, { status: msg === "Page not found" ? 404 : 400 });
  }
}
