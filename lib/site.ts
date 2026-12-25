// Canonical site URL used for SEO (sitemap, robots, Open Graph, JSON-LD).
//
// Order: the address set by the owner, then Vercel's stable production domain, then the
// address of this one deployment, then localhost. We own no custom domain for Tner, so
// none is written here. A variable that exists but is BLANK counts as absent, and
// anything that does not parse as a web address is skipped, so SITE_URL is always usable.
const origin = (raw?: string, scheme = ""): string | undefined => {
  const v = raw?.trim();
  if (!v) return undefined;
  try {
    return new URL(/^https?:\/\//i.test(v) ? v : scheme + v).toString().replace(/\/+$/, "");
  } catch {
    return undefined;
  }
};

export const SITE_URL =
  origin(process.env.NEXT_PUBLIC_SITE_URL) ??
  origin(process.env.VERCEL_PROJECT_PRODUCTION_URL, "https://") ??
  origin(process.env.VERCEL_URL, "https://") ??
  "http://localhost:3600";
export const SITE_NAME = "Tner";

// Tner is an invented agency. Every page says so in its footer, and the forms say it again.
export const CONCEPT_NOTE =
  "Concept project by Vardan Sahakyan. Tner is not a real agency; homes, people and prices are made up.";

// Contact details that belong to nobody: a visitor must not be able to call or write to a stranger.
export const SAMPLE_PHONE = "+374 00 000 000";
export const SAMPLE_EMAIL = "hello@example.com";
