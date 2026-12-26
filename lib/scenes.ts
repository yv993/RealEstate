import { IMG } from "./data";

// Every place here is real and in Armenia, checked on its source page (see PHOTO-CREDITS.md).
// Only `villa` is a sample home from another country.
export const SCENES = {
  araratPeak: { id: "1600758208050-a22f17dc5bb9", alt: "Yerevan at sunset with Mount Ararat behind the city" },
  mountains: { id: "1569510335965-65472aa0a2e9", alt: "Chairlift over the snowy slopes of Tsaghkadzor" },
  valley: { id: "1662920186973-bfe1b72b2090", alt: "River in the green Arevatsag canyon in northern Armenia" },
  lakeSevan: { id: "1702675231835-ba8c6136b173", alt: "Lake Sevan seen from the Sevanavank hill" },
  dilijanForest: { id: "1569782750398-1869dd3af2a7", alt: "Forest lake near Dilijan" },
  jermuk: { id: "1655115149045-186d22346c9e", alt: "The Jermuk waterfall between basalt cliffs" },
  goris: { id: "1788013121612-033dbc9c9854", alt: "Houses of Goris below its rock spires" },
  ijevan: { id: "1650315818935-02dabf6dc4f1", alt: "Sheep on the green hills near Ijevan" },
  city: { id: "1745817238923-8b07c1e4b7f9", alt: "Central Yerevan: tree-lined avenue, tuff houses and Mount Ararat" },
  cityWide: { id: "1745817238984-ecdc3877d066", alt: "The roofs of Yerevan with Mount Ararat on the horizon" },
  gyumri: { id: "1624429864426-6630a4f766c9", alt: "Holy Saviour Church in Gyumri, built of black and red tuff" },
  villa: { id: "1798110595878-b20f2072f50d", alt: "Stone house with a garden path in the evening sun" },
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
