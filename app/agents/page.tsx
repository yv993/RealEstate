import { CSSProperties } from "react";
import Image from "next/image";
import { Phone, Mail } from "lucide-react";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { PageHero } from "@/components/PageHero";
import { AGENTS } from "@/lib/agents";
import { sceneUrl } from "@/lib/scenes";
import { PLAIN } from "@/lib/image";

export const metadata = {
  title: "Our Team — Tner",
  description: "Sample team page of Tner, a concept real-estate website. The names are made up and the photos are stock photos.",
};

export default function AgentsPage() {
  return (
    <>
      <Nav />
      <PageHero
        eyebrow="The people"
        title="Our Team"
        sub="Sample profiles for a concept site: the names are made up and the photos are stock photos."
        img={sceneUrl("city")}
      />
      <div className="section wrap">
        <div className="agents-grid" style={grid}>
          {AGENTS.map((a) => (
            <div key={a.slug} className="agent-card" style={card}>
              <div style={imgWrap}>
                <Image src={a.img} alt={a.name} fill sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 33vw" placeholder={PLAIN} className="agent-img" style={{ objectFit: "cover" }} />
              </div>
              <div style={{ padding: "18px 20px 20px" }}>
                <div style={{ fontSize: 18, fontWeight: 600 }}>{a.name}</div>
                <div className="t-meta" style={{ marginBottom: 12 }}>{a.role}</div>
                <div style={langRow}>
                  {a.languages.map((l) => (
                    <span key={l} style={lang}>{l}</span>
                  ))}
                </div>
                <div style={contactRow}>
                  <span style={contactLink}>
                    <Phone size={15} aria-hidden />
                    {a.phone}
                  </span>
                  <span style={contactLink}>
                    <Mail size={15} aria-hidden />
                    {a.email}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
      <Footer />
    </>
  );
}

const grid: CSSProperties = { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 24 };
const card: CSSProperties = { background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-card)", overflow: "hidden", boxShadow: "var(--shadow-sm)" };
const imgWrap: CSSProperties = { position: "relative", aspectRatio: "4 / 3", background: "var(--border)" };
const langRow: CSSProperties = { display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 16 };
const lang: CSSProperties = { fontSize: 12, fontWeight: 500, padding: "3px 10px", borderRadius: 999, background: "var(--accent-tint)", color: "var(--accent-hover)" };
const contactRow: CSSProperties = { display: "flex", flexDirection: "column", gap: 8, paddingTop: 14, borderTop: "1px solid var(--border)" };
const contactLink: CSSProperties = { display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, color: "var(--fg2)" };
