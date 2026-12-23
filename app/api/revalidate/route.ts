import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { checkAdmin } from "@/lib/supabase/admin";

// Called by the admin after creating/editing/deleting a listing, so the public
// (ISR-cached) pages refresh immediately instead of waiting for the 5-min window.
// Auth-gated: only an admin (public.admins) can trigger it.
export async function POST() {
  console.log("[api/revalidate] POST start");
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  // Admin only (security audit 2026-12-11), not just any signed-in account.
  const admin = await checkAdmin();
  if (!admin.ok) {
    console.log("[api/revalidate] POST end — " + admin.reason);
    return NextResponse.json({ error: admin.reason === "signed-out" ? "Unauthorized" : "Forbidden" }, { status: admin.reason === "signed-out" ? 401 : 403 });
  }

  revalidatePath("/");
  revalidatePath("/properties");
  revalidatePath("/rent");
  revalidatePath("/properties/[id]", "page");

  console.log("[api/revalidate] POST end — revalidated public property paths");
  return NextResponse.json({ ok: true });
}
