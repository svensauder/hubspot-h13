// Lässt Node die .jsx-Dateien der Karte laden: wandelt JSX mit esbuild um.
// Start über: node --import ./tests/jsx-loader.mjs --test ...
import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { transformSync } from "esbuild";

registerHooks({
  load(url, context, nextLoad) {
    if (!url.endsWith(".jsx")) return nextLoad(url, context);
    const source = readFileSync(fileURLToPath(url), "utf8");
    const { code } = transformSync(source, { loader: "jsx", format: "esm", jsx: "transform" });
    return { format: "module", source: code, shortCircuit: true };
  },
});
