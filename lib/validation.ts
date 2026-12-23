import { z } from "zod";

// Server-side validation schemas. Never trust client input.
export const leadSchema = z.object({
  name: z.string().trim().min(1, "Please enter your name").max(120),
  email: z.string().trim().toLowerCase().email("A valid email is required").max(200),
  phone: z
    .string()
    .trim()
    .max(40)
    .refine((v) => v === "" || /^[+()\d\s-]{6,40}$/.test(v), "Enter a valid phone number")
    .optional()
    .or(z.literal("")),
  message: z.string().trim().max(2000).default(""),
  property_id: z.coerce.number().int().positive().nullable().optional(),
  // Honeypot — kept permissive so the route can detect a filled value and return a
  // silent success (never tell bots they were caught).
  company: z.string().max(200).optional(),
});

export const subscribeSchema = z.object({
  email: z.string().trim().toLowerCase().email("Please enter a valid email").max(200),
  company: z.string().max(200).optional(),
});

export type LeadInput = z.infer<typeof leadSchema>;
export type SubscribeInput = z.infer<typeof subscribeSchema>;

// Ladder 6: the admin "save listing" form, validated on the server.
const intField = (min: number, max: number, msg: string) => z.coerce.number({ error: msg }).int(msg).min(min, msg).max(max, msg);
export const listingSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  title: z.string().trim().min(1, "Title is required").max(160),
  location: z.string().trim().min(1, "Location is required").max(160),
  price: intField(1, 1_000_000_000, "Price must be a whole number above 0"),
  type: z.enum(["Apartment", "House", "Villa", "Estate"], { error: "Pick a type" }),
  badge: z.enum(["For Sale", "New", "Available"], { error: "Pick a badge" }),
  beds: intField(0, 50, "Beds must be 0 to 50"),
  baths: intField(0, 50, "Baths must be 0 to 50"),
  area: intField(0, 100_000, "Area must be 0 to 100,000 m²"),
  garage: intField(0, 50, "Garage must be 0 to 50"),
  year_built: intField(0, 2100, "Year must be 0 to 2100"),
  img: z.union([z.literal(""), z.url({ protocol: /^https?$/, error: "Image must be a web address" })]).default(""),
  description: z.string().trim().max(5000).default(""),
  features: z.string().max(2000).default("").transform((s) => s.split(",").map((x) => x.trim()).filter(Boolean)),
  published: z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean()),
});
export type ListingInput = z.infer<typeof listingSchema>;
