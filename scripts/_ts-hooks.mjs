// Lets plain Node (22.15 or newer) load this project's TypeScript files for the test
// runners: it finds "./file" and "@/lib/file" imports that carry no file ending.
// Node itself removes the types. Nothing is installed.

import fs from "node:fs";
import path from "node:path";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

registerHooks({
  resolve(specifier, context, nextResolve) {
    let target = null;
    if (specifier.startsWith("@/")) target = path.join(ROOT, specifier.slice(2));
    else if (specifier.startsWith(".") && context.parentURL?.startsWith("file:")) {
      target = path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier);
    }
    if (target && !/\.(ts|tsx|mjs|js|json)$/.test(target)) {
      for (const end of [".ts", ".tsx", "/index.ts"]) {
        if (fs.existsSync(target + end)) return nextResolve(pathToFileURL(target + end).href, context);
      }
    }
    return nextResolve(specifier, context);
  },
});
