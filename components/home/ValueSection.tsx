import { CSSProperties } from "react";
import Link from "next/link";
import Image from "next/image";
import { KeyRound, MapPin, ArrowUpRight } from "lucide-react";
import { IMG, homeStats } from "@/lib/data";
import { getProperties } from "@/lib/properties";
import { SCENES, sceneUrl } from "@/lib/scenes";
import { Price } from "../Price";
import { Reveal } from "../motion/Reveal";
import { PointerParallax } from "../motion/PointerParallax";
import { BLUR_DATA_URL } from "@/lib/image";

export async function ValueSection() {
  const homes = await getProperties();
  const towns = homeStats(homes)[1].value;
  const salePrices = homes.filter((h) => h.listingType === "sale").map((h) => h.price);
  const fromPrice = salePrices.length ? Math.min(...salePrices) : null;
  return (
    <section className="section wrap">
      <div style={valStyles.headRow}>
        <Reveal as="h2" className="h-section" style={{ fontSize: 34, maxWidth: 520 }} x={-28}>
          The right home in Armenia is closer than you think.
        </Reveal>
        <Reveal delay={0.1} style={valStyles.headRight} x={28}>
          <span style={valStyles.headIcon} aria-hidden>
            <KeyRound size={18} />
          </span>
          <p className="t-meta" style={{ margin: 0, maxWidth: 240 }}>
            Apartments, houses, villas and estates, to buy or to rent, on one map.
          </p>
        </Reveal>
      </div>

      <div className="val-grid" style={valStyles.grid}>
        <Reveal className="val-big" style={valStyles.bigImgWrap} x={-26}>
          <PointerParallax strength={8} scale={1.06} style={{ position: "absolute", inset: 0 }}>
            <Image src={sceneUrl("villa", 1000)} alt={SCENES.villa.alt} fill sizes="(max-width: 1023px) 100vw, 40vw" placeholder="blur" blurDataURL={BLUR_DATA_URL} style={valStyles.bigImg} />
          </PointerParallax>
          <div style={valStyles.pill}>
            <span style={valStyles.pillIcon} aria-hidden>
              <MapPin size={15} />
            </span>
            Homes in {towns} towns and cities
          </div>
        </Reveal>

        <Reveal delay={0.1} style={valStyles.smallCard}>
          <h3 style={valStyles.smallHead}>Big things can happen in small spaces.</h3>
          <p className="t-meta" style={{ margin: 0 }}>
            With thoughtful design and smart organization, you can maximize every inch — making room for creativity.
          </p>
          <Link href="/properties" className="btn btn-outline btn-pill" style={{ marginTop: 18, alignSelf: "flex-start" }}>
            Details
          </Link>
        </Reveal>

        <Reveal delay={0.2} style={valStyles.priceCard} x={26}>
          <div style={{ position: "relative", width: "100%", height: 150 }}>
            <Image src={IMG("1760290015028-30961439b717", 700)} alt="Stone cottage with wooden shutters" fill sizes="(max-width: 1023px) 100vw, 25vw" placeholder="blur" blurDataURL={BLUR_DATA_URL} style={{ objectFit: "cover" }} />
          </div>
          <div style={{ padding: "16px 18px 18px" }}>
            <span className="t-label" style={{ color: "var(--fg2)" }}>Homes to buy from</span>
            <div style={{ fontSize: 24, fontWeight: 700, letterSpacing: "-0.02em", margin: "2px 0 14px" }}>{fromPrice ? <Price usd={fromPrice} /> : "See the list"}</div>
            <Link href="/properties" className="btn btn-primary btn-pill">
              Explore Properties
              <ArrowUpRight size={16} />
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

const valStyles: Record<string, CSSProperties> = {
  headRow: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 30, marginBottom: 34, flexWrap: "wrap" },
  headRight: { display: "flex", alignItems: "center", gap: 14 },
  headIcon: { width: 48, height: 48, borderRadius: 999, background: "var(--charcoal)", color: "#fff", display: "grid", placeItems: "center", flexShrink: 0 },
  grid: { display: "grid", gridTemplateColumns: "1.5fr 1fr 1fr", gap: 20, alignItems: "stretch" },
  bigImgWrap: { position: "relative", borderRadius: "var(--radius-card)", overflow: "hidden", minHeight: 340 },
  bigImg: { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" },
  // The pill stays white in dark mode (it lies on a photo), so its text stays dark too.
  pill: { position: "absolute", left: 16, bottom: 16, display: "flex", alignItems: "center", gap: 10, background: "rgba(255,255,255,0.92)", borderRadius: 999, padding: "6px 14px 6px 6px", backdropFilter: "blur(6px)", fontSize: 12.5, fontWeight: 600, color: "#1A1A1A" },
  pillIcon: { width: 30, height: 30, borderRadius: 999, background: "var(--accent)", color: "#fff", display: "grid", placeItems: "center" },
  smallCard: { background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-card)", padding: 22, display: "flex", flexDirection: "column" },
  smallHead: { fontSize: 19, fontWeight: 600, letterSpacing: "-0.01em", margin: "0 0 12px", fontFamily: "var(--font-display)" },
  priceCard: { background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-card)", overflow: "hidden", display: "flex", flexDirection: "column" },
  priceImg: { width: "100%", height: 150, objectFit: "cover" },
};
