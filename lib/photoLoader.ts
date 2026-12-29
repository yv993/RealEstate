"use client";

import { photoAt } from "./photoAt";

// next/image asks this for the address of every photo and width, so nothing goes through Vercel's
// own conversion: the free plan stops at 5,000 a month and then answers 402, which leaves gaps.
export default function photoLoader({ src, width, quality }: { src: string; width: number; quality?: number }): string {
  return photoAt(src, width, quality);
}
