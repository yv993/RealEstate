// Test homes for the listing checker. Invented listings with PLANTED problems, so the
// right answers are known and the checker's mistakes can be counted
// (scripts/checker-eval.mjs reads the answers from fixtures.expected.json).
// They join the site's homes only when CHECK_FIXTURES=true. No real person, phone or
// address of a real listing is in here.

import { IMG, type Property } from "../data";

export const fixturesOn = () => (process.env.CHECK_FIXTURES ?? "").trim() === "true";

/** Test homes carry numbers from 901 up, so they can never collide with real ones. */
export const isFixture = (id: number) => id >= 901 && id <= 999;

// What each photo shows (looked at on 2026-12-07):
const PHOTO = {
  woodHouse: "1568605114967-8130f3a36994", // wooden house among trees, evening
  whiteVilla: "1600596542815-ffad4c1539a9", // white modern villa with a pool
  livingPlants: "1502672260266-1c1ef2d93688", // living room with plants
  flatKitchen: "1522708323590-d24dbb6b0267", // flat: kitchen and living room, city through the window
  livingSofa: "1583847268964-b28dc8f51f92", // living room with a grey sofa
  lounge: "1600210492493-0946911123ea", // lounge with tall windows onto trees
  dining: "1560185007-cde436f6a4d0", // dining room with wooden floor
  forest: "1441974231531-c6227db76b6e", // forest
  lake: "1439066615861-d1af74d74000", // lake with a wooden jetty
  city: "1565008576549-57569a49371d", // city from above at sunset
};

const pics = (...ids: string[]) => ids.map((id) => IMG(id, 1200));

const YEREVAN = { lat: 40.1792, lng: 44.5152 };

const base = {
  badge: "For Sale",
  garage: 0,
  listingType: "sale" as const,
  ...YEREVAN,
};

