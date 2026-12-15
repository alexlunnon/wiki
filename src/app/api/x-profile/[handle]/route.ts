import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { getXProfile } from "@/lib/xprofile";

export async function GET(_req: Request, { params }: { params: Promise<{ handle: string }> }) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const { handle } = await params;
  if (!/^[A-Za-z0-9_]{1,15}$/.test(handle)) return NextResponse.json({ error: "Bad handle" }, { status: 400 });
  return NextResponse.json(await getXProfile(handle));
}
