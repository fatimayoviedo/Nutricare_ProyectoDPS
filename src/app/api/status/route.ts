import { NextResponse } from "next/server";
import { demoModeEnabled, isFirebaseConfigured } from "@/lib/firebase/config";

export function GET() {
  const dataMode = isFirebaseConfigured ? "firestore" : demoModeEnabled ? "demo" : "unconfigured";
  const ready = dataMode !== "unconfigured";
  return NextResponse.json(
    { service: "NutriCare Web", status: ready ? "ok" : "unavailable", dataMode },
    { status: ready ? 200 : 503 },
  );
}
