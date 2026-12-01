// Refait les copies « hors ligne » des données du site, pour ouvrir les pages
// en double-cliquant (adresse file://), sans serveur.
//
// Pourquoi : sur file://, le navigateur refuse fetch("data.json"), mais il accepte
// <script src="…">. Chaque copie est donc un petit fichier JS qui range le contenu
// dans window.PRISME_HORS_LIGNE ; app.js (fonction chargerDonnees) la lit à la place de fetch.
//
// À relancer après chaque modification de data.json, pays.json ou images/carte-monde.svg :
//   node "Lgbt encyclopédie/serveur/hors-ligne.mjs"

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const site = join(dirname(fileURLToPath(import.meta.url)), "..", "site");
const dossier = join(site, "hors-ligne");
mkdirSync(dossier, { recursive: true });

for (const chemin of ["data.json", "pays.json", "images/carte-monde.svg"]) {
  const contenu = readFileSync(join(site, chemin), "utf8");
  if (chemin.endsWith(".json")) {
    JSON.parse(contenu); // s'arrête ici si le JSON est cassé
  }
  const sortie = join(dossier, basename(chemin) + ".js");
  writeFileSync(sortie,
    "// Copie de " + chemin + " pour ouvrir le site sans serveur. Ne pas modifier :\n" +
    "// refaite par serveur/hors-ligne.mjs.\n" +
    "window.PRISME_HORS_LIGNE = window.PRISME_HORS_LIGNE || {};\n" +
    "window.PRISME_HORS_LIGNE[" + JSON.stringify(chemin) + "] = " + JSON.stringify(contenu) + ";\n");
  console.log("✓ hors-ligne/" + basename(chemin) + ".js");
}