export const FIXTURE_HOMES: Property[] = [
  // ── Good homes: nothing should be found ──────────────────────────────────
  {
    ...base,
    id: 901, price: 165000, title: "Test home: Kentron two-bedroom flat", location: "Yerevan – Kentron",
    type: "Apartment", beds: 2, baths: 1, area: 68, yearBuilt: 2012,
    img: IMG(PHOTO.flatKitchen),
    gallery: pics(PHOTO.livingSofa, PHOTO.dining, PHOTO.city),
    description:
      "A bright two-bedroom flat on the fourth floor of an apartment block in the centre of Yerevan. 68 square metres with one bathroom, an open kitchen and living room, and a view over the city roofs. For sale.",
    features: ["Fourth floor", "Open kitchen", "City view", "Lift"],
  },
  {
    ...base,
    id: 902, price: 210000, title: "Test home: wooden house by the forest", location: "Dilijan",
    type: "House", beds: 3, baths: 2, area: 150, yearBuilt: 2018, garage: 1, lat: 40.7409, lng: 44.8631,
    img: IMG(PHOTO.woodHouse),
    gallery: pics(PHOTO.lounge, PHOTO.forest),
    description:
      "A detached wooden house at the edge of the forest in Dilijan. Three bedrooms, two bathrooms and about 150 square metres over two floors, with a lounge that looks onto the trees and a garage for one car.",
    features: ["Detached house", "Forest edge", "Garage for one car", "Fireplace"],
  },
  {
    ...base,
    id: 903, price: 900, title: "Test home: three-room flat near Komitas", location: "Yerevan – Arabkir",
    type: "Apartment", beds: 2, baths: 1, area: 74, yearBuilt: 2008, badge: "For Rent", listingType: "rent", rentPeriod: "month",
    img: IMG(PHOTO.livingPlants),
    gallery: pics(PHOTO.dining, PHOTO.flatKitchen),
    description:
      "A three-room apartment (two bedrooms and a living room) for long-term rent in Arabkir. 74 square metres on the third floor, one bathroom, furnished, with plenty of light. Rent is paid monthly.",
    features: ["3-room layout", "Furnished", "Third floor", "Long-term rent"],
  },

  // ── Planted problems in the text ─────────────────────────────────────────
  {
    ...base,
    id: 904, price: 150000, title: "Test home: family flat with three bedrooms", location: "Yerevan – Arabkir",
    type: "Apartment", beds: 2, baths: 1, area: 82, yearBuilt: 2015,
    img: IMG(PHOTO.livingSofa),
    gallery: pics(PHOTO.dining, PHOTO.livingPlants),
    description:
      "A family flat with three bedrooms and a separate living room on the fifth floor. 82 square metres, one bathroom, a renovated kitchen and a balcony facing the yard.",
    features: ["Three bedrooms", "Balcony", "Renovated kitchen"],
  },
  {
    ...base,
    id: 905, price: 95000, title: "Test home: studio for long-term rent", location: "Yerevan – Nork",
    type: "Apartment", beds: 1, baths: 1, area: 40, yearBuilt: 2019,
    img: IMG(PHOTO.flatKitchen),
    gallery: pics(PHOTO.livingSofa),
    description:
      "Offered for long-term rent only, not for sale: a compact one-bedroom flat of 40 square metres in a new building in Nork. The tenant pays monthly and a deposit of one month is asked.",
    features: ["For rent", "New building", "One bedroom"],
  },
  {
    ...base,
    id: 906, price: 132000, title: "Test home: spacious 120 m² flat", location: "Yerevan – Arabkir",
    type: "Apartment", beds: 3, baths: 1, area: 85, yearBuilt: 2005,
    img: IMG(PHOTO.dining),
    gallery: pics(PHOTO.livingPlants, PHOTO.livingSofa),
    description:
      "A spacious flat of 120 square metres with three bedrooms and one bathroom on the second floor. Wooden floors, a large dining room and windows on two sides.",
    features: ["120 m²", "Three bedrooms", "Wooden floors"],
  },
  {
    ...base,
    id: 907, price: 140000, title: "Test home: two-bedroom flat near the park", location: "Yerevan – Nork",
    type: "Apartment", beds: 2, baths: 1, area: 70, yearBuilt: 2010,
    img: IMG(PHOTO.livingPlants),
    gallery: pics(PHOTO.flatKitchen, PHOTO.dining),
    description:
      "A two-bedroom flat of 70 square metres near the park in Nork, with one bathroom and a sunny living room. The asking price is $185,000 and the owner is not in a hurry.",
    features: ["Two bedrooms", "Near the park", "Sunny living room"],
  },
  {
    ...base,
    id: 908, price: 240000, title: "Test home: detached house with its own garden", location: "Gyumri",
    type: "Apartment", beds: 4, baths: 2, area: 190, yearBuilt: 1998, lat: 40.7894, lng: 43.8475,
    img: IMG(PHOTO.lounge),
    gallery: pics(PHOTO.dining),
    description:
      "A detached two-storey house standing on its own plot with a garden and fruit trees in Gyumri. Four bedrooms, two bathrooms and about 190 square metres. Not a flat: no shared walls and no neighbours above or below.",
    features: ["Detached house", "Own garden", "Two storeys"],
  },

  // ── The same home listed twice ───────────────────────────────────────────
  {
    ...base,
    id: 909, price: 285000, title: "Test home: corner flat with a view of the Opera", location: "Yerevan – Kentron",
    type: "Apartment", beds: 3, baths: 2, area: 110, yearBuilt: 2016,
    img: IMG(PHOTO.livingSofa),
    gallery: pics(PHOTO.dining, PHOTO.city),
    description:
      "A corner flat on the seventh floor on Tumanyan Street, with two balconies and a direct view of the Opera House. Three bedrooms, two bathrooms and 110 square metres, in a building from 2016 with a lift and a concierge.",
    features: ["Seventh floor", "Two balconies", "View of the Opera House", "Concierge"],
  },
  {
    ...base,
    id: 910, price: 279000, title: "Test home: Tumanyan Street three-bedroom, 7th floor", location: "Yerevan – Kentron",
    type: "Apartment", beds: 3, baths: 2, area: 112, yearBuilt: 2016,
    img: IMG(PHOTO.dining),
    gallery: pics(PHOTO.livingSofa, PHOTO.city),
    description:
      "For sale on Tumanyan Street: a three-bedroom apartment on the 7th floor at the corner of the building. Both balconies look towards the Opera. Two bathrooms, around 112 square metres, built in 2016, concierge at the entrance.",
    features: ["Corner apartment", "7th floor", "Opera view from both balconies", "Built in 2016"],
  },

  // ── Close in numbers, but two different homes ────────────────────────────
  {
    ...base,
    id: 911, price: 120000, title: "Test home: ground-floor flat with a small yard", location: "Yerevan – Davtashen",
    type: "Apartment", beds: 2, baths: 1, area: 70, yearBuilt: 2021, lat: 40.2233, lng: 44.4897,
    img: IMG(PHOTO.livingPlants),
    gallery: pics(PHOTO.flatKitchen),
    description:
      "A two-bedroom flat on the ground floor of a new building from 2021 in the first quarter of Davtashen, with its own small yard behind the living room. 70 square metres, one bathroom.",
    features: ["Ground floor", "Private yard", "New building (2021)"],
  },
  {
    ...base,
    id: 912, price: 124000, title: "Test home: ninth-floor flat above the gorge", location: "Yerevan – Davtashen",
    type: "Apartment", beds: 2, baths: 1, area: 72, yearBuilt: 1986, lat: 40.2251, lng: 44.4921,
    img: IMG(PHOTO.dining),
    gallery: pics(PHOTO.livingSofa),
    description:
      "A renovated two-bedroom flat on the ninth floor of a panel building from 1986 in the fourth quarter of Davtashen, looking over the Hrazdan gorge. 72 square metres, one bathroom, new windows.",
    features: ["Ninth floor", "Gorge view", "Renovated", "Panel building (1986)"],
  },

  // ── Planted problem in the photos ────────────────────────────────────────
  {
    ...base,
    id: 913, price: 98000, title: "Test home: one-bedroom flat on the sixth floor", location: "Yerevan – Kentron",
    type: "Apartment", beds: 1, baths: 1, area: 42, yearBuilt: 2009,
    img: IMG(PHOTO.whiteVilla),
    gallery: pics(PHOTO.livingSofa, PHOTO.lake),
    description:
      "A one-bedroom flat of 42 square metres on the sixth floor of an apartment block in the centre of Yerevan. One bathroom, a small balcony and a lift in the building.",
    features: ["Sixth floor", "Balcony", "Lift"],
  },
];
