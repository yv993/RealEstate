// Tner — shared content data (Armenia edition, EstateDesg styling)
export const IMG = (id: string, w?: number) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w || 900}&q=80`;

export type Property = {
  id: number;
  price: number;
  title: string;
  location: string;
  type: string;
  beds: number;
  baths: number;
  area: number;
  badge: string;
  img: string;
  description: string;
  yearBuilt: number;
  garage: number;
  gallery: string[];
  features: string[];
  listingType: "sale" | "rent";
  rentPeriod?: "month";
  lat: number;
  lng: number;
  /** Date (YYYY-MM-DD) the listing checker last passed this home. Set in lib/properties.ts. */
  checkedOn?: string;
};

// One real view of the home's town (ids mirror lib/scenes; places are in PHOTO-CREDITS.md).
const TOWN_VIEWS: [town: string, id: string][] = [
  ["Dilijan", "1569782750398-1869dd3af2a7"],
  ["Ijevan", "1650315818935-02dabf6dc4f1"],
  ["Tsaghkadzor", "1569510335965-65472aa0a2e9"],
  ["Sevan", "1702675231835-ba8c6136b173"],
  ["Jermuk", "1655115149045-186d22346c9e"],
  ["Goris", "1788013121612-033dbc9c9854"],
  ["Gyumri", "1624429864426-6630a4f766c9"],
  ["Yerevan", "1745817238923-8b07c1e4b7f9"],
];

// The photos of one listing all show ONE home (see PHOTO-CREDITS.md). The first is the main photo.
const HOME_PHOTOS: Record<number, string[]> = {
  1: ["1781249144484-f5969c55e54e", "1781249144389-4174c1164955", "1781249144411-e6495e75e889", "1781249144562-e15ab4c9f63c", "1781249144056-ec397e444dfa", "1781249144499-b71924068997"],
  2: ["1723641879750-2d20ba870838", "1723641879914-8656257f9d6d", "1723642608844-1cb74dc9db8b", "1723641878237-1d7f3938cf66", "1723641878318-5936bb4128d6", "1723641881915-1408533a4f0f"],
  3: ["1797676862903-5e9a14628f8f", "1797677019067-2a393ebda6b0", "1797677019011-8d4af579e3c6", "1797676862158-d1203d76152e", "1797677021497-8037fcb4240c", "1797677102756-c3ec5d6b0335"],
  4: ["1721396187218-12a4cf714f43", "1721396187252-3450d33e9b6a", "1721396187088-13ba0f61c2a2", "1721396185307-345bcdedddf5", "1721396187256-7bbc8bdde7a6"],
  5: ["1798110596006-66b13f20c04d", "1798110536560-22012d4c0333", "1798110537002-844539472503", "1798110595878-b20f2072f50d"],
  6: ["1760290014494-0ab005d12a2e"],
  7: ["1723641878881-a0b2ccb38d8f", "1723641876214-9e5c38ddbaec", "1723641876143-e92eb116a51c", "1723641875981-23e42c1ab303", "1723641876027-3d177693dbe0", "1723641876387-d91c3edc1da7"],
  8: ["1760290014244-bad33296686e", "1760290015028-30961439b717"],
  9: ["1797955802100-fcaef51f9203", "1797955802298-1a07b5e11167", "1797955802051-b1c9bc15adde"],
  10: ["1723810738106-76eba8306dbf", "1723810737893-d99e970751b2", "1723810740493-d0eadeac982c", "1723810738247-8ac3b1a421f7", "1723810740471-bf12e6bf3ec1"],
  11: ["1682418460684-673bb7293f65", "1682418460518-848f7aa242bb", "1682418460482-4554cced7be9", "1682418460489-46ae0ae7617a", "1682418460530-e44b20890394", "1682418460531-251ac2b522fe"],
  12: ["1697462247934-47afc5541494", "1697462247955-48cbe944f703", "1697462247834-7d55761daea3", "1697462247859-4c490d6c5c88", "1697462247996-51fdc8a1fe0a", "1697462248408-25479e5acfb0"],
  13: ["1722248214599-893454399a65", "1722248214740-d35304c6ca2c", "1722248214956-94aa1d68e3c3", "1722248214832-fa6c0ca0b360"],
  14: ["1750764611091-93ac9e7d4c92", "1750764484555-58d055fdd2c7", "1750764515068-80d222d974bb", "1750764673942-11e683ec65b0", "1750764766618-0c47bb1802f1", "1750764788063-24d3f59f6d85"],
  15: ["1723639906488-1761847f6474", "1723639908612-c71387a4300a", "1723639906393-21b1c747c6ad", "1723639906129-5bb6f4a9f6f6", "1723639906020-fba69b4c4915", "1723639905979-1e7d92fe1202"],
  16: ["1738748444626-ed333be8afc7", "1738748444653-2fb1388aef1a", "1738748444659-f8975b12ce57", "1738748444571-6a4eb319e02c", "1738748444551-2f0819de6faa", "1738748444626-08b04513bcac"],
  17: ["1645596353091-347b8e88dde5", "1645640931740-165bc2a57db9", "1645640932680-8967074c34b5", "1645640933327-95292d974940", "1645640929991-867520dce42a"],
  18: ["1723640587099-5ca8edb55d21", "1723640586645-908f799fc818", "1723640588032-530a5399af75", "1723640588221-382227473f6a", "1723640586570-9d34c262ecfe"],
  19: ["1723639907747-557d9a7a6e97", "1723639907256-637c40886953", "1723639905650-816f149bc8b6", "1723639905413-a4f1c4347d71", "1723639905478-cb28cdb60aa2"],
  20: ["1737103515455-ce1751de5868", "1737103515192-b7e7226b1054", "1737103515275-ebc1b6934c13", "1737103515231-42e0200a1ac7", "1737103515295-cabd3696cd8f"],
};

/** The home's own photos, then one view of its town. */
function buildGallery(p: { id: number; location: string }): string[] {
  const town = TOWN_VIEWS.find(([name]) => p.location.includes(name));
  return [...HOME_PHOTOS[p.id], ...(town ? [town[1]] : [])].map((id) => IMG(id, 1200));
}

/** Formats a price, adding "/ month" for rentals. */
export function formatPrice(p: Pick<Property, "price" | "listingType" | "rentPeriod">) {
  const base = "$" + p.price.toLocaleString("en-US");
  return p.listingType === "rent" ? `${base} / ${p.rentPeriod ?? "month"}` : base;
}

const RAW: Omit<Property, "lat" | "lng" | "img" | "gallery">[] = [
  // ---- For sale -----------------------------------------------------------
  {
    id: 1, listingType: "sale", price: 285000, title: "Kentron Central Apartment", location: "Yerevan – Kentron",
    type: "Apartment", beds: 3, baths: 2, area: 110, badge: "For Sale",
    yearBuilt: 2018, garage: 1,
    description:
      "A bright apartment just steps from Republic Square and the Cascade, in the lively heart of Yerevan. Tall windows, a renovated kitchen, and a balcony overlooking the tree-lined avenue make city living feel calm.",
    features: ["Renovated kitchen", "City-center location", "Balcony over the avenue", "Central heating", "Walk to the Cascade", "Secure entrance"],
  },
  {
    id: 2, listingType: "sale", price: 340000, title: "Arabkir Hillside Home", location: "Yerevan – Arabkir",
    type: "House", beds: 4, baths: 2, area: 180, badge: "For Sale",
    yearBuilt: 2016, garage: 2,
    description:
      "A family house on the quiet uphill streets of Arabkir, with a private garden and clear views toward Mount Ararat. Spacious rooms, warm finishes, and a calm setting just minutes from the city center.",
    features: ["Mount Ararat views", "Private garden", "Two-car garage", "Quiet district", "Underfloor heating", "Storage cellar"],
  },
  {
    id: 3, listingType: "sale", price: 410000, title: "Dilijan Forest Villa", location: "Dilijan",
    type: "Villa", beds: 4, baths: 3, area: 260, badge: "New",
    yearBuilt: 2021, garage: 2,
    description:
      "A serene villa tucked into the forests of Dilijan — Armenia's \"Little Switzerland.\" Glass walls, warm timber, and a wraparound terrace bring the green hills right to your door.",
    features: ["Forest setting", "Floor-to-ceiling windows", "Wraparound terrace", "Mountain spring water", "Two-car garage", "Floor heating"],
  },
  {
    id: 4, listingType: "sale", price: 365000, title: "Tsaghkadzor Slope Chalet", location: "Tsaghkadzor",
    type: "House", beds: 4, baths: 2, area: 210, badge: "For Sale",
    yearBuilt: 2019, garage: 1,
    description:
      "A mountain chalet moments from the Tsaghkadzor ropeway and ski slopes. A double-height dining room, timber walls, and balconies built for fresh alpine mornings year-round.",
    features: ["Near the ski ropeway", "Mountain views", "Timber interior", "Ski storage", "Sunny balconies", "Central heating"],
  },
  {
    id: 5, listingType: "sale", price: 520000, title: "Lake Sevan View Estate", location: "Sevan",
    type: "Estate", beds: 5, baths: 3, area: 380, badge: "Available",
    yearBuilt: 2020, garage: 3,
    description:
      "An elegant estate set above the blue expanse of Lake Sevan, with landscaped grounds, a long pool, and terraces for summer evenings. Generous living spaces and a guest suite make it ideal for gatherings.",
    features: ["Lake Sevan views", "Landscaped grounds", "Three-car garage", "Large terrace", "Guest suite", "Underfloor heating"],
  },
  {
    id: 6, listingType: "sale", price: 145000, title: "Gyumri Heritage House", location: "Gyumri",
    type: "House", beds: 4, baths: 2, area: 200, badge: "For Sale",
    yearBuilt: 2002, garage: 1,
    description:
      "A characterful house in Gyumri's historic Kumayri district, built from the city's signature black-and-red tuff stone. Carefully restored interiors keep the craftsmanship while adding modern comfort.",
    features: ["Historic tuff stone", "Kumayri old district", "Restored interiors", "Inner courtyard", "Carved wood details", "Central location"],
  },
  {
    id: 7, listingType: "sale", price: 295000, title: "Jermuk Spa Villa", location: "Jermuk",
    type: "Villa", beds: 4, baths: 3, area: 240, badge: "New",
    yearBuilt: 2022, garage: 2,
    description:
      "A restful villa in the spa town of Jermuk, famous for its mineral springs and mountain air. Light-filled rooms, an outdoor hot tub, and a big terrace under the open mountain sky.",
    features: ["Near mineral springs", "Clean mountain air", "Outdoor hot tub", "Two-car garage", "Large terrace", "Open kitchen"],
  },
  {
    id: 8, listingType: "sale", price: 98000, title: "Goris Stone Cottage", location: "Goris",
    type: "House", beds: 3, baths: 1, area: 140, badge: "Available",
    yearBuilt: 2005, garage: 0,
    description:
      "A traditional stone cottage in Goris, framed by dramatic mountain valleys near the cave village of Old Khndzoresk. A fruit garden, a wood stove, and a quiet pace make it a true escape.",
    features: ["Traditional stone build", "Mountain valley views", "Fruit garden", "Wood stove", "Quiet setting", "Near Old Khndzoresk"],
  },
  {
    id: 9, listingType: "sale", price: 260000, title: "Ijevan Valley Retreat", location: "Ijevan",
    type: "Estate", beds: 4, baths: 3, area: 300, badge: "For Sale",
    yearBuilt: 2017, garage: 2,
    description:
      "A green retreat in the forested Tavush region, overlooking the Aghstev river valley near Ijevan. Wide terraces, an orchard, and birdsong make it a peaceful base in Armenia's north-east.",
    features: ["Tavush forest views", "River valley setting", "Two-car garage", "Fruit orchard", "Sun terrace", "Floor heating"],
  },

  // ---- For rent -----------------------------------------------------------
  {
    id: 10, listingType: "rent", rentPeriod: "month", price: 1400, title: "Cascade District Apartment", location: "Yerevan – Kentron",
    type: "Apartment", beds: 2, baths: 1, area: 85, badge: "For Rent",
    yearBuilt: 2019, garage: 0,
    description:
      "A fully furnished apartment beside the Cascade Complex, in the most walkable part of Yerevan. Bright, modern, and ready to move into, with cafés and galleries right outside the door.",
    features: ["Furnished", "Beside the Cascade", "Air conditioning", "Balcony", "Elevator building", "Central heating"],
  },
  {
    id: 11, listingType: "rent", rentPeriod: "month", price: 900, title: "Arabkir Modern Flat", location: "Yerevan – Arabkir",
    type: "Apartment", beds: 2, baths: 1, area: 70, badge: "For Rent",
    yearBuilt: 2020, garage: 0,
    description:
      "A newly renovated flat on a calm Arabkir street, fully furnished and ready for comfortable everyday living. Close to shops, schools, and quick transport into the city center.",
    features: ["Furnished", "Newly renovated", "Quiet street", "Balcony", "Parking nearby", "Internet ready"],
  },
  {
    id: 12, listingType: "rent", rentPeriod: "month", price: 1100, title: "Dilijan Garden House", location: "Dilijan",
    type: "House", beds: 3, baths: 2, area: 150, badge: "For Rent",
    yearBuilt: 2018, garage: 1,
    description:
      "A cozy house with a private garden on the forested edge of Dilijan, perfect for a longer stay in nature. Tall windows, a wide deck, and spring-fresh air just outside town.",
    features: ["Private garden", "Forest setting", "Wide deck", "Off-street parking", "Furnished", "Mountain spring water"],
  },
  {
    id: 13, listingType: "rent", rentPeriod: "month", price: 750, title: "Sevan Lakeside Cabin", location: "Sevan",
    type: "House", beds: 2, baths: 1, area: 95, badge: "For Rent",
    yearBuilt: 2017, garage: 1,
    description:
      "A simple, charming cabin a short walk from the shores of Lake Sevan. Log walls, a sunny terrace, and wide water views make it a favourite for seasonal getaways.",
    features: ["Walk to Lake Sevan", "Log walls", "Sun terrace", "Furnished", "Off-street parking", "Great for summers"],
  },
  {
    id: 14, listingType: "rent", rentPeriod: "month", price: 2200, title: "Nork Panorama Apartment", location: "Yerevan – Nork",
    type: "Apartment", beds: 3, baths: 2, area: 130, badge: "For Rent",
    yearBuilt: 2021, garage: 1,
    description:
      "A premium apartment on the Nork heights with panoramic views across Yerevan to Mount Ararat. Fully furnished, with two balconies, underground parking, and a building concierge.",
    features: ["Panoramic city views", "Furnished", "Underground parking", "Two balconies", "Air conditioning", "Concierge"],
  },

  // ---- New listings -------------------------------------------------------
  {
    id: 15, listingType: "sale", price: 310000, title: "Nork Garden Apartment", location: "Yerevan – Nork",
    type: "Apartment", beds: 3, baths: 2, area: 125, badge: "New",
    yearBuilt: 2022, garage: 1,
    description:
      "A bright, contemporary apartment on the green Nork heights, with a generous balcony framing the Yerevan skyline and Mount Ararat beyond. Move-in ready, with quality finishes throughout.",
    features: ["Ararat views", "Large balcony", "Modern finishes", "Underground parking", "Air conditioning", "Quiet street"],
  },
  {
    id: 16, listingType: "rent", rentPeriod: "month", price: 1600, title: "Opera District Flat", location: "Yerevan – Kentron",
    type: "Apartment", beds: 2, baths: 1, area: 92, badge: "For Rent",
    yearBuilt: 2020, garage: 0,
    description:
      "A stylish furnished flat steps from the Opera House and Northern Avenue, in the most walkable part of Yerevan. Cafés, parks, and galleries are all at your doorstep.",
    features: ["Furnished", "By the Opera House", "Walk to Northern Avenue", "Air conditioning", "Elevator building", "Central heating"],
  },
  {
    id: 17, listingType: "sale", price: 390000, title: "Pine Slope Chalet", location: "Tsaghkadzor",
    type: "House", beds: 4, baths: 3, area: 230, badge: "For Sale",
    yearBuilt: 2021, garage: 2,
    description:
      "A warm timber-and-stone chalet on a pine slope above Tsaghkadzor, moments from the ropeway. A vaulted living room, a stone hearth, and wide windows for crisp mountain mornings.",
    features: ["Near the ski ropeway", "Stone fireplace", "Vaulted living room", "Two-car garage", "Mountain views", "Ski storage"],
  },
  {
    id: 18, listingType: "rent", rentPeriod: "month", price: 550, title: "Vardanants Square Loft", location: "Gyumri",
    type: "Apartment", beds: 2, baths: 1, area: 80, badge: "For Rent",
    yearBuilt: 2019, garage: 0,
    description:
      "A characterful loft on historic Vardanants Square in Gyumri's Kumayri district, blending black-tuff heritage with a renovated, light-filled interior. Great value in Armenia's creative second city.",
    features: ["Historic Kumayri district", "Renovated interior", "High ceilings", "Furnished", "Central location", "Great value"],
  },
  {
    id: 19, listingType: "sale", price: 470000, title: "Sevan Bay Villa", location: "Sevan",
    type: "Villa", beds: 5, baths: 3, area: 360, badge: "Available",
    yearBuilt: 2020, garage: 2,
    description:
      "A bright villa above Lake Sevan with wide water views, landscaped grounds, and an airy great room made for gatherings. Cool summers and a relaxed pace, an easy drive from Yerevan.",
    features: ["Lake Sevan views", "Landscaped grounds", "Great room", "Two-car garage", "Underfloor heating", "Guest suite"],
  },
  {
    id: 20, listingType: "rent", rentPeriod: "month", price: 1050, title: "Komitas Avenue Apartment", location: "Yerevan – Arabkir",
    type: "Apartment", beds: 2, baths: 1, area: 78, badge: "For Rent",
    yearBuilt: 2018, garage: 0,
    description:
      "A comfortable, furnished apartment on leafy Komitas Avenue in Arabkir — close to shops, schools, and quick transport into the centre. An easy, everyday Yerevan home.",
    features: ["Furnished", "On Komitas Avenue", "Quiet & leafy", "Balcony", "Parking nearby", "Internet ready"],
  },
];

// Approximate town or district coordinates for the sample listings (lat, lng).
const COORDS: Record<number, { lat: number; lng: number }> = {
  1: { lat: 40.1792, lng: 44.5152 }, // Yerevan – Kentron
  2: { lat: 40.207, lng: 44.49 }, // Yerevan – Arabkir
  3: { lat: 40.74, lng: 44.862 }, // Dilijan
  4: { lat: 40.53, lng: 44.719 }, // Tsaghkadzor
  5: { lat: 40.556, lng: 44.951 }, // Sevan
  6: { lat: 40.7894, lng: 43.8475 }, // Gyumri
  7: { lat: 39.841, lng: 45.673 }, // Jermuk
  8: { lat: 39.511, lng: 46.338 }, // Goris
  9: { lat: 40.879, lng: 45.147 }, // Ijevan
  10: { lat: 40.188, lng: 44.515 }, // Yerevan – Kentron (Cascade)
  11: { lat: 40.209, lng: 44.488 }, // Yerevan – Arabkir
  12: { lat: 40.742, lng: 44.86 }, // Dilijan
  13: { lat: 40.553, lng: 44.954 }, // Sevan
  14: { lat: 40.185, lng: 44.54 }, // Yerevan – Nork
  15: { lat: 40.187, lng: 44.545 }, // Yerevan – Nork
  16: { lat: 40.183, lng: 44.513 }, // Yerevan – Kentron (Opera)
  17: { lat: 40.531, lng: 44.717 }, // Tsaghkadzor
  18: { lat: 40.788, lng: 43.846 }, // Gyumri
  19: { lat: 40.558, lng: 44.953 }, // Sevan
  20: { lat: 40.208, lng: 44.487 }, // Yerevan – Arabkir
};

// Main photo and gallery come from HOME_PHOTOS.
export const PROPERTIES: Property[] = RAW.map((p) => ({
  ...p,
  ...COORDS[p.id],
  img: IMG(HOME_PHOTOS[p.id][0]),
  gallery: buildGallery(p),
}));

/** "Yerevan – Kentron" and "Yerevan – Nork" are one town. */
const townOf = (location: string) => location.split("–")[0].trim();

/** Numbers for the stat bands, counted from the homes on the site. Nothing here is a claim. */
export function homeStats(homes: Pick<Property, "location" | "listingType">[]) {
  return [
    { value: homes.length, label: "Sample homes" },
    { value: new Set(homes.map((h) => townOf(h.location))).size, label: "Towns & cities" },
    { value: homes.filter((h) => h.listingType === "sale").length, label: "Homes to buy" },
    { value: homes.filter((h) => h.listingType === "rent").length, label: "Homes to rent" },
  ];
}

export const FAQS = [
  { q: "What types of properties do you offer?",
    a: "We focus on homes across Armenia — apartments in central Yerevan, family houses in Arabkir and Nork, and getaways in Dilijan, Tsaghkadzor, and by Lake Sevan. You can buy or rent, on a wide range of budgets." },
  { q: "How do I know if a property is a good investment?",
    a: "Compare it with similar homes in the same place: price, area, year built and condition. Save the ones you like, put them side by side with Compare, and use the mortgage calculator on each home's page to see the monthly cost." },
  { q: "Do I need a real estate agent in Armenia?",
    a: "No, you can buy or sell on your own. An agent helps with finding homes, viewings, price talks and the paperwork. Ask about the fee before you start." },
  { q: "What's the process for buying a property?",
    a: "Search, viewing, a written agreement, then registration of the sale at the Cadastre Committee. Check the seller's ownership papers before you sign or pay anything." },
  { q: "Can I tour a property before deciding?",
    a: "Yes. Open the home's page, press the booking button, and choose the day and time that suit you." },
];
