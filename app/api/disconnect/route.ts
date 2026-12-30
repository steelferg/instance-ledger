import { NextResponse } from "next/server";
import { clearSession } from "@/lib/session";
/** Disconnect + delete: the encrypted cookie is the only store, so clearing it deletes tokens and profile. */
export async function POST() { await clearSession(); return NextResponse.json({ ok: true }); }
