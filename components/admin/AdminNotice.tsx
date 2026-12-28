import Link from "next/link";
import { Lock } from "lucide-react";

// Shown while the staff area is not connected (no Supabase keys: see SETUP.md), so /admin never crashes.
// Visitors can open this page too, so it says only what they need to know.
export function AdminNotice() {
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 32, background: "var(--bg)" }}>
      <div style={{ maxWidth: 480, textAlign: "center" }}>
        <span style={{ width: 56, height: 56, borderRadius: 14, background: "var(--accent-tint)", color: "var(--accent)", display: "inline-grid", placeItems: "center", marginBottom: 18 }}>
          <Lock size={24} aria-hidden />
        </span>
        <h1 className="h-section" style={{ fontSize: 26, marginBottom: 10 }}>
          This page is for Tner staff
        </h1>
        <p className="lead" style={{ margin: "0 auto 20px" }}>
          Staff sign-in is closed at the moment. The homes and all other pages work as usual.
        </p>
        <Link href="/" className="btn btn-outline btn-pill">
          Back to site
        </Link>
      </div>
    </div>
  );
}
