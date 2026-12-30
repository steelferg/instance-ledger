import { NextResponse } from "next/server";
import { getSession, setSession } from "@/lib/session";
export async function POST() { const s = await getSession(); s.demo = !s.demo; await setSession(s); return NextResponse.json({ demo: s.demo }); }
