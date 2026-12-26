"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { listingSchema } from "@/lib/validation";

// Ladder 6: every listing write goes through here. Three walls, in order:
// 1. who is calling (getClaims verifies the JWT, it does not just trust the cookie),
// 2. are they staff (public.is_admin(), the same check the RLS policies use),
// 3. is the input valid (zod, field errors back to the form).
// The write itself uses the USER's client, so RLS still guards it: if 1 or 2 had a
// bug, the database would still refuse. A Server Action is a public POST endpoint;
// the page that renders the form is not a security boundary.

export type ActionState = { ok: boolean; error?: string; fieldErrors?: Record<string, string[] | undefined>; savedAt?: number };
const DEFAULT_IMG = "https://images.unsplash.com/photo-1798110596006-66b13f20c04d?auto=format&fit=crop&w=900&q=80";

async function staffClient() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return { supabase, refusal: "Unauthorized: please sign in again." };
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (isAdmin !== true) return { supabase, refusal: "Not allowed: your account is not staff." };
  return { supabase, refusal: null };
}

function refreshPublicPages() {
  revalidatePath("/");
  revalidatePath("/properties");
  revalidatePath("/rent");
  revalidatePath("/properties/[id]", "page");
}

export async function saveListing(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { supabase, refusal } = await staffClient();
  if (refusal) return { ok: false, error: refusal };

  const parsed = listingSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: "Please fix the marked fields.", fieldErrors: parsed.error.flatten().fieldErrors };

  const { id, img, ...rest } = parsed.data;
  const row = { ...rest, img: img || DEFAULT_IMG, gallery: img ? [img] : [] };
  // .select("id") makes a silent RLS refusal visible: an UPDATE that RLS filters out
  // is not an error in Postgres, it just touches 0 rows.
  const res = id
    ? await supabase.from("properties").update(row).eq("id", id).select("id")
    : await supabase.from("properties").insert(row).select("id");
  if (res.error) return { ok: false, error: "Could not save the listing." };
  if (!res.data?.length) return { ok: false, error: "Not allowed: nothing was saved." };

  refreshPublicPages();
  return { ok: true, savedAt: Date.now() };
}

export async function deleteListing(id: number): Promise<ActionState> {
  const { supabase, refusal } = await staffClient();
  if (refusal) return { ok: false, error: refusal };
  if (!Number.isInteger(id) || id <= 0) return { ok: false, error: "Bad id." };
  const res = await supabase.from("properties").delete().eq("id", id).select("id");
  if (res.error) return { ok: false, error: "Could not delete the listing." };
  if (!res.data?.length) return { ok: false, error: "Not allowed: nothing was deleted." };
  refreshPublicPages();
  return { ok: true };
}
