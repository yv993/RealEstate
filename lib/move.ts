// Tner's movement dictionary. One meaning, one movement, everywhere (see MOVEMENT.md).
//   open   = it grows out of the thing you pressed          close = it goes back into that same thing
//   next   = one strip slides sideways, the way you pressed  filter = homes that stay glide, the others fade where they are
//   meet   = a big photo opens like a window, once           press = it gives way a little
// The keyboard and "reduce motion" get the same results without travel.

export const CURVE = {
  /** things that grow or shrink where they are */
  grow: "cubic-bezier(0.22, 1, 0.36, 1)",
  /** things that travel across the screen: soft start, long soft end */
  travel: "cubic-bezier(0.45, 0.05, 0.1, 1)",
} as const;

export const MS = { open: 440, close: 340, next: 420, filter: 380, leave: 140, chat: 260, chatOut: 180, meet: 900 } as const;

type Input = "key" | "pointer";
let lastInput: Input = "pointer";
export function setInput(i: Input) {
  lastInput = i;
  document.documentElement.dataset.input = i;
}
export const byKeyboard = () => lastInput === "key";
export const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
/** True when a result should simply be there: keyboard use, or "reduce motion". */
export const instant = () => reducedMotion() || byKeyboard();

/* ---- The chat: a solid panel that grows out of the round button in the corner ----------------- */
const CORNER = { shut: "inset(88% 0% 0% 82% round 28px)", open: "inset(-5% -5% -5% -5% round 28px)" };
export function popIn(el: HTMLElement) {
  if (instant()) return;
  el.animate([{ clipPath: CORNER.shut }, { clipPath: CORNER.open }], { duration: MS.chat, easing: CURVE.grow });
}
export function popOut(el: HTMLElement | null, done: () => void) {
  if (!el || instant()) return done();
  // Start from how it looks now, so a close in the middle of an open does not jump.
  const now = getComputedStyle(el).clipPath;
  el.getAnimations().forEach((a) => a.cancel());
  el.style.pointerEvents = "none";
  const a = el.animate([{ clipPath: now === "none" ? CORNER.open : now }, { clipPath: CORNER.shut }], { duration: MS.chatOut, easing: CURVE.grow, fill: "forwards" });
  a.onfinish = done;
}

/* ---- A photo that travels from one frame to another (open / close) --------------------------- */
export type Box = { x: number; y: number; w: number; h: number; r: number };

export function boxOf(el: Element): Box {
  const b = el.getBoundingClientRect();
  return { x: b.x, y: b.y, w: b.width, h: b.height, r: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0 };
}
/** The whole picture's size when it covers a frame of w x h. */
const cover = (w: number, h: number, ratio: number) => (w / h > ratio ? { w, h: w / ratio } : { w: h * ratio, h });
export const visibleShare = (b: Box) => {
  const w = Math.min(b.x + b.w, innerWidth) - Math.max(b.x, 0);
  const h = Math.min(b.y + b.h, innerHeight) - Math.max(b.y, 0);
  return w <= 0 || h <= 0 ? 0 : (w * h) / (b.w * b.h);
};

/* Two layers: a window (this.el) and the picture in it (this.pic). Both are only moved and scaled, so on
   the way nothing is drawn anew: the graphics card shifts finished pictures. (Cutting the photo with an
   animated clip-path looked the same but was drawn again on every frame.) */
export class PhotoFlight {
  el = document.createElement("div");
  private pic = document.createElement("div");
  private anims: Animation[] = [];
  /** the window's own size, before scaling */
  private size: Box = { x: 0, y: 0, w: 1, h: 1, r: 0 };
  private gone = false;
  private off = () => {};

  // It is pinned to the screen and placed by transform only, so it never moves anything else.
  constructor(public src: string, public ratio: number, from: Box, private zoom = 1, z = 79) {
    this.el.className = "photo-flight";
    this.el.setAttribute("aria-hidden", "true");
    this.el.style.zIndex = String(z);
    this.el.append(this.pic);
    this.add(src);
    this.lay(from);
    this.stand(from);
    document.body.append(this.el);
  }

