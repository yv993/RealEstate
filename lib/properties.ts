// Data access for properties. Tries Supabase first; falls back to the static list in
// lib/data.ts whenever Supabase isn't configured or a query fails. This is what lets
// the site work today and "switch on" the database the moment you add your keys.

import { PROPERTIES, IMG, type Property } from "./data";
import { isSupabaseConfigured } from "./supabase/config";
import { createSupabaseReadClient } from "./supabase/server";
import { FIXTURE_HOMES, fixturesOn, isFixture } from "./checker/fixtures";
import { checkedOnOf, getCheck, isHidden, readStore } from "./checker/store";

// Shape rows coming back from Postgres into our Property type.
// Tolerates gallery/features stored as jsonb arrays or plain text.
function mapRow(r: Record<string, unknown>): Property {
  const asArray = (v: unknown): string[] =>
    Array.isArray(v) ? (v as string[]) : typeof v === "string" && v ? JSON.parse(v) : [];
  return {
    id: Number(r.id),
    price: Number(r.price),
    title: String(r.title ?? ""),
    location: String(r.location ?? ""),
    type: String(r.type ?? ""),
    beds: Number(r.beds ?? 0),
    baths: Number(r.baths ?? 0),
    area: Number(r.area ?? 0),
    badge: String(r.badge ?? "For Sale"),
    img: String(r.img ?? IMG("1798110596006-66b13f20c04d")),
    description: String(r.description ?? ""),
    yearBuilt: Number(r.year_built ?? r.yearBuilt ?? 0),
    garage: Number(r.garage ?? 0),
    gallery: asArray(r.gallery),
    features: asArray(r.features),
    listingType: (r.listing_type ?? r.listingType ?? "sale") === "rent" ? "rent" : "sale",
    rentPeriod: (r.rent_period ?? r.rentPeriod) === "month" ? "month" : undefined,
    lat: Number(r.lat ?? 0),
    lng: Number(r.lng ?? 0),
  };
}

// What the listing checker knows about a home decides two things for visitors: a home
// the agent called "not free" is left out, and a home that passed gets its "Checked on" date.
function withChecks(homes: Property[]): Property[] {
  const store = readStore();
  return homes
    .filter((h) => !isHidden(getCheck(store, h.id)))
    .map((h) => ({ ...h, checkedOn: checkedOnOf(getCheck(store, h.id)) }));
}

/** The homes visitors see. */
export async function getProperties(): Promise<Property[]> {
  return withChecks(await getAllHomes());
}

/** Every published home, also the ones hidden as "not free", plus the test homes when
 *  CHECK_FIXTURES=true. For the admin's listing check only. */
export async function getAllHomes(): Promise<Property[]> {
  const homes = await loadHomes();
  return fixturesOn() ? [...homes, ...FIXTURE_HOMES] : homes;
}

async function loadHomes(): Promise<Property[]> {
  if (!isSupabaseConfigured()) return PROPERTIES;
  try {
    const sb = createSupabaseReadClient();
    const { data, error } = await sb
      .from("properties")
      .select("*")
      .eq("published", true)
      .order("created_at", { ascending: false });
    if (error || !data || data.length === 0) return PROPERTIES;
    return data.map(mapRow);
  } catch {
    return PROPERTIES;
  }
}

export async function getPropertyById(id: number): Promise<Property | null> {
  const home = await loadHomeById(id);
  return home ? (withChecks([home])[0] ?? null) : null;
}

async function loadHomeById(id: number): Promise<Property | null> {
  if (isFixture(id)) return fixturesOn() ? (FIXTURE_HOMES.find((p) => p.id === id) ?? null) : null;
  const fallback = PROPERTIES.find((p) => p.id === id) ?? null;
  if (!isSupabaseConfigured()) return fallback;
  try {
    const sb = createSupabaseReadClient();
    const { data, error } = await sb.from("properties").select("*").eq("id", id).single();
    if (error || !data) return fallback;
    return mapRow(data as Record<string, unknown>);
  } catch {
    return fallback;
  }
}
