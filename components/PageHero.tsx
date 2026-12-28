import { CSSProperties } from "react";
import Image from "next/image";
import { PLAIN } from "@/lib/image";

type PageHeroProps = {
  eyebrow: string;
  title: string;
  sub?: string;
  img: string;
};

export function PageHero({ eyebrow, title, sub, img }: PageHeroProps) {
  return (
    <section style={phStyles.wrap}>
      <div style={phStyles.bgWrap}>
        <Image src={img} alt="" fill priority sizes="100vw" placeholder={PLAIN} style={phStyles.bg} />
      </div>
      <div style={phStyles.scrim} />
      <div className="wrap" style={phStyles.content}>
        <p className="eyebrow" style={{ color: "#fff" }}>
          {eyebrow}
        </p>
        <h1 className="h-hero" style={phStyles.title}>
          {title}
        </h1>
        {sub && (
          <p style={phStyles.sub}>
            {sub}
          </p>
        )}
      </div>
    </section>
  );
}

const phStyles: Record<string, CSSProperties> = {
  wrap: { position: "relative", overflow: "hidden", paddingTop: 150, paddingBottom: 70 },
  bgWrap: { position: "absolute", inset: 0, zIndex: 0 },
  bg: { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" },
  scrim: { position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(15,18,14,0.62), rgba(15,18,14,0.74))" },
  content: { position: "relative", zIndex: 2, textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center" },
  title: { color: "#fff", fontSize: "clamp(38px, 5vw, 56px)" },
  sub: { color: "rgba(255,255,255,0.85)", fontSize: 17, marginTop: 16, maxWidth: 560 },
};
