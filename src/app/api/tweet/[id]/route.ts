import { NextResponse } from "next/server";
import { getTweet } from "react-tweet/api";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d{1,30}$/.test(id)) {
    return NextResponse.json({ error: "Bad id" }, { status: 400 });
  }
  try {
    const tweet = await getTweet(id);
    return NextResponse.json(
      { data: tweet ?? null },
      { status: tweet ? 200 : 404, headers: { "Cache-Control": "public, s-maxage=3600" } },
    );
  } catch {
    return NextResponse.json({ error: "Could not load post" }, { status: 502 });
  }
}
