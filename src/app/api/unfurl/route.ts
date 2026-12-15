import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { unfurl } from "@/lib/unfurl";

export async function GET(req: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const url = new URL(req.url).searchParams.get("url") ?? "";
  try {
    return NextResponse.json(await unfurl(url));
  } catch {
    return NextResponse.json(
      { title: null, description: null, image: null, siteName: null, favicon: null },
      { status: 200 },
    );
  }
}
