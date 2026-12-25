import { CSSProperties } from "react";
import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import { CONCEPT_NOTE, SAMPLE_EMAIL, SAMPLE_PHONE } from "@/lib/site";

export function Footer() {
  return (
    <footer style={ftStyles.foot}>
      <div style={ftStyles.top}>
        <h2 style={ftStyles.bigHead}>
          Find the Place You&apos;ll
          <br />
          Call <span style={{ fontStyle: "italic", color: "var(--accent)" }}>Home</span>
        </h2>
        <div style={ftStyles.contactCol}>
          <div style={ftStyles.cRow}>
            <MapPin size={18} />
            <span>Yerevan, Armenia</span>
          </div>
          <div style={ftStyles.cRow}>
            <Phone size={18} />
            <span>{SAMPLE_PHONE}</span>
          </div>
          <div style={ftStyles.cRow}>
            <Mail size={18} />
            <span>{SAMPLE_EMAIL}</span>
          </div>
        </div>
      </div>
      <div style={ftStyles.midline} />
      <div style={ftStyles.navRow}>
        <div style={ftStyles.navGroup}>
          <Link href="/" style={ftStyles.link}>Home</Link>
          <Link href="/about" style={ftStyles.link}>About</Link>
          <Link href="/properties" style={ftStyles.link}>Properties</Link>
          <Link href="/rent" style={ftStyles.link}>For Rent</Link>
        </div>
        <Link href="/" style={ftStyles.logo}>
          Tner<span style={ftStyles.dot} />
        </Link>
        <div style={ftStyles.navGroup}>
          <Link href="/locations" style={ftStyles.link}>Neighbourhoods</Link>
          <Link href="/agents" style={ftStyles.link}>Our Team</Link>
          <Link href="/insights" style={ftStyles.link}>Insights</Link>
          <Link href="/contact" style={ftStyles.link}>Contact</Link>
        </div>
      </div>
      <div className="foot-base" style={ftStyles.base}>
        <span style={ftStyles.note}>{CONCEPT_NOTE}</span>
        <span style={{ display: "flex", gap: 24 }}>
          <Link href="/terms" style={ftStyles.baseLink}>Terms &amp; Conditions</Link>
          <Link href="/privacy" style={ftStyles.baseLink}>Privacy Policy</Link>
        </span>
      </div>
    </footer>
  );
}

const ftStyles: Record<string, CSSProperties> = {
  foot: { background: "var(--charcoal)", color: "var(--on-charcoal)", marginTop: 0 },
  top: { maxWidth: "var(--content-max)", margin: "0 auto", padding: "72px 32px 48px", display: "flex", flexWrap: "wrap", gap: 40, justifyContent: "space-between", alignItems: "flex-start" },
  bigHead: { fontFamily: "var(--font-display)", fontWeight: 600, fontSize: "clamp(30px, 4vw, 46px)", lineHeight: 1.15, letterSpacing: "-0.02em", margin: 0 },
  contactCol: { display: "flex", flexDirection: "column", gap: 16, fontSize: 14.5, color: "var(--on-charcoal-2)" },
  cRow: { display: "flex", gap: 12, alignItems: "flex-start", lineHeight: 1.5 },
  midline: { maxWidth: "var(--content-max)", height: 1, margin: "0 auto", background: "rgba(255,255,255,0.1)" },
  navRow: { maxWidth: "var(--content-max)", margin: "0 auto", padding: "28px 32px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 24, flexWrap: "wrap" },
  navGroup: { display: "flex", gap: 28, flexWrap: "wrap" },
  logo: { fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 22, color: "#fff", display: "flex", alignItems: "baseline", gap: 3, textDecoration: "none" },
  dot: { width: 6, height: 6, borderRadius: 999, background: "var(--accent)", alignSelf: "flex-end", marginBottom: 5 },
  link: { fontSize: 14, color: "var(--on-charcoal-2)", textDecoration: "none", transition: "color 200ms var(--ease)" },
  base: { maxWidth: "var(--content-max)", margin: "0 auto", padding: "20px 32px", borderTop: "1px solid rgba(255,255,255,0.1)", display: "flex", justifyContent: "space-between", fontSize: 13, color: "var(--on-charcoal-2)", flexWrap: "wrap", gap: 12 },
  note: { color: "var(--on-charcoal)", maxWidth: 640, lineHeight: 1.5 },
  baseLink: { color: "var(--on-charcoal-2)", textDecoration: "none" },
};
