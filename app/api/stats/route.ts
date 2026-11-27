import { NextResponse } from "next/server";
import { getStats } from "@/lib/db";
import { loadProfile } from "@/lib/profile";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const profile = await loadProfile();
    return NextResponse.json(getStats(profile.scoring.threshold));
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Gagal membaca statistik" },
      { status: 500 },
    );
  }
}
