// What stands in a photo's place while it loads: one warm-grey pixel, stretched.
// Given to next/image as the placeholder itself, not as "blur": the blur filter over one flat
// colour looks the same but costs the graphics card a long frame for every photo.
export const PLAIN = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mPMnf+/HgAGgQK13E8AlQAAAABJRU5ErkJggg==" as const;
