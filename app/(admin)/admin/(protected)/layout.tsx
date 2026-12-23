import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { checkAdmin } from "@/lib/supabase/admin";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminNotice } from "@/components/admin/AdminNotice";

export const metadata = { title: "Tner Admin", robots: { index: false } };

// Admin always renders fresh (live leads + listings), never statically cached.
export const dynamic = "force-dynamic";

// Guards every page under /admin (except /admin/login): redirects to login when
// there's no signed-in user, and refuses a signed-in user who is not an admin. Shows a friendly notice if Supabase isn't set up.
export default async function ProtectedAdminLayout({ children }: { children: React.ReactNode }) {
  if (!isSupabaseConfigured()) return <AdminNotice />;

  // Signed in is not enough: the account must be in public.admins (see lib/supabase/admin.ts).
  const admin = await checkAdmin();
  if (!admin.ok && admin.reason === "signed-out") redirect("/admin/login");
  if (!admin.ok) {
    return (
      <main style={{ padding: "4rem 1.5rem", maxWidth: 560, margin: "0 auto" }}>
        <h1>This account is not an admin</h1>
        <p>You are signed in, but this account has no admin rights. Ask the site owner to add it.</p>
      </main>
    );
  }

  return <AdminShell email={admin.email}>{children}</AdminShell>;
}
