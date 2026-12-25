"use client";

import { useRef } from "react";
import { gsap, prefersReducedMotion } from "@/lib/gsap";
import { useIsomorphicLayoutEffect } from "./useIsoLayoutEffect";

type CountUpProps = { end: number; suffix?: string; duration?: number };

/** Number that counts up from 0 when it scrolls into view (GSAP-driven). */
export function CountUp({ end, suffix = "", duration = 1.8 }: CountUpProps) {
  const ref = useRef<HTMLSpanElement>(null);

  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (prefersReducedMotion()) {
      el.textContent = end.toLocaleString("en-US") + suffix;
      return;
    }
    el.textContent = "0" + suffix;
    const obj = { v: 0 };
    const ctx = gsap.context(() => {
      gsap.to(obj, {
        v: end,
        duration,
        ease: "power2.out",
        scrollTrigger: { trigger: el, start: "top 90%", once: true },
        onUpdate: () => {
          el.textContent = Math.round(obj.v).toLocaleString("en-US") + suffix;
        },
      });
    }, el);
    return () => ctx.revert();
  }, [end, suffix, duration]);

  // The page's HTML carries the real number (search engines, no JavaScript); the count starts at 0 on screen.
  return <span ref={ref}>{end.toLocaleString("en-US") + suffix}</span>;
}
