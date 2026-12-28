"use client";

import { RefObject, useCallback, useEffect, useRef, CSSProperties } from "react";
import Image from "next/image";
import { X, ArrowLeft, ArrowRight } from "lucide-react";
import { photoAlt } from "@/lib/scenes";
import { MS, PhotoFlight, boxOf, instant, ratioOf, ready, type Box } from "@/lib/move";
import { Slides } from "../move/Slides";
import { useIsomorphicLayoutEffect } from "../move/useIsoLayoutEffect";

/** The photo that was pressed: which picture, and where it stood. */
export type Shot = { src: string; ratio: number; box: Box };

type LightboxProps = {
  images: string[];
  index: number;
  dir?: 1 | -1;
  onClose: () => void;
  onIndex: (i: number, dir: 1 | -1) => void;
  title?: string;
  from: Shot | null;
  /** the photo on the page: closing goes back into it */
  home: RefObject<HTMLElement | null>;
};

/** Where a whole picture stands inside the stage. */
function fit(stage: HTMLElement, ratio: number): Box {
  const b = stage.getBoundingClientRect();
  const w = Math.min(b.width, b.height * ratio);
  const h = w / ratio;
  return { x: b.x + (b.width - w) / 2, y: b.y + (b.height - h) / 2, w, h, r: 0 };
}

export function Lightbox({ images, index, dir, onClose, onIndex, title, from, home }: LightboxProps) {
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const flight = useRef<PhotoFlight | null>(null);
  const closing = useRef(false);
  const n = images.length;
  const step = useCallback((d: 1 | -1) => !closing.current && onIndex((index + d + n) % n, d), [index, n, onIndex]);
  const shown = () => root.current?.querySelector<HTMLImageElement>("img[data-now]");

  // Open: the pressed photo grows to its full size here; the dark room comes up behind it.
  useIsomorphicLayoutEffect(() => {
    const el = root.current;
    closeBtn.current?.focus({ preventScroll: true });
    if (!el || !stage.current || instant()) return;
    el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: "ease-out" });
    if (!from) return;
    const f = (flight.current = new PhotoFlight(from.src, from.ratio, from.box, 1, 201));
    el.dataset.flying = "";
    f.fly(fit(stage.current, from.ratio), { ms: MS.close }).then(async (landed) => {
      if (!landed) return;
      await ready(shown());
      if (flight.current !== f || closing.current) return;
      delete el.dataset.flying;
      f.drop();
      flight.current = null;
    });
    return () => f.drop(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Close: the picture on show goes back into the photo on the page, from wherever it is now.
  const close = useCallback(() => {
    if (closing.current) return;
    const el = root.current;
    const img = shown();
    if (!el || !stage.current || !home.current || instant()) return onClose();
    closing.current = true;
    let f = flight.current;
    if (!f && img) {
      const ratio = ratioOf(img);
      f = new PhotoFlight(img.currentSrc, ratio, fit(stage.current, ratio), 1, 201);
    }
    el.dataset.flying = "";
    el.style.pointerEvents = "none";
    const now = getComputedStyle(el).opacity;
    el.getAnimations().forEach((a) => a.cancel());
    el.animate([{ opacity: now }, { opacity: 0 }], { duration: 200, easing: "ease-out", fill: "forwards" });
    const target = home.current;
    target.dataset.flying = "";
    const done = () => {
      delete target.dataset.flying;
      f?.drop();
      onClose();
    };
    if (f) f.fly(boxOf(target), { ms: 300 }).then(done);
    else done();
  }, [home, onClose]);

  // Keyboard: arrows, Escape, and Tab stays inside. The page behind does not scroll.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === "Tab") {
        const b = [...(root.current?.querySelectorAll<HTMLElement>("button") ?? [])];
        const i = b.indexOf(document.activeElement as HTMLElement);
        e.preventDefault();
        b[(i + (e.shiftKey ? -1 : 1) + b.length) % b.length]?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close, step]);
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  return (
    <div ref={root} role="dialog" aria-modal="true" aria-label={title ? `${title} gallery` : "Image gallery"} className="lightbox" style={s.overlay} onClick={close}>
      <div ref={stage} style={s.stage} aria-hidden />
      <Slides
        index={index}
        dir={dir}
        count={n}
        warm
        className="lightbox-strip"
        onIndex={onIndex}
        render={(i, now) => (
          <span style={s.frame} onClick={(e) => e.stopPropagation()}>
            <Image data-now={now ? "" : undefined} src={images[i]} alt={now ? photoAlt(images[i], title ?? "Property", i) : ""} fill sizes="100vw" style={{ objectFit: "contain" }} loading="eager" />
          </span>
        )}
      />
      <button ref={closeBtn} style={{ ...s.icon, ...s.close }} onClick={(e) => { e.stopPropagation(); close(); }} aria-label="Close gallery">
        <X size={22} />
      </button>
      {n > 1 && (
        <button style={{ ...s.icon, ...s.left }} onClick={(e) => { e.stopPropagation(); step(-1); }} aria-label="Previous image">
          <ArrowLeft size={22} />
        </button>
      )}
      {n > 1 && (
        <button style={{ ...s.icon, ...s.right }} onClick={(e) => { e.stopPropagation(); step(1); }} aria-label="Next image">
          <ArrowRight size={22} />
        </button>
      )}
      <div style={s.counter} aria-live="polite">
        {index + 1} / {n}
      </div>
    </div>
  );
}

const size: CSSProperties = { position: "absolute", left: "50%", top: "50%", width: "min(92vw, 1200px)", height: "min(82vh, 800px)", transform: "translate(-50%, -50%)" };

const s: Record<string, CSSProperties> = {
  overlay: { position: "fixed", inset: 0, zIndex: 200, background: "rgba(10,12,10,0.94)" },
  stage: { ...size, pointerEvents: "none" },
  frame: { ...size, display: "block" },
  icon: { position: "absolute", width: 48, height: 48, borderRadius: 999, border: "1px solid rgba(255,255,255,0.3)", background: "rgba(40,42,40,0.72)", color: "#fff", display: "grid", placeItems: "center", cursor: "pointer" },
  close: { top: 24, right: 24 },
  left: { left: 24, top: "calc(50% - 24px)" },
  right: { right: 24, top: "calc(50% - 24px)" },
  counter: { position: "absolute", bottom: 24, left: "50%", transform: "translateX(-50%)", color: "rgba(255,255,255,0.8)", fontSize: 14, fontWeight: 500 },
};
