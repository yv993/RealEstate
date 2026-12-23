// Home search for the adviser chat. Pure functions over the same Property rows the
// public pages use (lib/properties.ts), so the chat can never "know" a home the
// site does not show. No model, no network: easy to test.

import { type Property } from "../data";

// The site stores prices in US dollars and shows drams with this display rate.
// Must stay equal to USD_TO_AMD in lib/currency.tsx (that file is client-only, so
// the number cannot be imported here; scripts/chat-eval.mjs checks they match).
export const AMD_PER_USD = 387;

export const MAX_RESULTS = 5;

export type SearchQuery = {
  listing?: "sale" | "rent";
  place?: string;
  priceMin?: number;
  priceMax?: number;
  currency?: "USD" | "AMD";
  bedrooms?: number;
  bedroomsAtLeast?: number;
  type?: string;
};

/** The facts about one home that the adviser is allowed to see. */
export type HomeFacts = {
  id: number;
  title: string;
  place: string;
  type: string;
  listing: "for sale" | "for rent";
  price_usd: number;
  price_text: string;
  bedrooms: number;
  bathrooms: number;
  area_m2: number;
  year_built: number;
  garage_spaces: number;
  features: string[];
  checked_on: string | null;
  page: string;
};

export type SearchResult = {
  total: number;
  homes: HomeFacts[];
  /** Only when nothing matched: the nearest real homes and what differs. */
  closest: { home: HomeFacts; differs: string[] }[];
  notes: string[];
};

const usd = (n: number) => "$" + Math.round(n).toLocaleString("en-US");

export function priceText(p: Pick<Property, "price" | "listingType">): string {
  return p.listingType === "rent" ? `${usd(p.price)} per month` : usd(p.price);
}

export function homeFacts(p: Property): HomeFacts {
  return {
    id: p.id,
    title: p.title,
    place: p.location,
    type: p.type,
    listing: p.listingType === "rent" ? "for rent" : "for sale",
    price_usd: p.price,
    price_text: priceText(p),
    bedrooms: p.beds,
    bathrooms: p.baths,
    area_m2: p.area,
    year_built: p.yearBuilt,
    garage_spaces: p.garage,
    features: p.features.slice(0, 12).map((f) => String(f).slice(0, 80)),
    checked_on: p.checkedOn ?? null,
    page: `/properties/${p.id}`,
  };
}

/** Lower-case, no accents, dashes and punctuation turned into spaces. */
export function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function knownPlaces(all: Property[]): string[] {
  return [...new Set(all.map((p) => p.location))].sort();
}

export function knownTypes(all: Property[]): string[] {
  return [...new Set(all.map((p) => p.type))].sort();
}

function placeMatches(location: string, place: string): boolean {
  const loc = norm(location);
  const want = norm(place);
  if (!want) return true;
  if (loc.includes(want)) return true;
  // "Kentron, Yerevan" or "Yerevan Kentron": every word must be in the location.
  const words = want.split(" ").filter((w) => w.length > 1);
  return words.length > 0 && words.every((w) => loc.includes(w));
}

export function searchListings(all: Property[], q: SearchQuery): SearchResult {
  const notes: string[] = [];
  const rate = q.currency === "AMD" ? AMD_PER_USD : 1;
  const min = q.priceMin != null ? q.priceMin / rate : undefined;
  const max = q.priceMax != null ? q.priceMax / rate : undefined;

  if (q.currency === "AMD" && (q.priceMin != null || q.priceMax != null)) {
    const parts: string[] = [];
    if (min != null) parts.push(`from about ${usd(min)}`);
    if (max != null) parts.push(`up to about ${usd(max)}`);
    notes.push(
      `The budget was given in drams. Prices on the site are in US dollars; converted with the site's display rate of ${AMD_PER_USD} drams per dollar: ${parts.join(", ")}.`
    );
  }
  if (q.place && !all.some((p) => placeMatches(p.location, q.place!))) {
    notes.push(`No home on the site is in "${q.place}". Places on the site: ${knownPlaces(all).join("; ")}.`);
  }
  if (q.type && !all.some((p) => norm(p.type) === norm(q.type!))) {
    notes.push(`The site has no home of type "${q.type}". Types on the site: ${knownTypes(all).join(", ")}.`);
  }

  // Each test returns null when it passes, or a plain-words difference when it fails.
  const tests: ((p: Property) => string | null)[] = [];
  if (q.listing) {
    tests.push((p) => (p.listingType === q.listing ? null : `it is ${p.listingType === "rent" ? "for rent" : "for sale"}`));
  }
  if (q.place) tests.push((p) => (placeMatches(p.location, q.place!) ? null : `it is in ${p.location}`));
  if (q.type) tests.push((p) => (norm(p.type) === norm(q.type!) ? null : `it is a ${p.type.toLowerCase()}`));
  if (q.bedrooms != null) {
    tests.push((p) => (p.beds === q.bedrooms ? null : `it has ${p.beds} bedrooms`));
  } else if (q.bedroomsAtLeast != null) {
    tests.push((p) => (p.beds >= q.bedroomsAtLeast! ? null : `it has ${p.beds} bedrooms`));
  }
  if (max != null) tests.push((p) => (p.price <= max ? null : `its price is ${priceText(p)}, above the limit`));
  if (min != null) tests.push((p) => (p.price >= min ? null : `its price is ${priceText(p)}, below the range`));

  const scored = all.map((p) => ({ p, differs: tests.map((t) => t(p)).filter((d): d is string => d !== null) }));
  const matches = scored.filter((s) => s.differs.length === 0).map((s) => s.p);
  matches.sort((a, b) => a.price - b.price);

  let closest: SearchResult["closest"] = [];
  if (matches.length === 0 && tests.length > 1) {
    // Nearest real homes: same sale/rent only, fewest differences first, at most 2 differences.
    closest = scored
      .filter((s) => !q.listing || s.p.listingType === q.listing)
      .filter((s) => s.differs.length <= 2)
      .sort((a, b) => a.differs.length - b.differs.length || a.p.price - b.p.price)
      .slice(0, 3)
      .map((s) => ({ home: homeFacts(s.p), differs: s.differs }));
  }

  if (matches.length > MAX_RESULTS) {
    notes.push(`${matches.length} homes match; the ${MAX_RESULTS} lowest-priced are listed. Ask the visitor to narrow the search to see others.`);
  }

  return { total: matches.length, homes: matches.slice(0, MAX_RESULTS).map(homeFacts), closest, notes };
}
