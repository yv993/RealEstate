"use client";

import { RefObject, useRef } from "react";
import { CURVE, MS, instant } from "@/lib/move";
import { useIsomorphicLayoutEffect } from "./useIsoLayoutEffect";

type Seat = { el: HTMLElement; x: number; y: number; w: number; h: number };

const shift = (el: Element) => {
  const t = getComputedStyle(el).transform;
  if (t === "none") return { x: 0, y: 0 };
  const m = new DOMMatrixReadOnly(t);
  return { x: m.m41, y: m.m42 };
};

/**
 * "Filter": homes that stay in the list glide to their new seat, homes that go fade where they
 * are, new ones appear in their seat. "Next page" is the same strip as the pictures: the whole
 * page of homes slides sideways. Every change starts from what is on the screen at that moment.
 * `ghosts` is an empty layer over the grid for the homes React has already taken away.
 */
export function useGlide(grid: RefObject<HTMLElement | null>, ghosts: RefObject<HTMLElement | null>, ids: string, filterKey: string, page: number, ready: boolean) {
  const seats = useRef(new Map<string, Seat>());
  const was = useRef({ filterKey, page, ready });

  useIsomorphicLayoutEffect(() => {
    const g = grid.current;
    const layer = ghosts.current;
    const before = seats.current;
    const last = was.current;
    was.current = { filterKey, page, ready };
    const now = new Map<string, Seat>();
    if (g) for (const el of g.children as unknown as HTMLElement[]) now.set(el.dataset.homeCard!, { el, x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight });
    seats.current = now;
    if (!g || !layer) return;

    // Columns change with the window: remember the new seats without moving anything.
    const sizes = new ResizeObserver(() => {
      for (const s of seats.current.values()) Object.assign(s, { x: s.el.offsetLeft, y: s.el.offsetTop, w: s.el.offsetWidth, h: s.el.offsetHeight });
    });
    sizes.observe(g);
    const stop = () => sizes.disconnect();

    // The list filling itself from the address bar on arrival is not a filter.
    if (!last.ready || before.size === 0 || instant()) {
      for (const s of now.values()) s.el.getAnimations().forEach((a) => a.cancel());
      g.getAnimations().forEach((a) => a.cancel());
      layer.replaceChildren();
      return stop;
    }

    const top = g.getBoundingClientRect().top;
    const seen = (y: number, h: number) => top + y + h > -40 && top + y < innerHeight + 40;
    const leave = (s: Seat, x: number, y: number) => {
      const ghost = s.el.cloneNode(true) as HTMLElement;
      ghost.removeAttribute("data-home-card");
      ghost.inert = true;
      Object.assign(ghost.style, { position: "absolute", left: `${x}px`, top: `${y}px`, width: `${s.w}px`, height: `${s.h}px`, margin: "0" });
      return ghost;
    };

    if (last.filterKey === filterKey && last.page !== page) {
      const dir = page > last.page ? 1 : -1;
      const go = g.clientWidth + 24;
      const from = shift(g).x;
      g.getAnimations().forEach((a) => a.cancel());
      const old = document.createElement("div");
      old.style.cssText = "position:absolute;inset:0";
      for (const s of before.values()) if (seen(s.y, s.h)) old.append(leave(s, s.x, s.y));
      layer.replaceChildren(old);
      const t = { duration: MS.next, easing: CURVE.travel };
      old.animate([{ transform: `translateX(${from}px)` }, { transform: `translateX(${-dir * go}px)` }], t).onfinish = () => old.remove();
      g.animate([{ transform: `translateX(${from + dir * go}px)` }, { transform: "translateX(0)" }], t);
      return stop;
    }

    let gone = 0;
    for (const [id, s] of before) {
      if (now.has(id) || !seen(s.y, s.h)) continue;
      const d = s.el.isConnected ? shift(s.el) : { x: 0, y: 0 };
      const ghost = leave(s, s.x + d.x, s.y + d.y);
      layer.append(ghost);
      ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: MS.leave, easing: "ease-out", fill: "forwards" }).onfinish = () => ghost.remove();
      gone++;
    }
    const wait = gone ? 60 : 0;
    for (const [id, s] of now) {
      const p = before.get(id);
      const d = p ? shift(s.el) : null; // where a move that is still running has brought it
      s.el.getAnimations().forEach((a) => a.cancel());
      if (p && d) {
        const x = p.x + d.x - s.x;
        let y = p.y + d.y - s.y;
        if ((Math.abs(x) < 1 && Math.abs(y) < 1) || !(seen(s.y, s.h) || seen(p.y + d.y, s.h))) continue;
        // From far away (one column on a phone): it comes in over the edge it was behind.
        if (Math.abs(y) >= innerHeight && seen(s.y, s.h) && !seen(p.y + d.y, s.h)) y = y > 0 ? innerHeight - top - s.y : -(top + s.y + s.h);
        if (Math.abs(y) < innerHeight * 1.5) {
          s.el.style.zIndex = "1";
          const a = s.el.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: "translate(0, 0)" }], { duration: MS.filter, delay: wait, easing: CURVE.travel, fill: "backwards" });
          a.onfinish = a.oncancel = () => (s.el.style.zIndex = "");
          continue;
        }
      }
      // It went far out of view: it fades where it was, like one that left.
      if (p && d && !seen(s.y, s.h) && seen(p.y + d.y, p.h)) {
        const ghost = leave(p, p.x + d.x, p.y + d.y);
        layer.append(ghost);
        ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: MS.leave, easing: "ease-out", fill: "forwards" }).onfinish = () => ghost.remove();
      }
      if (seen(s.y, s.h)) s.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, delay: wait + 160, easing: "ease-out", fill: "backwards" });
    }
    return stop;
  }, [ids, filterKey, page, ready]);
}
