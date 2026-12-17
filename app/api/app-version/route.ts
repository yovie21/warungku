import { NextResponse } from "next/server";

export const dynamic = "force-static";

export async function GET() {
  return NextResponse.json({
    version: process.env.WARUNGKU_APP_VERSION ?? "1.0.5",
    build: Number(process.env.WARUNGKU_APP_BUILD ?? "6"),
    apkUrl: "https://warungku-brown.vercel.app/updates/warungku-arm64.apk",
  });
}
