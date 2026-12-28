"use client";

import { useEffect, useRef, useState, CSSProperties } from "react";
import { flushSync } from "react-dom";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { X, Headset, Sparkles } from "lucide-react";
import { popOut } from "@/lib/move";
import { CONTACT_ACTIONS } from "./chat/contacts";

// The adviser chat is loaded only when someone opens it.
const ChatPanel = dynamic(() => import("./chat/ChatPanel").then((m) => m.ChatPanel), { ssr: false });

export function FloatingContact() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [chat, setChat] = useState(false);
  const [hidden, setHidden] = useState(false);
  const fabRef = useRef<HTMLButtonElement>(null);

  // The adviser is for visitors: not offered inside the agency's admin area.
  const adviser = !(pathname ?? "").startsWith("/admin");

  // Hide while a modal locks body scroll (e.g. the image lightbox).
  useEffect(() => {
    const check = () => setHidden(getComputedStyle(document.body).overflow === "hidden");
    check();
    const obs = new MutationObserver(check);
    obs.observe(document.body, { attributes: true, attributeFilter: ["style"] });
    return () => obs.disconnect();
  }, []);

  // Close = back into the corner it grew from.
  const closeChat = () =>
    popOut(document.querySelector<HTMLElement>(".chat-panel"), () => {
      flushSync(() => setChat(false));
      // Give the keyboard focus back to the button that opened the panel.
      fabRef.current?.focus({ preventScroll: true });
    });

  // An open chat stays mounted (a lightbox simply covers it), so the conversation is kept.
  if (chat && adviser) return <ChatPanel onClose={closeChat} />;
  if (hidden) return null;

  return (
    <div className="fc" style={wrap}>
      <div className="pop" data-open={open} inert={!open} style={list}>
        {adviser && (
          <button
            type="button"
            className="fc-ask"
            onClick={() => {
              setOpen(false);
              setChat(true);
            }}
          >
            <Sparkles size={18} />
            Ask the adviser
          </button>
        )}
        {CONTACT_ACTIONS.map((a) => (
          <Link
            key={a.label}
            href={a.href}
            onClick={() => setOpen(false)}
            aria-label={a.label}
            title={a.label}
            style={action}
          >
            <a.Icon size={20} />
          </Link>
        ))}
      </div>
      <button
        ref={fabRef}
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? "Close contact menu" : "Contact us"}
        aria-expanded={open}
        style={fab}
      >
        {open ? <X size={22} /> : <Headset size={22} />}
      </button>
    </div>
  );
}

// The box around the closed menu is wider than the button: without "none" it swallows taps on the page under it.
const wrap: CSSProperties = { pointerEvents: "none", position: "fixed", right: 24, bottom: 24, zIndex: 85, display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 12 };
// It unrolls upwards, out of the round button under it.
const list = { "--shut": "inset(100% 0 0 0 round 12px)", display: "flex", flexDirection: "column", gap: 12, alignItems: "flex-end" } as CSSProperties;
const action: CSSProperties = { width: 48, height: 48, borderRadius: 999, background: "var(--surface)", border: "1px solid var(--border)", color: "var(--accent)", display: "grid", placeItems: "center", boxShadow: "var(--shadow-md)", marginRight: 4 };
const fab: CSSProperties = { pointerEvents: "auto", width: 56, height: 56, borderRadius: 999, background: "var(--accent)", color: "#fff", border: 0, display: "grid", placeItems: "center", cursor: "pointer", boxShadow: "var(--shadow-lg)" };