  private add(src: string) {
    const img = new Image();
    img.decoding = "sync"; // already on screen a moment ago: no empty frame
    img.src = src;
    img.alt = "";
    this.pic.append(img);
    return img;
  }

  /** Give the window the size of frame `b` and the picture the size it needs in it. */
  private lay(b: Box) {
    this.size = b;
    Object.assign(this.el.style, { width: `${b.w}px`, height: `${b.h}px`, borderRadius: `${b.r}px` });
    const c = cover(b.w, b.h, this.ratio);
    Object.assign(this.pic.style, { width: `${c.w}px`, height: `${c.h}px`, left: `${(b.w - c.w) / 2}px`, top: `${(b.h - c.h) / 2}px` });
  }

  /** The two transforms that make it fill the frame `b`, with the picture never stretched. */
  private at(b: Box, zoom: number) {
    const sx = b.w / this.size.w;
    const sy = b.h / this.size.h;
    const own = cover(this.size.w, this.size.h, this.ratio).w;
    const s = (cover(b.w, b.h, this.ratio).w * zoom) / own;
    return { el: `translate(${b.x}px, ${b.y}px) scale(${sx}, ${sy})`, pic: `scale(${s / sx}, ${s / sy})` };
  }
  private stand(b: Box) {
    const t = this.at(b, this.zoom);
    this.el.style.transform = t.el;
    this.pic.style.transform = t.pic;
  }

  /** The frame it fills at this moment, so it can turn round in the middle of a move. */
  now(): Box {
    const r = this.el.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height, r: this.size.r };
  }

  /** Take the size needed for the way to `to` (the larger of the two: always sharp) while still standing here. */
  prepare(to: Box, from = this.now()) {
    this.lay({ ...(to.w >= from.w ? to : from), r: Math.max(from.r, to.r) });
    this.stand(from);
  }

  /** `into`: the picture waiting at the end, when it is another one. `page`: the end scrolls with the page. */
  fly(to: Box, { ms, into, page = false }: { ms: number; into?: string; page?: boolean }): Promise<boolean> {
    const from = this.now();
    this.anims.forEach((a) => a.cancel());
    this.off();
    this.el.style.translate = "";
    this.prepare(to, from);
    const zoom = this.zoom;
    this.zoom = 1;
    // The window's scale changes evenly; the picture has to undo it, which is a curve: a few points on it.
    const steps = Array.from({ length: 17 }, (_, i) => {
      const p = i / 16;
      const mid = (a: number, b: number) => a + (b - a) * p;
      return this.at({ x: mid(from.x, to.x), y: mid(from.y, to.y), w: mid(from.w, to.w), h: mid(from.h, to.h), r: 0 }, mid(zoom, 1));
    });
    this.stand(to);
    if (page) {
      const y = scrollY;
      const follow = () => (this.el.style.translate = `0 ${y - scrollY}px`);
      window.addEventListener("scroll", follow, { passive: true });
      this.off = () => window.removeEventListener("scroll", follow);
    }
    if (into && into !== this.src) this.add(into).animate([{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1 }], { duration: ms, easing: "linear" });
    const t = { duration: ms, easing: CURVE.travel };
    const a = this.el.animate(steps.map((s) => ({ transform: s.el })), t);
    this.anims = [a, this.pic.animate(steps.map((s) => ({ transform: s.pic })), t)];
    return new Promise((res) => {
      a.onfinish = () => res(true);
      a.oncancel = () => res(false);
    });
  }

  /** Leave: the real photo is underneath by now. */
  drop(ms = 120) {
    if (this.gone) return;
    this.gone = true;
    const end = () => {
      this.off();
      this.el.remove();
    };
    const a = this.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: "forwards" });
    a.onfinish = end;
    setTimeout(end, ms + 200);
  }
}

/** Resolves when the picture can be drawn, or after `max` ms. */
export const ready = (img: HTMLImageElement | null | undefined, max = 1500) =>
  !img || (img.complete && img.naturalWidth > 0)
    ? Promise.resolve()
    : Promise.race([img.decode().catch(() => {}), new Promise<void>((r) => setTimeout(r, max))]);

export const ratioOf = (img: HTMLImageElement) => (img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 1.5);
