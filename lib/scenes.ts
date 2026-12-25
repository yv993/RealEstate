import { IMG } from "./data";

// Real places, checked on their source pages (see PHOTO-CREDITS.md): araratPeak, city,
// cityWide, gyumri. The others are stand-ins, not photos of Armenia: swap an `id` for an
// authentic photo of the exact place when there is one.
export const SCENES = {
  araratPeak: { id: "1600758208050-a22f17dc5bb9", alt: "Yerevan at sunset with Mount Ararat behind the city" },
  mountains: { id: "1506905925346-21bda4d32df4", alt: "Mountain peaks above the clouds" },
  valley: { id: "1464822759023-fed622ff2c3b", alt: "Forested mountain valley" },
  lakeSevan: { id: "1439066615861-d1af74d74000", alt: "Lake with pine forest" },
  dilijanForest: { id: "1441974231531-c6227db76b6e", alt: "Forest path in green light" },
  city: { id: "1745817238923-8b07c1e4b7f9", alt: "Central Yerevan: tree-lined avenue, tuff houses and Mount Ararat" },
  cityWide: { id: "1745817238984-ecdc3877d066", alt: "The roofs of Yerevan with Mount Ararat on the horizon" },
  gyumri: { id: "1624429864426-6630a4f766c9", alt: "Holy Saviour Church in Gyumri, built of black and red tuff" },
  villa: { id: "1602343168117-bb8ffe3e2e9f", alt: "Modern villa with a pool" },
} as const;

export type SceneKey = keyof typeof SCENES;

export const sceneUrl = (key: SceneKey, w = 1900) => IMG(SCENES[key].id, w);

/** Alt text for a gallery photo: a town view says what it shows, a room is "<listing>, photo n". */
export function photoAlt(src: string, title: string, i: number): string {
  const scene = Object.values(SCENES).find((s) => src.includes(s.id));
  return scene ? scene.alt : `${title}, photo ${i + 1}`;
}

/** Link-preview picture: cut to the 1200x630 that messengers and social sites expect. */
export const ogCrop = (unsplashUrl: string) => unsplashUrl.replace(/([?&])w=\d+/, "$1w=1200&h=630");
export const sceneOg = (key: SceneKey) => ({ url: ogCrop(sceneUrl(key, 1200)), width: 1200, height: 630, alt: SCENES[key].alt });
