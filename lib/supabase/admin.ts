import { createSupabaseServerClient } from "./server";

// ADMIN CHECK (security audit 2026-12-11, finding 2): "signed in" is not "admin".
// Supabase sign-ups may be open, so any stranger can hold a session. Every admin
// page and admin API route asks the database's is_admin() (added by
// supabase/migrations/20261214000000_admin_only.sql), which reads the
// public.admins table that no browser can read or write.
//
// Fails CLOSED: if is_admin() is missing (migration not applied yet) or errors,
// the answer is "not admin". So apply the migration BEFORE deploying this code,
// or the real admin is locked out too.
export type AdminCheck =
  | { ok: true; email: string }
  | { ok: false; reason: "signed-out" | "not-admin" };

export async function checkAdmin(): Promise<AdminCheck> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, reason: "signed-out" };
  const { data, error } = await supabase.rpc("is_admin");
  if (error || data !== true) return { ok: false, reason: "not-admin" };
  return { ok: true, email: user.email ?? "admin" };
}
