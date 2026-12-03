// Baut aus functions-src/ je Function eine einzelne CommonJS-Datei unter
// src/app/functions/. So nutzen Karte und Functions dieselbe Preisrechnung,
// ohne dass HubSpot Dateien außerhalb des Function-Ordners einbinden muss.
// Aufruf: npm run build:functions   (mit --check nur vergleichen)

import { build } from "esbuild";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const FUNCTIONS = { load: "CpqLoad.js", setup: "CpqSetup.js", create: "CpqCreate.js", approve: "CpqApprove.js" };

export async function buildFunction(name) {
  const result = await build({
    entryPoints: [path.join(root, "functions-src", `${name}.js`)],
    bundle: true,
    platform: "node",
    target: "node18",
    format: "cjs",
    write: false,
    legalComments: "none",
    banner: {
      js: `// GENERIERT aus functions-src/${name}.js. Nicht von Hand ändern: npm run build:functions`,
    },
  });
  return result.outputFiles[0].text;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes("--check");
  let stale = 0;
  for (const [name, file] of Object.entries(FUNCTIONS)) {
    const target = path.join(root, "src", "app", "functions", file);
    const code = await buildFunction(name);
    if (check) {
      const current = existsSync(target) ? readFileSync(target, "utf8") : "";
      if (current !== code) {
        console.error(`veraltet: ${file}`);
        stale += 1;
      }
    } else {
      writeFileSync(target, code);
      console.log(`gebaut: ${file}`);
    }
  }
  process.exit(stale ? 1 : 0);
}
