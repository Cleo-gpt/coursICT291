// Fabrique un fichier de traduction par langue (site/langues/de.js, it.js…) à partir de interface.tsv.
//
// interface.tsv : une ligne par texte du site, une colonne par langue (s'ouvre dans Numbers ou Excel).
//   - la colonne « fr » est le texte exact tel qu'il apparaît sur le site ;
//   - {n} remplace un nombre, {x}, {y}, {j} un texte variable (nom de pays, date…) ;
//   - une case vide = pas encore traduit : le texte reste en français.
// Ajouter une langue : ajouter une colonne (code à 2 lettres : es, pt, nl…), relancer ce script,
// puis ajouter la langue dans LANGUES (site/app.js).
//   node "Lgbt encyclopédie/serveur/traductions/generer.mjs"
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const lignes = readFileSync(new URL("interface.tsv", import.meta.url), "utf8").trim().split("\n").map(l => l.split("\t"));
const [entete, ...textes] = lignes;
const dossier = new URL("../../site/langues/", import.meta.url);
mkdirSync(dossier, { recursive: true });

entete.forEach((langue, colonne) => {
  if (langue === "fr") {
    return; // le français est le texte de départ du site
  }
  const traductions = {};
  let manquants = 0;
  for (const ligne of textes) {
    if (ligne[colonne] && ligne[colonne].trim() !== "") {
      traductions[ligne[0]] = ligne[colonne].trim();
    } else {
      manquants++;
    }
  }
  writeFileSync(new URL(langue + ".js", dossier),
    "// Traductions « " + langue + " » de Prisme. Ne pas modifier ici : refait par serveur/traductions/generer.mjs\n"
    + "// à partir de serveur/traductions/interface.tsv.\n"
    + "window.PRISME_TRADUCTIONS = " + JSON.stringify(traductions, null, 1) + ";\n");
  console.log("✓ langues/" + langue + ".js : " + Object.keys(traductions).length + " textes" + (manquants ? ", " + manquants + " pas encore traduits" : ""));
});
