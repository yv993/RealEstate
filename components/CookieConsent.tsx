"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Cookie } from "lucide-react";

const KEY = "tner:cookie";

/* The notice is in the page from the server, but hidden. The script in app/layout.tsx puts
   "cookie-ask" on <html> before the first paint when nobody has answered yet; that class shows the
   notice and makes room for it (see "Storage notice" in globals.css), so nothing jumps on load. */
export function CookieConsent() {
  const ref = useRef<HTMLElement>(null);
  const [answered, setAnswered] = useState(false);

  // Tell the page the real height of the notice (long text, large letters).
  useEffect(() => {
    const el = ref.current;
    const root = document.documentElement;
    if (!el) return;
    // If React ever has to rebuild the page, the class set before the first paint is lost: put it back.
    try {
      if (!localStorage.getItem(KEY)) root.classList.add("cookie-ask");
    } catch {}
    if (!root.classList.contains("cookie-ask")) return;
    const obs = new ResizeObserver(() => {
      if (el.offsetHeight) root.style.setProperty("--ask-h", `${el.offsetHeight}px`);
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, [answered]);

  const choose = (v: "accepted" | "declined") => {
    try {
      localStorage.setItem(KEY, v);
    } catch {}
    document.documentElement.classList.remove("cookie-ask");
    setAnswered(true);
  };

  if (answered) return null;

  return (
    <section ref={ref} aria-label="Storage notice" className="cookie-note">
      <span className="cookie-icon" aria-hidden>
        <Cookie size={18} />
      </span>
      <p className="cookie-text">
        We use a little browser storage to remember your preferences. See our{" "}
        <Link href="/privacy">Privacy Policy</Link>.
      </p>
      <div className="cookie-actions">
        <button type="button" onClick={() => choose("declined")} className="btn btn-outline btn-pill">
          Decline
        </button>
        <button type="button" onClick={() => choose("accepted")} className="btn btn-outline btn-pill">
          Accept
        </button>
      </div>
    </section>
  );
}
