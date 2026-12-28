import { CSSProperties } from "react";
import { homeStats } from "@/lib/data";
import { getProperties } from "@/lib/properties";

export async function StatsBand() {
  const stats = homeStats(await getProperties());
  return (
    <section style={statStyles.band}>
      <div className="wrap stat-row" style={statStyles.row}>
        {stats.map((s, i) => (
          <div
            key={s.label}
            className="stat-cell"
            style={{ ...statStyles.cell, borderLeft: i ? "1px solid var(--border)" : "none" }}
          >
            <div style={statStyles.num}>
              {s.value.toLocaleString("en-US")}
            </div>
            <div className="t-meta">{s.label}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

const statStyles: Record<string, CSSProperties> = {
  band: { background: "var(--bg)", borderTop: "1px solid var(--border)", borderBottom: "1px solid var(--border)", padding: "44px 0" },
  row: { display: "grid", gridTemplateColumns: "repeat(4, 1fr)" },
  cell: { textAlign: "center", padding: "8px 16px" },
  num: { fontFamily: "var(--font-display)", fontSize: 44, fontWeight: 600, letterSpacing: "-0.02em", color: "var(--fg1)", marginBottom: 4 },
};
