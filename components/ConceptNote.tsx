import { CSSProperties, ReactNode } from "react";
import { Info } from "lucide-react";

/** A quiet line that says this is a concept site. Used next to every form. */
export function ConceptNote({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <p style={{ ...note, ...style }}>
      <Info size={16} aria-hidden style={{ color: "var(--accent)", flexShrink: 0, marginTop: 2 }} />
      <span>{children}</span>
    </p>
  );
}

const note: CSSProperties = { display: "flex", gap: 10, alignItems: "flex-start", margin: 0, padding: "11px 14px", borderRadius: "var(--radius-input)", background: "var(--accent-tint)", color: "var(--fg1)", fontSize: 13.5, lineHeight: 1.5 };
