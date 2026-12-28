import { CSSProperties } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getProperties } from "@/lib/properties";
import { PropertyCard } from "../PropertyCard";

export async function PremierHouses() {
  // The same source as the lists, so a home the agent called "not free" leaves this row too.
  const list = (await getProperties()).slice(0, 6);
  return (
    <section className="section wrap">
      <div style={prStyles.head}>
        <div>
          <p className="eyebrow">
            Our portfolio
          </p>
          <h2 className="h-section" style={{ fontSize: 34 }}>
            Explore our premier houses
          </h2>
          <p className="lead" style={{ marginTop: 12 }}>
            Six of the sample homes. Open one for photos, the map, a mortgage calculator and a
            viewing request.
          </p>
        </div>
        <div style={{ flexShrink: 0 }}>
          <Link href="/properties" className="btn btn-primary btn-pill">
            See All Properties
            <ArrowUpRight size={16} />
          </Link>
        </div>
      </div>
      <div className="premier-grid" style={prStyles.grid}>
        {list.map((p) => (
          <PropertyCard key={p.id} p={p} />
        ))}
      </div>
    </section>
  );
}

const prStyles: Record<string, CSSProperties> = {
  head: { display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 24, marginBottom: 36, flexWrap: "wrap" },
  grid: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 24 },
};
