// Der Test-Renderer und die Bausteine müssen aus demselben Paket kommen wie
// in der Karte, also aus src/app/cards/node_modules.
export * from "../src/app/cards/node_modules/@hubspot/ui-extensions/dist/index.js";
export { createRenderer } from "../src/app/cards/node_modules/@hubspot/ui-extensions/dist/testing/index.js";
export { default as React } from "../src/app/cards/node_modules/react/index.js";

// Gesamter Text eines Knotens samt Kindern. Geschützte Leerzeichen, die die
// Zahlenformate einsetzen, werden zu normalen.
export const textOf = (node) => {
  const own = node.childNodes
    ? node.childNodes.map(textOf).join(" ")
    : (node.text ?? "");
  return own.replace(/[\u00a0\u202f]/g, " ").replace(/\s+/g, " ").trim();
};
export const plain = (value) => String(value).replace(/[\u00a0\u202f]/g, " ");
