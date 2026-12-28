"use client";

import { ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { instant } from "@/lib/move";
import { useIsomorphicLayoutEffect } from "./useIsoLayoutEffect";

type SlidesProps = {
  index: number;
  count: number;
  /** which way the last press went; needed when there are only two pictures */
  dir?: 1 | -1;
  render: (i: number, now: boolean) => ReactNode;
  /** a finger can pull the strip; called when it lets go past the point */
  onIndex?: (i: number, dir: 1 | -1) => void;
  /** also load the pictures on both sides */
  warm?: boolean;
  className?: string;
};

type Strip = { at: number; slot: number; layers: Record<number, number>; jump: boolean };

const wrap = (i: number, n: number) => ((i % n) + n) % n;

/**
 * "Next": all pictures lie on one strip, and the strip slides the way you pressed. The old picture
 * leaves as the new one arrives, edge to edge. It is one CSS transition on the strip, so quick
 * presses only move its goal: nothing restarts and nothing waits.
 */
export function Slides({ index, count, dir, render, onIndex, warm = false, className = "" }: SlidesProps) {
  const box = useRef<HTMLSpanElement>(null);
  const track = useRef<HTMLSpanElement>(null);
  const moving = useRef(false);
  const dragged = useRef(false);
  const [s, setS] = useState<Strip>({ at: index, slot: 0, layers: { 0: index }, jump: true });

  if (s.at !== index) {
    const d = dir ?? (index === wrap(s.at + 1, count) ? 1 : index === wrap(s.at - 1, count) ? -1 : index > s.at ? 1 : -1);
    let slot = s.slot + d;
    // Turning round in the middle of a move: do not swap a picture that is still in view.
    if (moving.current && s.layers[slot] !== undefined && s.layers[slot] !== index) slot += d;
    const layers = { ...s.layers };
    // A gap (only after the line above) would show an empty frame on the way.
    if (layers[slot - d] === undefined) layers[slot - d] = s.at;
    layers[slot] = index;
    setS({ at: index, slot, layers, jump: instant() });
  }

  const tidy = useCallback(() => {
    moving.current = false;
    setS((v) => {
      const keep: Record<number, number> = { [v.slot]: v.at };
      return Object.keys(v.layers).length === 1 ? v : { ...v, layers: keep };
    });
  }, []);

  const place = useCallback((slot: number, jump: boolean, px = 0) => {
    const el = track.current;
    if (!el) return;
    el.style.transition = jump ? "none" : "";
    el.style.transform = `translate3d(calc(${-slot * 100}% + ${px}px), 0, 0)`;
  }, []);

  const lastSlot = useRef(0);
  useIsomorphicLayoutEffect(() => {
    if (lastSlot.current === s.slot) return;
    lastSlot.current = s.slot;
    const running = moving.current;
    moving.current = !s.jump;
    if (s.jump) {
      place(s.slot, true);
      tidy();
      return;
    }
    // From rest: let the browser unpack the arriving photo first (a moment, never long), so it does
    // not do that in the middle of the slide. A strip that is moving or under a finger goes on at once.
    const img = track.current?.querySelector<HTMLImageElement>(`[data-slot="${s.slot}"] img`);
    if (running || dragged.current || !img) return place(s.slot, false);
    const slot = s.slot;
    const wait = new Promise<void>((r) => setTimeout(r, 180));
    Promise.race([img.decode().catch(() => wait), wait]).then(() => requestAnimationFrame(() => lastSlot.current === slot && place(slot, false)));
  }, [s.slot, s.jump, place, tidy]);

  // ---- A finger on the strip: it follows 1:1, and a quick flick is enough ----
  const pull = useRef<{ id: number; x: number; y: number; base: number; on: boolean; trail: [number, number][] } | null>(null);
  const slotRef = useRef(s.slot);
  slotRef.current = s.slot;
  const atRef = useRef(s.at);
  atRef.current = s.at;

  useEffect(() => {
    const el = box.current;
    if (!el || !onIndex || count < 2) return;
    const width = () => el.clientWidth || 1;
    const down = (e: PointerEvent) => {
      dragged.current = false;
      if (e.pointerType === "mouse" || !e.isPrimary) return;
      pull.current = { id: e.pointerId, x: e.clientX, y: e.clientY, base: 0, on: false, trail: [] };
    };
    const move = (e: PointerEvent) => {
      const p = pull.current;
      if (!p || p.id !== e.pointerId) return;
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      if (!p.on) {
        if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return;
        p.on = dragged.current = true;
        // Catch the strip where it is now, even in the middle of a move.
        const m = new DOMMatrixReadOnly(getComputedStyle(track.current!).transform);
        p.base = m.m41 + slotRef.current * width();
        p.x = e.clientX;
        el.setPointerCapture(e.pointerId);
      }
      p.trail.push([e.timeStamp, e.clientX]);
      if (p.trail.length > 6) p.trail.shift();
      place(slotRef.current, true, p.base + e.clientX - p.x);
    };
    const up = (e: PointerEvent) => {
      const p = pull.current;
      if (!p || p.id !== e.pointerId) return;
      pull.current = null;
      if (!p.on) return;
      const off = p.base + e.clientX - p.x;
      const [t0, x0] = p.trail[0] ?? [e.timeStamp, e.clientX];
      const speed = e.type === "pointercancel" ? 0 : (e.clientX - x0) / Math.max(1, e.timeStamp - t0);
      const go = Math.abs(speed) > 0.15 ? -Math.sign(speed) : Math.abs(off) > width() * 0.22 ? -Math.sign(off) : 0;
      void track.current!.offsetWidth; // the strip starts its last part from under the finger
      if (go) onIndex(wrap(atRef.current + go, count), go as 1 | -1);
      else place(slotRef.current, false);
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
    };
  }, [onIndex, count, place]);

  const layers = { ...s.layers };
  // Only while the strip stands still: fetching during a move costs frames.
  const still = Object.keys(s.layers).length === 1;
  if (warm && still && count > 1) {
    if (layers[s.slot + 1] === undefined) layers[s.slot + 1] = wrap(s.at + 1, count);
    if (layers[s.slot - 1] === undefined) layers[s.slot - 1] = wrap(s.at - 1, count);
  }

  return (
    <span
      ref={box}
      className={`slides ${onIndex ? "slides-pull " : ""}${className}`}
      // A pull is not a press: do not open what is underneath.
      onClickCapture={(e) => {
        if (!dragged.current) return;
        dragged.current = false;
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <span ref={track} className="slides-track" onTransitionEnd={(e) => e.target === track.current && tidy()}>
        {Object.entries(layers).map(([slot, i]) => {
          const now = Number(slot) === s.slot;
          return (
            <span key={`${slot}:${i}`} className="slide" data-slot={slot} style={{ left: `${Number(slot) * 100}%` }} aria-hidden={!now}>
              {render(i, now)}
            </span>
          );
        })}
      </span>
    </span>
  );
}
