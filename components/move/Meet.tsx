"use client";

import { CSSProperties, ReactNode, useEffect, useRef } from "react";
import { CURVE, MS, reducedMotion } from "@/lib/move";

/**
 * "Meet": the first sight of a big photo. It opens like a window, once. Only for large pictures
 * of places: words, prices, forms and maps are simply there. Most of the photo shows at every
 * moment, so nothing is hidden if the script stops. `settle` is the calm version for a picture
 * that already fills the screen on arrival.
 */
export function Meet({ children, className, style, settle = false }: { children: ReactNode; className?: string; style?: CSSProperties; settle?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    const inner = el?.firstElementChild as HTMLElement | null;
    if (!el || !inner || reducedMotion()) return;
    const t = { duration: settle ? 1200 : MS.meet, easing: CURVE.grow };
    if (settle) {
      inner.animate([{ transform: "scale(1.05)" }, { transform: "none" }], t);
      return;
    }
    // Already on screen (or passed): leave it alone.
    if (el.getBoundingClientRect().top < innerHeight * 0.85) return;
    const shut = "inset(9% 9% 9% 9% round 28px)";
    el.style.clipPath = shut;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        el.style.clipPath = "";
        el.animate([{ clipPath: shut }, { clipPath: "inset(0% 0% 0% 0% round 0px)" }], t);
        inner.animate([{ transform: "scale(1.09)" }, { transform: "none" }], t);
      },
      { threshold: 0.2 }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      el.style.clipPath = "";
    };
  }, [settle]);

  return (
    <div ref={ref} className={className} style={style}>
      {children}
    </div>
  );
}
