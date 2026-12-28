"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { MS, PhotoFlight, boxOf, byKeyboard, instant, ratioOf, ready, setInput, visibleShare, type Box } from "@/lib/move";
import { useIsomorphicLayoutEffect } from "./useIsoLayoutEffect";

/* Open a home: the photo you pressed grows into the big photo of its page.
   Go back: the big photo returns into the card it came from, and that card is marked for a moment.
   Works for every card on the site: this one component listens for them all.

   Marks in the page:  [data-home-card="id"] a card · .pcard-media its photo frame
                       [data-home-photo="id"] the big photo's frame on the home's own page */

type Trip = { kind: "open" | "close"; id: string; src: string; ratio: number; box: Box; zoom: number; fly: boolean; el: Element | null; until: number };

const nextFrame = () => new Promise<number>((r) => requestAnimationFrame(r));

export function HomeFlight() {
  const pathname = usePathname();
  const trip = useRef<Trip | null>(null);
  const flight = useRef<{ f: PhotoFlight; id: string; run: number } | null>(null);
  const run = useRef(0);
  const first = useRef(true);

  useEffect(() => {
    setInput("pointer");
    const key = (e: KeyboardEvent) => {
      if (!["Shift", "Control", "Alt", "Meta"].includes(e.key)) setInput("key");
    };
    const pointer = () => setInput("pointer");

    // Follow the photo until the next page is there: the visitor may still scroll.
    const follow = () => {
      const t = trip.current;
      if (!t || !t.el?.isConnected || performance.now() > t.until) return;
      t.box = boxOf(t.el);
      requestAnimationFrame(follow);
    };
    const plan = (kind: Trip["kind"], id: string, frame: Element | null) => {
      const img = frame?.querySelector<HTMLImageElement>("img[data-now], img.pcard-img") ?? null;
      const busy = flight.current?.id === id ? flight.current.f : null;
      const box = busy ? busy.now() : frame ? boxOf(frame) : null;
      const fly = !instant() && !!img && !!box && visibleShare(box) > 0.3;
      trip.current = {
        kind, id, fly,
        src: busy?.src ?? img?.currentSrc ?? "",
        ratio: busy?.ratio ?? (img ? ratioOf(img) : 1.5),
        box: box ?? { x: 0, y: 0, w: 1, h: 1, r: 0 },
        zoom: !busy && img && frame ? img.getBoundingClientRect().width / frame.getBoundingClientRect().width : 1,
        el: busy ? null : frame,
        until: performance.now() + 4000,
      };
      requestAnimationFrame(follow);
    };

    const click = (e: MouseEvent) => {
      const t = e.target as Element;
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || t.closest("button")) return;
      const link = t.closest<HTMLAnchorElement>("a[href]");
      if (!link || link.target === "_blank") return;
      if (link.classList.contains("pcard")) {
        const id = link.pathname.split("/").pop()!;
        plan("open", id, link.querySelector(".pcard-media"));
        return;
      }
      // "Properties" / "For Rent" above the photo leads back to the list.
      const photo = document.querySelector<HTMLElement>("[data-home-photo]");
      if (photo && link.closest("[data-crumbs]")) plan("close", photo.dataset.homePhoto!, photo);
    };
    const back = (e: PopStateEvent) => {
      // The browser puts the list back where it was: at once, not as a long smooth scroll.
      const html = document.documentElement;
      html.style.scrollBehavior = "auto";
      window.setTimeout(() => (html.style.scrollBehavior = ""), 700);
      const photo = document.querySelector<HTMLElement>("[data-home-photo]");
      if (!photo) return;
      plan("close", photo.dataset.homePhoto!, photo);
      // The phone's own back swipe already showed the way.
      if ((e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition && trip.current) trip.current.fly = false;
    };

    window.addEventListener("keydown", key, true);
    window.addEventListener("pointerdown", pointer, true);
    document.addEventListener("click", click, true);
    window.addEventListener("popstate", back, true);
    return () => {
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("pointerdown", pointer, true);
      document.removeEventListener("click", click, true);
      window.removeEventListener("popstate", back, true);
    };
  }, []);

  useIsomorphicLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = trip.current;
    trip.current = null;
    const me = ++run.current;
    flight.current?.f.drop(0);
    flight.current = null;
    if (!t || performance.now() > t.until) return;

    // Before the first paint of the new page: the photo stands where it was.
    const f = t.fly ? new PhotoFlight(t.src, t.ratio, t.box, t.zoom) : null;
    if (f) flight.current = { f, id: t.id, run: me };
    const mine = () => run.current === me;

    const find = (): HTMLElement | null => {
      if (t.kind === "open") return document.querySelector<HTMLElement>(`[data-home-photo="${t.id}"]`);
      // The same home can be in two rows: take the card that can be seen, nearest to the photo.
      const cards = [...document.querySelectorAll<HTMLElement>(`[data-home-card="${t.id}"] .pcard-media`)];
      const cy = t.box.y + t.box.h / 2;
      const far = (el: Element) => {
        const b = boxOf(el);
        return Math.abs(b.y + b.h / 2 - cy) + (visibleShare(b) > 0.2 ? 0 : 1e5);
      };
      return cards.sort((a, b) => far(a) - far(b))[0] ?? null;
    };

    (async () => {
      const start = performance.now();
      let frame: HTMLElement | null = null;
      let last = "";
      let tick = start;
      let calm = 0;
      let sized = false;
      let hidden: HTMLElement | null = null;
      const hide = (el: HTMLElement | null) => {
        if (hidden && hidden !== el) delete hidden.dataset.flying;
        if (el) el.dataset.flying = "";
        hidden = el;
      };
      // Wait for the frame to exist and to stand still (the browser puts the scroll back a moment later).
      while (mine()) {
        const t1 = await nextFrame();
        // Building a page for the first time takes a few long frames: leave after those, not in them.
        calm = t1 - tick < 25 ? calm + 1 : 0;
        tick = t1;
        const waited = performance.now() - start;
        frame = find();
        if (frame) {
          const b = boxOf(frame);
          if (f && !sized) {
            // Everything that has to be drawn anew is drawn now, while the photo stands still: the photo
            // at its final size, and the page without its own copy. The calm count starts again after it.
            f.prepare(b);
            hide(frame);
            sized = true;
            calm = 0;
          }
          const here = `${Math.round(b.x)},${Math.round(b.y)}`;
          if (here === last && (calm > 1 || waited > 260) && (visibleShare(b) > 0.2 || waited > 350)) break;
          last = here;
        }
        if (waited > (frame ? 500 : t.kind === "open" ? 1500 : 160)) break;
      }
      if (!mine()) return hide(null);
      if (t.kind === "close" && frame) mark(frame.closest<HTMLElement>("[data-home-card]")!);
      if (!f) return;
      if (!frame || visibleShare(boxOf(frame)) < 0.2) {
        hide(null);
        f.drop();
        if (flight.current?.run === me) flight.current = null;
        return;
      }
      const real = () => frame!.querySelector<HTMLImageElement>("img[data-now], img.pcard-img");
      hide(frame);
      const landed = await f.fly(boxOf(frame), { page: true, ms: t.kind === "open" ? MS.open : MS.close, into: t.kind === "close" ? real()?.currentSrc || undefined : undefined });
      if (landed && mine()) await ready(real());
      hide(null);
      f.drop();
      if (flight.current?.run === me) flight.current = null;
    })();
  }, [pathname]);

  return null;
}

/** "You were here": a ring round the card for a moment. With the keyboard, the focus goes there too. */
function mark(card: HTMLElement) {
  card.dataset.wasOpen = "";
  setTimeout(() => delete card.dataset.wasOpen, 1700);
  if (byKeyboard()) card.querySelector<HTMLElement>("a.pcard")?.focus({ preventScroll: true });
}
