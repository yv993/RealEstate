"use client";

import { useState, CSSProperties } from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronDown } from "lucide-react";
import { FAQS, IMG } from "@/lib/data";
import { PLAIN } from "@/lib/image";

function FaqItem({
  item,
  open,
  onToggle,
  withImg,
}: {
  item: { q: string; a: string };
  open: boolean;
  onToggle: () => void;
  withImg?: boolean;
}) {
  return (
    <div style={{ ...faqStyles.item, ...(open ? faqStyles.itemOpen : {}) }}>
      <button style={faqStyles.q} onClick={onToggle} aria-expanded={open}>
        <span style={{ fontWeight: open ? 600 : 500, fontSize: 16 }}>{item.q}</span>
        <span style={{ ...faqStyles.chev, transform: open ? "rotate(180deg)" : "none" }}>
          <ChevronDown size={18} />
        </span>
      </button>
      <div
        className="unfold"
        data-open={open}
        inert={!open}
      >
        <div className="unfold-in">
        <div style={faqStyles.bodyInner}>
          <p className="t-meta" style={{ margin: 0, flex: 1, lineHeight: 1.65 }}>
            {item.a}
          </p>
          {withImg && (
            <Image src={IMG("1618220179428-22790b461013", 360)} alt="" width={150} height={96} placeholder={PLAIN} style={faqStyles.bodyImg} />
          )}
        </div>
        </div>
      </div>
    </div>
  );
}

export function Faq() {
  const [open, setOpen] = useState(0);
  return (
    <section className="section wrap">
      <div className="faq-layout" style={faqStyles.layout}>
        <div className="faq-left" style={faqStyles.left}>
          <p className="eyebrow">FAQ</p>
          <h2 className="h-section" style={{ fontSize: 34 }}>
            Frequently asked questions
          </h2>
          <p className="lead" style={{ marginTop: 14 }}>
            Short answers about finding, viewing and buying a home in Armenia.
          </p>
          <Link href="/contact" className="btn btn-outline btn-pill" style={{ marginTop: 22 }}>
            Ask a question
          </Link>
        </div>
        <div style={faqStyles.list}>
          {FAQS.map((f, i) => (
            <FaqItem
              key={i}
              item={f}
              open={open === i}
              withImg={i === 0}
              onToggle={() => setOpen(open === i ? -1 : i)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

const faqStyles: Record<string, CSSProperties> = {
  layout: { display: "grid", gridTemplateColumns: "0.85fr 1.4fr", gap: 48, alignItems: "start" },
  left: { position: "sticky", top: 100 },
  list: { display: "flex", flexDirection: "column", gap: 12 },
  item: { background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-card)", overflow: "hidden", transition: "border-color 200ms var(--ease), box-shadow 200ms var(--ease)" },
  itemOpen: { border: "1px solid var(--accent)", boxShadow: "var(--shadow-md)" },
  q: { width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, padding: "18px 22px", background: "transparent", border: 0, cursor: "pointer", textAlign: "left", fontFamily: "var(--font-sans)", color: "var(--fg1)" },
  chev: { display: "grid", placeItems: "center", color: "var(--accent)", transition: "transform 200ms var(--grow)", flexShrink: 0 },
  bodyInner: { display: "flex", gap: 20, padding: "0 22px 22px", alignItems: "flex-start" },
  bodyImg: { width: 150, height: 96, objectFit: "cover", borderRadius: 12, flexShrink: 0 },
};
