// "Same home twice": the server picks likely pairs by a plain rule; only those pairs
// are then read by the AI (lib/checker/checks.ts). Pure, no network.

import { type Property } from "../data";

/** How far apart area and price may be, as a share of the larger value. */
export const CLOSE = 0.1;

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

const close = (a: number, b: number) => {
  const big = Math.max(Math.abs(a), Math.abs(b));
  return big === 0 ? true : Math.abs(a - b) / big <= CLOSE;
};

/** Same place, same sale-or-rent, same bedrooms, area and price within 10%. */
export function looksLikeSameHome(a: Property, b: Property): boolean {
  return (
    a.id !== b.id &&
    norm(a.location) === norm(b.location) &&
    a.listingType === b.listingType &&
    a.beds === b.beds &&
    close(a.area, b.area) &&
    close(a.price, b.price)
  );
}

/** Every likely pair once, lower number first. */
export function likelyPairs(homes: Property[]): [Property, Property][] {
  const sorted = [...homes].sort((x, y) => x.id - y.id);
  const pairs: [Property, Property][] = [];
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      if (looksLikeSameHome(sorted[i], sorted[j])) pairs.push([sorted[i], sorted[j]]);
    }
  }
  return pairs;
}
