// Fabrique les icônes de Prisme (favicon) : le rond arc-en-ciel du logo (.logo-rond dans style.css).
// SVG n'a pas de dégradé « conique » : on le dessine avec 180 petites parts de tarte,
// chacune de la couleur du dégradé à cet angle.
//   node "Lgbt encyclopédie/serveur/favicon.mjs"
// Les PNG (Safari, écran d'accueil iPhone) sont faits à partir de ce SVG par playwright, s'il est installé.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const COULEURS = ["#e5484d", "#f5a524", "#f5d90a", "#3fb56b", "#3b82d6", "#6b3fd4", "#d44fa8", "#e5484d"];
const PARTS = 180;

function rvb(hex) {
  return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
}
function couleurA(t) { // t de 0 à 1, dans le sens des aiguilles d'une montre depuis le haut
  const position = t * (COULEURS.length - 1);
  const i = Math.min(Math.floor(position), COULEURS.length - 2);
  const a = rvb(COULEURS[i]), b = rvb(COULEURS[i + 1]), f = position - i;
  return "#" + a.map((v, k) => Math.round(v + (b[k] - v) * f).toString(16).padStart(2, "0")).join("");
}
function point(t) {
  const angle = t * 2 * Math.PI;
  return [(32 + 32 * Math.sin(angle)).toFixed(2), (32 - 32 * Math.cos(angle)).toFixed(2)];
}

const parts = [];
for (let n = 0; n < PARTS; n++) {
  const [x1, y1] = point(n / PARTS);
  const [x2, y2] = point((n + 1.6) / PARTS); // un peu de recouvrement : pas de fines lignes entre les parts
  parts.push(`<path d="M32 32L${x1} ${y1}A32 32 0 0 1 ${x2} ${y2}Z" fill="${couleurA((n + 0.5) / PARTS)}"/>`);
}
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><title>Prisme</title>`
  + `<clipPath id="rond"><circle cx="32" cy="32" r="32"/></clipPath><g clip-path="url(#rond)">${parts.join("")}</g></svg>\n`;

const dossier = new URL("../site/images/icones/", import.meta.url);
writeFileSync(new URL("favicon.svg", dossier), svg);
console.log("✓ favicon.svg");

// PNG : 32 px (onglet), 180 px (iPhone, fond violet du site car iOS n'aime pas la transparence)
let chromium;
try {
  ({ chromium } = await import("./carte/node_modules/playwright/index.mjs"));
} catch {
  console.log("playwright absent : PNG non refaits (cd serveur/carte && npm install)");
  process.exit(0);
}
const navigateur = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const page = await navigateur.newPage();
for (const [nom, taille, fond, marge] of [["favicon-32.png", 32, "transparent", 0], ["apple-touch-icon.png", 180, "#3a1f6b", 30]]) {
  await page.setViewportSize({ width: taille, height: taille });
  await page.setContent(`<body style="margin:0;background:${fond};display:grid;place-items:center;height:${taille}px">`
    + `<img src="data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}" width="${taille - 2 * marge}" height="${taille - 2 * marge}"></body>`);
  await page.screenshot({ path: fileURLToPath(new URL(nom, dossier)), omitBackground: fond === "transparent" });
  console.log("✓ " + nom);
}
await navigateur.close();
