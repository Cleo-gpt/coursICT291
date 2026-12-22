// Prisme : le seul fichier JS du site (pas de type="module").
// s11 : les cartes des manifs sont chargées par fetch depuis data.json
// (voir « s11 : les cartes des manifs viennent de data.json », plus bas).

// ---------- Adresses ----------
// index.html est à la racine du site, les autres pages dans pages/.
// Un chemin comme "data.json" se lirait depuis la page ouverte ; on part donc
// de l'adresse de ce fichier (app.js, à la racine du site) pour la retrouver.
const RACINE = new URL("./", document.currentScript.src);

// "data.json" → http://localhost:8888/data.json, depuis n'importe quelle page
function adresse(chemin) {
  return new URL(chemin, RACINE).href;
}

// ---------- Charger un fichier de données (avec ou sans serveur) ----------
// Avec un serveur (MAMP, http://…) : fetch, comme en s11/1-phare-charge-ses-fiches.
// Sans serveur (double-clic, file://…) : le navigateur bloque fetch, mais pas <script>.
// On charge alors hors-ligne/data.json.js, une copie qui range le texte dans
// window.PRISME_HORS_LIGNE["data.json"]. Copies refaites par serveur/hors-ligne.mjs.
function chargerTexte(chemin) {
  if (location.protocol !== "file:") {
    return fetch(adresse(chemin)).then(function (reponse) {
      if (!reponse.ok) {
        throw new Error("Fichier introuvable : " + chemin + " (code " + reponse.status + ")");
      }
      return reponse.text();
    });
  }
  return new Promise(function (resoudre, rejeter) {
    const copies = window.PRISME_HORS_LIGNE || {};
    if (copies[chemin] !== undefined) {
      resoudre(copies[chemin]); // déjà chargée par une autre partie de la page
      return;
    }
    const script = document.createElement("script");
    script.src = adresse("hors-ligne/" + chemin.split("/").pop() + ".js");
    script.addEventListener("load", function () {
      resoudre(window.PRISME_HORS_LIGNE[chemin]);
    });
    script.addEventListener("error", function () {
      rejeter(new Error("Copie hors ligne introuvable : " + script.src));
    });
    document.head.append(script);
  });
}

function chargerJson(chemin) {
  return chargerTexte(chemin).then(JSON.parse);
}

// ---------- Langues : le site est écrit en français, traduit à l'affichage ----------
// Les traductions sont dans langues/de.js, it.js… (une liste « texte français → traduction »),
// fabriquées par serveur/traductions/generer.mjs à partir de serveur/traductions/interface.tsv.
// Chaque texte de la page (et chaque texte ajouté ensuite par ce fichier) est cherché dans la liste :
// trouvé → traduit, pas trouvé → il reste en français. Rien à changer dans les pages HTML.
// Ajouter une langue : une colonne dans interface.tsv, relancer generer.mjs, puis une ligne ici.
const LANGUES = {
  fr: ["Français", "fr-CH"],
  de: ["Deutsch", "de-CH"],
  it: ["Italiano", "it-CH"],
  rm: ["Rumantsch", "rm-CH"],
  en: ["English", "en-GB"],
  es: ["Español", "es-ES"],
  pt: ["Português", "pt-PT"],
  nl: ["Nederlands", "nl-NL"],
  pl: ["Polski", "pl-PL"],
  sq: ["Shqip", "sq-AL"]
};
const CLE_LANGUE = "prisme-langue";

// Langue choisie dans le menu, sinon celle du navigateur si on l'a, sinon le français
function choisirLangue() {
  const enregistree = lireStockage("local", CLE_LANGUE);
  if (LANGUES[enregistree]) {
    return enregistree;
  }
  for (const preferee of navigator.languages || []) {
    const code = preferee.slice(0, 2).toLowerCase();
    if (LANGUES[code]) {
      return code;
    }
  }
  return "fr";
}

const LANGUE = choisirLangue();
const LOCALE = LANGUES[LANGUE][1]; // pour les dates : "de-CH" → « Di., 1. Dezember »

// Certains navigateurs n'ont pas les noms de jours et de mois en romanche ou en albanais :
// ils écriraient la date en français. On les donne alors nous-mêmes (dimanche en premier).
const DATES_DE_SECOURS = {
  rm: { jours: ["du", "gl", "ma", "me", "gi", "ve", "so"],
    mois: ["schaner", "favrer", "mars", "avrigl", "matg", "zercladur", "fanadur", "avust", "settember", "october", "november", "december"],
    modele: "{j}, {n} da {m}" },
  sq: { jours: ["Die", "Hën", "Mar", "Mër", "Enj", "Pre", "Sht"],
    mois: ["janar", "shkurt", "mars", "prill", "maj", "qershor", "korrik", "gusht", "shtator", "tetor", "nëntor", "dhjetor"],
    modele: "{j}, {n} {m}" }
};
const SECOURS_DATES = Intl.DateTimeFormat.supportedLocalesOf([LOCALE]).length === 0 ? DATES_DE_SECOURS[LANGUE] : undefined;

// « mar 8 décembre », « Di., 8. Dezember », « ma, 8 da december »…
function dateDuJour(date) {
  if (SECOURS_DATES) {
    return SECOURS_DATES.modele.replace("{j}", SECOURS_DATES.jours[date.getDay()])
      .replace("{n}", date.getDate()).replace("{m}", SECOURS_DATES.mois[date.getMonth()]);
  }
  return date.toLocaleDateString(LOCALE, { weekday: "short", day: "numeric", month: "long" });
}
let traductions = {}; // "Calendrier" → "Kalender"
let modeles = [];     // textes avec une partie variable : "Voir les {n} manifs à venir"

// "Voir les {n} manifs à venir" → /^Voir les (\d+) manifs à venir$/ et les noms ["n"]
function preparerModeles() {
  modeles = Object.keys(traductions).filter(function (cle) { return cle.includes("{"); }).map(function (cle) {
    const noms = [];
    const morceaux = cle.split(/\{(\w+)\}/);
    let source = "";
    morceaux.forEach(function (morceau, i) {
      if (i % 2 === 1) {
        noms.push(morceau);
        source += morceau === "n" ? "(\\d+)" : "(.+?)";
      } else {
        source += morceau.replace(/[.*+?^$()|[\]\\]/g, "\\$&");
      }
    });
    return { regex: new RegExp("^" + source + "$"), noms: noms, texte: traductions[cle], fixe: cle.replace(/\{\w+\}/g, "").length };
  });
  // Le modèle le plus précis d'abord (le plus de texte fixe)
  modeles.sort(function (a, b) { return b.fixe - a.fixe; });
}

// Traduit un texte s'il est dans la liste ; garde les espaces autour (« Connecté·e : » + pseudo)
function t(texte) {
  if (LANGUE === "fr" || typeof texte !== "string") {
    return texte;
  }
  const propre = texte.replace(/\s+/g, " ").trim();
  if (propre === "") {
    return texte;
  }
  let resultat = traductions[propre];
  if (resultat === undefined) {
    for (const modele of modeles) {
      const trouve = propre.match(modele.regex);
      if (trouve) {
        resultat = modele.texte.replace(/\{(\w+)\}/g, function (tout, nom) {
          return t(trouve[modele.noms.indexOf(nom) + 1]); // la partie variable peut aussi se traduire
        });
        break;
      }
    }
  }
  if (resultat === undefined) {
    return texte;
  }
  return texte.match(/^\s*/)[0] + resultat + texte.match(/\s*$/)[0];
}

const ATTRIBUTS_TRADUITS = ["placeholder", "aria-label", "title", "alt"];

function horsTraduction(element) {
  return element.closest("script, style, [data-pas-traduire]") !== null;
}

// Traduit un morceau de page : ses textes et ses attributs lus par les lecteurs d'écran
function traduireNoeud(racine) {
  if (racine.nodeType === Node.TEXT_NODE) {
    if (racine.parentElement && !horsTraduction(racine.parentElement)) {
      const traduit = t(racine.nodeValue);
      if (traduit !== racine.nodeValue) {
        racine.nodeValue = traduit;
      }
    }
    return;
  }
  if (racine.nodeType !== Node.ELEMENT_NODE || horsTraduction(racine)) {
    return;
  }
  const parcours = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
  const textes = [];
  while (parcours.nextNode()) {
    textes.push(parcours.currentNode);
  }
  textes.forEach(traduireNoeud);
  for (const element of [racine, ...racine.querySelectorAll("*")]) {
    if (horsTraduction(element)) {
      continue;
    }
    for (const attribut of ATTRIBUTS_TRADUITS) {
      const valeur = element.getAttribute(attribut);
      if (valeur) {
        const traduit = t(valeur);
        if (traduit !== valeur) {
          element.setAttribute(attribut, traduit);
        }
      }
    }
  }
}

function demarrerTraduction() {
  document.documentElement.lang = LANGUE;
  if (LANGUE === "fr") {
    return;
  }
  // La page reste cachée le temps de charger la traduction : pas de français qui clignote
  document.documentElement.classList.add("traduction-en-cours");
  function montrer() {
    document.documentElement.classList.remove("traduction-en-cours");
  }
  setTimeout(montrer, 1500); // au pire, la page s'affiche en français

  const script = document.createElement("script");
  script.src = adresse("langues/" + LANGUE + ".js"); // <script> marche aussi sans serveur (file://)
  script.addEventListener("load", function () {
    traductions = window.PRISME_TRADUCTIONS || {};
    preparerModeles();
    traduireNoeud(document.body);
    document.title = t(document.title);
    // Tout ce que app.js ajoute ou change ensuite (cartes, messages, bulle…) est traduit à son tour
    new MutationObserver(function (changements) {
      for (const changement of changements) {
        if (changement.type === "attributes" || changement.type === "characterData") {
          traduireNoeud(changement.type === "characterData" ? changement.target : changement.target);
        } else {
          changement.addedNodes.forEach(traduireNoeud);
        }
      }
    }).observe(document.body, {
      childList: true, subtree: true, characterData: true,
      attributes: true, attributeFilter: ATTRIBUTS_TRADUITS
    });
    montrer();
  });
  script.addEventListener("error", montrer);
  document.head.append(script);
}

// Menu de langue dans l'en-tête de chaque page (zone-compte, à côté de « Se connecter »)
// Un bouton « drapeau + FR ▾ » qui ouvre une liste (rôle listbox) : souris, doigt et clavier.
// Clavier : Entrée/Espace/↓ ouvrent, ↑ ↓ Début Fin parcourent, Entrée choisit, Échap ferme.
function drapeau(code) {
  const image = document.createElement("img");
  image.src = adresse("icones/drapeaux/" + code + ".svg");
  image.alt = ""; // le code de la langue est écrit juste à côté
  image.width = 20;
  image.height = 20;
  image.className = "drapeau";
  return image;
}

function ajouterMenuLangue() {
  // La traduction n'est pas encore chargée ici : nom du menu dans les 4 langues
  const nomMenu = "Langue · Sprache · Lingua · Language · Idioma · Taal · Język · Gjuha";
  document.querySelectorAll(".zone-compte").forEach(function (zone, numero) {
    const boite = creerElement("div", "choix-langue");
    boite.setAttribute("data-pas-traduire", "");

    const bouton = creerElement("button", "choix-langue-bouton");
    bouton.type = "button";
    bouton.setAttribute("aria-haspopup", "listbox");
    bouton.setAttribute("aria-expanded", "false");
    bouton.setAttribute("aria-label", nomMenu + " : " + LANGUES[LANGUE][0]);
    const fleche = creerElement("span", "fleche", "▾");
    fleche.setAttribute("aria-hidden", "true");
    bouton.append(drapeau(LANGUE), creerElement("span", "code", LANGUE.toUpperCase()), fleche);

    const liste = creerElement("ul", "choix-langue-liste");
    liste.id = "liste-langues-" + numero;
    liste.setAttribute("role", "listbox");
    liste.setAttribute("aria-label", nomMenu);
    liste.hidden = true;
    bouton.setAttribute("aria-controls", liste.id);

    const options = Object.entries(LANGUES).map(function ([code, [nom]]) {
      const option = creerElement("li", "");
      option.setAttribute("role", "option");
      option.setAttribute("aria-selected", String(code === LANGUE));
      option.tabIndex = -1;
      option.lang = code;
      option.dataset.langue = code;
      option.append(drapeau(code), creerElement("span", "code", code.toUpperCase()), creerElement("span", "nom", nom));
      liste.append(option);
      return option;
    });

    function ouvrir() {
      liste.hidden = false;
      bouton.setAttribute("aria-expanded", "true");
      (options.find(function (o) { return o.dataset.langue === LANGUE; }) || options[0]).focus();
    }
    function fermer(rendreFocus) {
      liste.hidden = true;
      bouton.setAttribute("aria-expanded", "false");
      if (rendreFocus) {
        bouton.focus();
      }
    }
    function choisir(code) {
      if (code === LANGUE) {
        fermer(true);
        return;
      }
      ecrireStockage("local", CLE_LANGUE, code);
      location.reload(); // la page repart du français, puis se traduit dans la nouvelle langue
    }

    bouton.addEventListener("click", function () {
      if (liste.hidden) {
        ouvrir();
      } else {
        fermer(true);
      }
    });
    bouton.addEventListener("keydown", function (evenement) {
      if (evenement.key === "ArrowDown" || evenement.key === "ArrowUp") {
        evenement.preventDefault();
        ouvrir();
      }
    });
    liste.addEventListener("click", function (evenement) {
      const option = evenement.target.closest("[role=option]");
      if (option) {
        choisir(option.dataset.langue);
      }
    });
    liste.addEventListener("keydown", function (evenement) {
      const ici = options.indexOf(document.activeElement);
      const aller = { ArrowDown: ici + 1, ArrowUp: ici - 1, Home: 0, End: options.length - 1 }[evenement.key];
      if (aller !== undefined) {
        evenement.preventDefault();
        options[(aller + options.length) % options.length].focus();
      } else if (evenement.key === "Enter" || evenement.key === " ") {
        evenement.preventDefault();
        choisir(document.activeElement.dataset.langue);
      } else if (evenement.key === "Escape") {
        fermer(true);
      } else if (evenement.key === "Tab") {
        fermer(false);
      }
    });
    // Un clic ou un toucher ailleurs ferme la liste
    document.addEventListener("click", function (evenement) {
      if (!liste.hidden && !boite.contains(evenement.target)) {
        fermer(false);
      }
    });

    boite.append(bouton, liste);
    zone.prepend(boite);
  });
}

demarrerTraduction();
ajouterMenuLangue();

// ---------- Style « Coulure » (css/coulure.css) : pot renversé + ruban arc-en-ciel qui ondule jusqu'en bas ----------
const POT_COULURE = '<svg viewBox="0 0 140 140" aria-hidden="true" focusable="false"><defs><clipPath id="corps-pot"><rect x="40" y="50" width="60" height="66" rx="3"/></clipPath></defs>'
  + '<g class="pot-bascule" transform="rotate(-140 70 70)"><path d="M40 54C38 4 102 4 100 54" fill="none" stroke="#c9ccd8" stroke-width="2.5"/>'
  + '<rect x="40" y="50" width="60" height="66" rx="3" fill="#fbfbfd"/><g clip-path="url(#corps-pot)">'
  + [1, 2, 3, 4, 5, 6].map(function (i) { return `<rect x="40" y="${63 + i * 7}" width="60" height="7" style="fill:var(--b${i})"/>`; }).join("")
  + '</g><ellipse cx="70" cy="116" rx="30" ry="8" fill="#e6e8ef"/><ellipse cx="70" cy="50" rx="30" ry="9" fill="#e9ebf2" stroke="#d7dae4" stroke-width="2"/>'
  + '<ellipse cx="70" cy="50" rx="25" ry="6" style="fill:var(--b4)"/></g></svg>';

// Le ruban sort de l'ouverture du pot : chaque bande part d'un point du bord, file dans le sens
// où le pot penche, puis rejoint l'onde qui descend la page. Au premier dessin, la peinture « coule »
// (css/coulure.css) ; ensuite, on change seulement les tracés pour ne pas relancer l'animation.
function dessinerRuban() {
  const ruban = document.querySelector(".ruban-coulure");
  const contenu = document.querySelector(".contenu-principal");
  if (!ruban || !contenu) {
    return;
  }
  const haut = contenu.offsetTop + 46; // assez bas pour que le pot ne touche pas le logo
  // Le ruban (bandes + gouttes) s'arrête avant le bas du contenu, sinon il coule sur le pied de page
  const H = Math.max(170, contenu.offsetTop + contenu.offsetHeight - haut);
  ruban.style.top = haut + "px";
  ruban.setAttribute("viewBox", "0 0 64 " + (H + 60));
  ruban.style.height = (H + 60) + "px";
  // Décalage de 10 px et onde de 6 px : un peu d’air des deux côtés, entre le bord de la page et le texte (62 px)
  const bande = 7, amplitude = 6, onde = 280, bas = H - 150;
  const x = function (y, i) { return 10 + bande * (i + 0.5) + amplitude * Math.sin(y * 2 * Math.PI / onde); };
  const prolonge = [40, 88, 18, 112, 58, 30];
  // Ouverture du pot (pot de 100 px, tourné de -140°), en px du ruban : centre, axe du bord, sens de la coulée
  const bouche = [24.8, -9], bord = [-0.766, -0.643], sens = [-0.64, 0.77];
  const premiere = !ruban.querySelector("path");
  for (let i = 0; i < 6; i++) {
    const fin = bas + prolonge[i];
    const decalage = (2.5 - i) * bande;
    const depart = [bouche[0] + bord[0] * decalage, bouche[1] + bord[1] * decalage];
    let d = "M" + depart[0].toFixed(1) + " " + depart[1].toFixed(1)
      + " C" + (depart[0] + sens[0] * 12).toFixed(1) + " " + (depart[1] + sens[1] * 12).toFixed(1)
      + " " + x(10, i).toFixed(1) + " 10 " + x(28, i).toFixed(1) + " 28";
    for (let y = 34; y <= fin; y += 6) {
      d += " L" + x(y, i).toFixed(1) + " " + y;
    }
    const goutte = [x(fin, i).toFixed(1), fin + 20 + (i % 3) * 7];
    if (premiere) {
      ruban.insertAdjacentHTML("beforeend",
        `<path pathLength="1" d="${d}" fill="none" stroke-width="${bande + 0.6}" stroke-linecap="round" stroke-linejoin="round" style="stroke:var(--b${i + 1});--i:${i}"/>`
        + `<circle cx="${goutte[0]}" cy="${goutte[1]}" r="${3 + (i % 2) * 1.3}" style="fill:var(--b${i + 1});--i:${i}"/>`);
    } else {
      ruban.querySelectorAll("path")[i].setAttribute("d", d);
      ruban.querySelectorAll("circle")[i].setAttribute("cx", goutte[0]);
      ruban.querySelectorAll("circle")[i].setAttribute("cy", goutte[1]);
    }
  }
  if (premiere) {
    peindreRuban();
  }
  document.querySelector(".pot-coulure").style.top = (haut - 70) + "px";
}

// ---------- La peinture qui coule ----------
// Chaque bande a des « filets » : un morceau de peinture qui va de « queue » à « tete », en fraction de la bande
// (0 = sortie du pot, 1 = bout de la bande). Le filet attaché au pot s'allonge quand le pot est renversé ;
// quand on relève le pot, il se détache : sa tête finit de descendre et sa queue la suit, depuis là où la
// peinture en était. Les deux avancent en accélérant, comme avec la pesanteur.
const filets = [[], [], [], [], [], []];
const mouvementCalme = matchMedia("(prefers-reduced-motion: reduce)");
let tempsPrecedent = null;
let peintureAnimee = false;

function vitessePeinture(position) {
  return 0.12 + 1.1 * position; // fraction de bande par seconde : lente au départ, de plus en plus vite
}

// Dessine chaque bande avec ses filets (stroke-dasharray : morceaux de peinture séparés par des vides)
function peindreRuban() {
  const ruban = document.querySelector(".ruban-coulure");
  if (!ruban) {
    return;
  }
  const bandes = ruban.querySelectorAll("path"), gouttes = ruban.querySelectorAll("circle");
  filets.forEach(function (liste, i) {
    if (!bandes[i]) {
      return;
    }
    const morceaux = liste.filter(function (f) { return f.tete - f.queue > 0.0005; })
      .map(function (f) { return [f.queue, f.tete]; })
      .sort(function (x, y) { return x[0] - y[0]; });
    if (!morceaux.length) {
      bandes[i].style.visibility = "hidden";
    } else {
      const motif = [];
      let fin = morceaux[0][0];
      morceaux.forEach(function ([debut, bout]) {
        if (motif.length) {
          motif.push(Math.max(0, debut - fin)); // le vide entre deux filets
        }
        motif.push(bout - Math.max(debut, fin));
        fin = Math.max(fin, bout);
      });
      motif.push(3);
      bandes[i].style.visibility = "";
      bandes[i].style.strokeDasharray = motif.map(function (n) { return n.toFixed(4); }).join(" ");
      bandes[i].style.strokeDashoffset = (-morceaux[0][0]).toFixed(4);
    }
    const goutte = gouttes[i];
    if (goutte) {
      // La goutte tombe quand un filet touche le bout de la bande, et part quand ce filet a fini de passer
      const posee = liste.some(function (f) { return f.tete >= 0.999 && f.queue < 0.96; });
      if (posee) {
        goutte.classList.remove("partie");
        goutte.classList.add("tombee");
      } else if (goutte.classList.contains("tombee")) {
        goutte.classList.replace("tombee", "partie");
      } else if (goutte.classList.contains("partie") && liste.some(function (f) { return f.attache; })) {
        // Nouvelle coulée : la goutte repart d'en haut, sans animation, pour pouvoir tomber à nouveau
        goutte.style.transition = "none";
        goutte.classList.remove("partie");
        goutte.getBoundingClientRect();
        goutte.style.transition = "";
      }
    }
  });
}

function etapePeinture(maintenant) {
  const dt = Math.min(0.05, (maintenant - tempsPrecedent) / 1000);
  tempsPrecedent = maintenant;
  let encore = false;
  filets.forEach(function (liste, i) {
    liste.forEach(function (f) {
      if (f.attenteTete > 0) {
        f.attenteTete -= dt;
      } else {
        f.tete = Math.min(1, f.tete + vitessePeinture(f.tete) * dt);
      }
      if (!f.attache) {
        if (f.attenteQueue > 0) {
          f.attenteQueue -= dt;
        } else {
          f.queue = Math.min(f.tete, f.queue + vitessePeinture(f.queue) * dt);
        }
      }
      encore = encore || f.tete < 1 || !f.attache;
    });
    filets[i] = liste.filter(function (f) { return f.attache || f.queue < 0.999; });
  });
  peindreRuban();
  if (encore) {
    requestAnimationFrame(etapePeinture);
  } else {
    peintureAnimee = false;
  }
}

// verse = true : le pot est renversé, la peinture sort ; false : il est relevé, la peinture finit de couler
function animerPeinture(verse, retard) {
  filets.forEach(function (liste, i) {
    const decalage = retard + i * 0.07; // les bandes partent l'une après l'autre
    if (verse) {
      liste.push({ queue: 0, tete: 0, attache: true, attenteTete: decalage, attenteQueue: 0 });
    } else {
      liste.forEach(function (f) {
        if (f.attache) {
          f.attache = false;
          f.attenteQueue = decalage;
        }
      });
    }
    if (mouvementCalme.matches) { // sans animation : la peinture est là, ou elle n'y est plus
      filets[i] = verse ? [{ queue: 0, tete: 1, attache: true, attenteTete: 0, attenteQueue: 0 }] : [];
    }
  });
  peindreRuban();
  if (!peintureAnimee && !mouvementCalme.matches) {
    peintureAnimee = true;
    tempsPrecedent = performance.now();
    requestAnimationFrame(etapePeinture);
  }
}

function decorerCoulure() {
  const ruban = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  ruban.setAttribute("class", "ruban-coulure");
  ruban.setAttribute("aria-hidden", "true");
  document.body.append(ruban);
  // Le pot est un bouton : un clic le relève (la peinture finit de couler), un autre le renverse à nouveau
  const pot = creerElement("button", "pot-coulure");
  pot.type = "button";
  pot.innerHTML = POT_COULURE;
  document.body.append(pot);
  function nommerPot() {
    const nom = pot.classList.contains("releve") ? "Renverser le pot de peinture" : "Relever le pot de peinture";
    pot.setAttribute("aria-label", nom);
    pot.title = nom;
  }
  nommerPot();
  pot.addEventListener("click", function () {
    pot.classList.add("interactif"); // l'animation du chargement laisse la place aux transitions
    const releve = pot.classList.toggle("releve");
    // Relevé : la peinture s'arrête de sortir dès que le pot se redresse (0,15 s) ;
    // renversé : elle ressort quand le pot a basculé (0,4 s)
    animerPeinture(!releve, releve ? 0.15 : 0.4);
    nommerPot();
  });
  dessinerRuban();
  animerPeinture(true, 0.55); // au chargement : le pot bascule, puis la peinture coule
  // Le contenu change de hauteur (cartes chargées, filtres…) : le ruban suit
  new ResizeObserver(function () { requestAnimationFrame(dessinerRuban); })
    .observe(document.querySelector(".contenu-principal") || document.body);
}

decorerCoulure();

// ---------- Menu « éventail » : un bouton rond ouvre un cercle d'où partent les pages ----------
// La navigation (.nav-site) reste dans le HTML ; ici, elle devient un panneau : arc, traits et pilules
// qui se déploient l'une après l'autre (css/coulure.css). Sans JavaScript, les liens restent en ligne.
const ICONES_MENU = {
  index: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  prints: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
  dico: '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5zM5 19.5A1.5 1.5 0 0 0 6.5 21H19"/><path d="M9 8h6"/>',
  manifs: '<path d="M3 10v4h4l7 4V6l-7 4z"/><path d="M17.5 9a4 4 0 0 1 0 6"/>',
  voyager: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  ressources: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>'
};

function ajouterMenuEventail() {
  const nav = document.querySelector(".nav-site");
  if (!nav) {
    return;
  }
  const liens = Array.from(nav.querySelectorAll("a"));
  // Géométrie (px), à partir du centre du bouton rond : rayon de l'arc autour du bouton,
  // première pilule, écart entre deux pilules (elles descendent en quart d'ellipse)
  const rayonArc = 58, premiere = 70, ecart = 76;

  nav.id = nav.id || "menu-principal";
  nav.classList.add("nav-eventail");
  nav.hidden = true;

  const bouton = creerElement("button", "bouton-menu");
  bouton.type = "button";
  bouton.setAttribute("aria-expanded", "false");
  bouton.setAttribute("aria-controls", nav.id);
  const rond = creerElement("span", "bouton-menu-rond");
  rond.setAttribute("aria-hidden", "true");
  rond.append(creerElement("span", ""), creerElement("span", ""), creerElement("span", ""));
  bouton.append(rond, creerElement("span", "bouton-menu-texte", "Menu"));
  // Le bouton se met tout à droite de l'en-tête : l'éventail part de lui, vers le bas et la gauche
  (nav.closest(".header-site") || nav.parentElement).append(bouton);
  nav.tabIndex = -1;

  const voile = creerElement("div", "voile-menu");
  voile.hidden = true;
  document.body.append(voile);

  // Décor : halo autour du bouton, arc, traits et points (décoratif, caché aux lecteurs d'écran)
  const centre = creerElement("span", "eventail-centre");
  centre.setAttribute("aria-hidden", "true");
  const traits = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  traits.setAttribute("class", "eventail-traits");
  traits.setAttribute("aria-hidden", "true");
  nav.prepend(centre, traits);

  // Place l'éventail sur le bouton : chaque pilule sur un quart d'ellipse qui descend du bouton
  // Écran large : bouton au milieu de l'en-tête, demi-cercle qui s'ouvre du milieu vers les bords.
  // Écran étroit : bouton dans le coin, quart d'ellipse qui descend vers la gauche.
  const ecranLarge = matchMedia("(min-width: 900px)");

  // Place l'éventail sur le bouton
  function placer() {
    const rond = bouton.querySelector(".bouton-menu-rond").getBoundingClientRect();
    const bx = rond.left + rond.width / 2, by = rond.top + rond.height / 2;
    nav.style.left = bx + "px";
    nav.style.top = by + "px";
    const milieu = ecranLarge.matches;
    nav.classList.toggle("en-milieu", milieu);
    const largeur = Math.max.apply(null, liens.map(function (lien) { return lien.offsetWidth; }));
    let dessin = "";
    if (milieu) {
      const rayonX = Math.max(80, Math.min(520, Math.min(bx, innerWidth - bx) - (largeur - 33) - 12));
      const rayonY = Math.max(200, Math.min(330, innerHeight - by - 50));
      dessin += `<path class="arc" pathLength="1" d="M${-rayonArc} 0 A${rayonArc} ${rayonArc} 0 0 0 ${rayonArc} 0"/>`;
      liens.forEach(function (lien, i) {
        const angle = (180 - (180 * (i + 0.5)) / liens.length) * Math.PI / 180;
        // Ordre d'apparition : du milieu vers les bords (Dico et Manifs, puis Prints et Voyager, puis les extrémités)
        const rang = Math.round(Math.abs(i - (liens.length - 1) / 2) - 0.5);
        const x = rayonX * Math.cos(angle), y = rayonY * Math.sin(angle);
        const px = rayonArc * Math.cos(angle), py = rayonArc * Math.sin(angle);
        dessin += relier(lien, x, y, px, py, rang);
      });
    } else {
      // Écran bas (téléphone à l'horizontale) : les pilules se resserrent pour rester visibles
      const rayonX = Math.max(40, Math.min(360, bx - (largeur - 28) - 10));
      const pas = Math.max(52, Math.min(ecart, (innerHeight - by - 40 - premiere) / Math.max(1, liens.length - 1)));
      const rayonY = premiere + pas * (liens.length - 1);
      const depart = [0.35, -0.94], arrivee = [0.5, 0.87]; // l'arc va de « en haut à droite » à « en bas à droite », par la gauche
      dessin += `<path class="arc" pathLength="1" d="M${(rayonArc * depart[0]).toFixed(1)} ${(rayonArc * depart[1]).toFixed(1)} A${rayonArc} ${rayonArc} 0 1 0 ${(rayonArc * arrivee[0]).toFixed(1)} ${(rayonArc * arrivee[1]).toFixed(1)}"/>`;
      liens.forEach(function (lien, i) {
        const y = premiere + pas * i;
        const x = -rayonX * Math.sqrt(Math.max(0, 1 - (y / rayonY) * (y / rayonY)));
        // Les points sont répartis régulièrement sur l'arc (de 190° à 80°)
        const angle = (190 - (110 * i) / Math.max(1, liens.length - 1)) * Math.PI / 180;
        dessin += relier(lien, x, y, rayonArc * Math.cos(angle), rayonArc * Math.sin(angle), i);
      });
    }
    traits.innerHTML = dessin;
  }

  // Pose une pilule en (x, y) — son rond y est centré — et trace le trait depuis le point (px, py) de l'arc.
  // « ordre » règle quand elle apparaît (--i dans coulure.css).
  function relier(lien, x, y, px, py, ordre) {
    lien.classList.toggle("a-droite", x > 0.5);
    lien.style.setProperty("--x", x.toFixed(1) + "px");
    lien.style.setProperty("--y", y.toFixed(1) + "px");
    lien.style.setProperty("--i", ordre);
    const longueur = Math.hypot(x - px, y - py), ux = (x - px) / longueur, uy = (y - py) / longueur;
    return `<path class="trait" pathLength="1" style="--i:${ordre}" d="M${px.toFixed(1)} ${py.toFixed(1)}L${(x - ux * 33).toFixed(1)} ${(y - uy * 33).toFixed(1)}"/>`
      + `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="5" style="--i:${ordre}"/>`;
  }

  liens.forEach(function (lien) {
    const page = (lien.getAttribute("href").split("/").pop() || "index.html").replace(".html", "");
    const icone = creerElement("span", "eventail-rond");
    icone.setAttribute("aria-hidden", "true");
    icone.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
      + (ICONES_MENU[page] || ICONES_MENU.index) + "</svg>";
    const texte = creerElement("span", "eventail-texte", lien.textContent.trim());
    lien.textContent = "";
    lien.append(icone, texte);
  });

  const mouvementReduit = matchMedia("(prefers-reduced-motion: reduce)");
  let minuteur = null;
  function ouvrir(auClavier) {
    clearTimeout(minuteur);
    nav.classList.remove("en-fermeture");
    voile.classList.remove("en-fermeture");
    nav.hidden = false;
    placer();
    voile.hidden = false;
    bouton.setAttribute("aria-expanded", "true");
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        nav.classList.add("ouvert");
        voile.classList.add("ouvert");
      });
    });
    // Au clavier, le focus va sur la page en cours ; à la souris, sur le menu lui-même (pas de contour)
    (auClavier ? nav.querySelector("[aria-current]") || liens[0] : nav).focus({ preventScroll: true });
  }
  function fermer(rendreFocus) {
    if (nav.hidden) {
      return;
    }
    // Sortie : l'inverse de l'entrée (pilules, puis traits, arc, halo et voile), voir « en-fermeture » dans coulure.css
    clearTimeout(minuteur);
    nav.classList.add("en-fermeture");
    voile.classList.add("en-fermeture");
    nav.classList.remove("ouvert");
    voile.classList.remove("ouvert");
    bouton.setAttribute("aria-expanded", "false");
    minuteur = setTimeout(function () {
      nav.hidden = true;
      voile.hidden = true;
      nav.classList.remove("en-fermeture");
      voile.classList.remove("en-fermeture");
    }, mouvementReduit.matches ? 0 : 720);
    if (rendreFocus) {
      bouton.focus();
    }
  }
  // Souris ou clavier ? À la souris, le bouton ne montre pas de contour de focus ; au clavier, si (coulure.css)
  document.addEventListener("pointerdown", function () { document.documentElement.classList.add("par-souris"); }, true);
  document.addEventListener("keydown", function () { document.documentElement.classList.remove("par-souris"); }, true);
  bouton.addEventListener("click", function (evenement) {
    if (nav.hidden || !nav.classList.contains("ouvert")) {
      ouvrir(evenement.detail === 0);
    } else {
      fermer(true);
    }
  });
  voile.addEventListener("click", function () { fermer(false); });
  addEventListener("resize", function () {
    if (!nav.hidden) {
      placer();
    }
  });
  document.addEventListener("keydown", function (evenement) {
    if (evenement.key === "Escape" && !nav.hidden) {
      fermer(true);
    }
  });
  nav.addEventListener("keydown", function (evenement) {
    const ici = liens.indexOf(document.activeElement);
    const aller = { ArrowDown: ici + 1, ArrowUp: ici === -1 ? liens.length - 1 : ici - 1, Home: 0, End: liens.length - 1 }[evenement.key];
    if (aller !== undefined) {
      evenement.preventDefault();
      liens[(aller + liens.length) % liens.length].focus();
    }
  });
  // Le focus sort du menu (Tab après le dernier lien) : il se referme
  nav.addEventListener("focusout", function (evenement) {
    if (evenement.relatedTarget && !nav.contains(evenement.relatedTarget) && evenement.relatedTarget !== bouton) {
      fermer(false);
    }
  });
}

ajouterMenuEventail();

// ---------- « ← Retour » sur chaque page intérieure + nom de la page courante à côté de « Menu » ----------
// Émilie veut « toujours un bouton retour pour ne jamais se perdre » (design/persona.md).
// Si elle vient d'une autre page de Prisme, « Retour » fait revenir en arrière ; sinon il mène à l'accueil.
function ajouterRetour() {
  const principal = document.querySelector(".contenu-principal");
  const logo = document.querySelector("a.logo");
  if (principal && logo && logo.getAttribute("href") === "../index.html") {
    const retour = creerElement("a", "lien-retour");
    retour.href = logo.href;
    const fleche = creerElement("span", "", "←");
    fleche.setAttribute("aria-hidden", "true");
    retour.append(fleche, creerElement("span", "", "Retour"));
    // Les ancres de la page (fiches du Dico, manifs…) ajoutent des pas dans l'historique :
    // on les saute tous pour vraiment quitter la page
    const longueurAuChargement = history.length;
    retour.addEventListener("click", function (evenement) {
      let memeSite = false;
      try { memeSite = document.referrer !== "" && new URL(document.referrer).origin === location.origin; } catch (e) { memeSite = false; }
      if (memeSite && history.length > 1) {
        evenement.preventDefault();
        history.go(-1 - Math.max(0, history.length - longueurAuChargement));
      }
    });
    principal.prepend(retour);
  }
}

ajouterRetour();

// ---------- Comptes : serveur PHP + MySQL (dossier api/) ----------
// Le site doit être ouvert par MAMP (http://localhost:8888), pas en double-cliquant le fichier.
const API = adresse("api/compte.php");

// sessionStorage est vidé à la fermeture de l'onglet → déconnexion automatique
const CLE_SESSION = "prisme-session";
const CLE_CHECKLIST = "prisme-checklist";

// ---------- Données du site ----------

const PRINTS = {
  j01: "Gay", j02: "Lesbienne", j03: "Bisexuel·le", j04: "Polysexuel·le", j05: "Pansexuel·le",
  j06: "Omnisexuel·le", j07: "Skoliosexuel·le", j08: "Demisexuel·le", j09: "Graysexuel·le", j10: "Asexuel·le",
  j11: "Polyamorie", j12: "Intersexe", j13: "Transfem", j14: "Transmasc", j15: "Agenre",
  j16: "Genderfluid", j17: "Bigenre", j18: "Trigenre", j19: "Pangenre", j20: "Genderqueer",
  j21: "Demi-girl", j22: "Demi-boy", j23: "Androgyne", j24: "Intergenre", j25: "Non-binaire",
  j26: "En questionnement", j27: "Homoromantique", j28: "Biromantique", j29: "Panromantique", j30: "Aromantique"
};

// Illustrations déjà publiées (le dernier jour = print de la semaine)
const IMAGES = {
  j01: "01-gay.jpg", j02: "02-lesbienne.jpg", j03: "03-bisexuel.jpg", j04: "04-polysexuel.jpg",
  j05: "05-pansexuel.jpg", j06: "06-omnisexuel.jpg", j07: "07-skoliosexuel.jpg", j08: "08-demisexuel.jpg"
};

// Les manifs sont dans data.json (s11). Rempli par indexerManifs() :
// identifiant d'agenda ("2026-06-13-lausanne") → fiche de data.json
let manifsParId = new Map();

const etat = {
  session: null, // jeton de session donné par le serveur
  profil: null,
  favoris: new Set(),
  pays: new Set(),
  agenda: new Map() // id de la manif → rappel la veille (true/false)
};

// ---------- Stockage (peut être bloqué en navigation privée) ----------
// On passe "local" ou "session" : si le navigateur bloque le stockage (cookies bloqués), le simple fait
// d'écrire « localStorage » lève une erreur. On le lit donc dans le try, sinon tout le script s'arrêterait.

function stockageDuNavigateur(nom) {
  return nom === "session" ? window.sessionStorage : window.localStorage;
}

function lireStockage(nom, cle) {
  try {
    return JSON.parse(stockageDuNavigateur(nom).getItem(cle));
  } catch (erreur) {
    return null;
  }
}

function ecrireStockage(nom, cle, valeur) {
  try {
    const stockage = stockageDuNavigateur(nom);
    if (valeur === null) {
      stockage.removeItem(cle);
    } else {
      stockage.setItem(cle, JSON.stringify(valeur));
    }
  } catch (erreur) {
    // tant pis : ça ne durera que le temps de la page
  }
}

// ---------- Appel au serveur avec fetch ----------

// ---------- TEMPORAIRE : compte de test quand le site est ouvert sans serveur (file://) ----------
// Sans MAMP, api/compte.php ne tourne pas. Le bouton « Connexion de test » ouvre un faux compte :
// favoris, pays, agenda et profil sont gardés dans ce navigateur (localStorage), rien n'est envoyé.
// Sur GitHub Pages non plus (pas de PHP) : le compte de test sert de démo.
// À retirer quand le site sera chez un hébergeur avec PHP : ce bloc, l'appel dans api() et ajouterBoutonTest().
const SANS_SERVEUR = location.protocol === "file:" || location.hostname.endsWith("github.io");
const CLE_COMPTE_TEST = "prisme-compte-test";

function compteTest() {
  return lireStockage("local", CLE_COMPTE_TEST) || {
    profil: {
      pseudo: "Compte test", email: "test@exemple.ch", avatar: "arc-en-ciel",
      orientation: "", ville: "", region: "", alertes_region: false
    },
    favoris: [], pays: [], agenda: []
  };
}

function apiSansServeur(action, corps) {
  const compte = compteTest();
  if (action === "moi" || action === "connexion-test") {
    return Object.assign({ jeton: "compte-test" }, compte);
  }
  if (action === "deconnexion") {
    return { ok: true };
  }
  if (action === "basculer") {
    const liste = corps.table === "agenda" ? compte.agenda.map(function (ligne) { return ligne.manif; }) : compte[corps.table];
    const actif = !liste.includes(corps.valeur);
    if (corps.table === "agenda") {
      compte.agenda = actif
        ? compte.agenda.concat({ manif: corps.valeur, rappel: false })
        : compte.agenda.filter(function (ligne) { return ligne.manif !== corps.valeur; });
    } else {
      compte[corps.table] = actif ? liste.concat(corps.valeur) : liste.filter(function (v) { return v !== corps.valeur; });
    }
    ecrireStockage("local", CLE_COMPTE_TEST, compte);
    return { actif: actif };
  }
  if (action === "rappel") {
    compte.agenda.forEach(function (ligne) {
      if (ligne.manif === corps.manif) {
        ligne.rappel = Boolean(corps.rappel);
      }
    });
    ecrireStockage("local", CLE_COMPTE_TEST, compte);
    return { ok: true };
  }
  if (action === "profil") {
    for (const champ of ["pseudo", "avatar", "orientation", "ville", "region", "alertes_region"]) {
      compte.profil[champ] = corps[champ];
    }
    ecrireStockage("local", CLE_COMPTE_TEST, compte);
    return Object.assign({ attente: false }, compte);
  }
  if (action === "supprimer_compte") {
    ecrireStockage("local", CLE_COMPTE_TEST, null);
    return { message: "Compte test effacé de ce navigateur." };
  }
  throw new Error("Version de démonstration : les vrais comptes ne marchent pas ici. Utilise « Connexion de test ».");
}

async function api(action, donnees = {}) {
  const corps = Object.assign({ action: action }, donnees);
  if (etat.session) {
    corps.jeton = etat.session;
  }
  if (SANS_SERVEUR) {
    return apiSansServeur(action, corps);
  }

  let reponse;
  try {
    reponse = await fetch(API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corps)
    });
  } catch (erreur) {
    throw new Error("Impossible de joindre le serveur. Vérifie ta connexion, puis réessaie.");
  }

  let resultat = null;
  try {
    resultat = await reponse.json();
  } catch (erreur) {
    resultat = null;
  }

  if (!reponse.ok || resultat === null) {
    const probleme = new Error(resultat && resultat.erreur ? resultat.erreur : "Le serveur ne répond pas correctement. Réessaie dans un moment.");
    probleme.statut = reponse.status;
    if (reponse.status === 401 && etat.session && action !== "connexion") {
      // Session expirée : on le dit dans la fenêtre de connexion (le formulaire d'où vient l'action va disparaître)
      oublierSession();
      afficherCompte();
      sessionExpiree();
    }
    throw probleme;
  }
  if (resultat.emails_demo) {
    // Après le message de l'action, pour que la fenêtre de l'e-mail passe devant
    setTimeout(function () { afficherEmailsDemo(resultat.emails_demo); }, 0);
  }
  return resultat;
}

// ---------- Mode démo (MAMP) : l'e-mail s'affiche dans une fenêtre au lieu d'être envoyé ----------

function afficherEmailsDemo(emails) {
  let fenetreEmail = document.querySelector("#fenetre-email");
  if (!fenetreEmail) {
    fenetreEmail = creerElement("dialog", "fenetre fenetre-email");
    fenetreEmail.id = "fenetre-email";
    fenetreEmail.setAttribute("aria-label", "E-mail reçu (démo)");
    document.body.append(fenetreEmail);
  }
  fenetreEmail.replaceChildren(creerElement("p", "surtitre", "Démo · e-mail qui serait envoyé"));

  emails.forEach(function (email) {
    const carte = creerElement("article", "email-demo");
    carte.append(
      creerElement("p", "petite-info", "À : " + email.a),
      creerElement("h2", "", email.sujet),
      creerElement("p", "", "Bonjour,"),
      creerElement("p", "", email.message)
    );
    if (email.code) {
      carte.append(creerElement("p", "email-code", email.code));
    }
    if (email.bouton) {
      const bouton = creerElement("a", "btn-primaire", email.bouton[0]);
      bouton.href = email.bouton[1];
      carte.append(bouton);
    }
    if (email.autre) {
      const phrase = creerElement("p", "", email.autre[0] + " ");
      const lien = creerElement("a", "", email.autre[1]);
      lien.href = email.autre[2];
      phrase.append(lien);
      carte.append(phrase);
    }
    if (email.note) {
      carte.append(creerElement("p", "petite-info", email.note));
    }
    fenetreEmail.append(carte);
  });

  const fermer = creerElement("button", "btn-secondaire", "Fermer");
  fermer.type = "button";
  fermer.addEventListener("click", function () { fenetreEmail.close(); });
  const rangee = creerElement("div", "rangee-boutons");
  rangee.append(fermer);
  fenetreEmail.append(rangee);

  if (!fenetreEmail.open) {
    fenetreEmail.showModal();
  }
}

function appliquerDonnees(resultat) {
  etat.profil = resultat.profil;
  etat.favoris = new Set(resultat.favoris);
  etat.pays = new Set(resultat.pays);
  etat.agenda = new Map(resultat.agenda.map(function (ligne) { return [ligne.manif, ligne.rappel]; }));
}

function oublierSession() {
  etat.session = null;
  etat.profil = null;
  etat.favoris.clear();
  etat.pays.clear();
  etat.agenda.clear();
  ecrireStockage("session", CLE_SESSION, null);
}

// ---------- Fenêtre de connexion ----------

const fenetre = document.querySelector("#fenetre-connexion");

function afficherVue(nom) {
  fenetre.querySelectorAll("[data-vue]").forEach(function (vue) {
    vue.hidden = vue.dataset.vue !== nom;
  });
  fenetre.querySelectorAll("[data-erreur]").forEach(function (zone) {
    zone.hidden = true;
  });
  const champ = fenetre.querySelector('[data-vue="' + nom + '"] input, [data-vue="' + nom + '"] button');
  if (champ) {
    champ.focus();
  }
}

// En refermant la fenêtre, le navigateur rend le focus au bouton qui l'a ouverte… qui a pu être caché entre-temps
fenetre.addEventListener("close", function () {
  setTimeout(rattraperFocus, 0);
});

// Appelée par api() quand le serveur refuse la session (401) : on ouvre la connexion avec le message
function sessionExpiree() {
  ouvrirFenetre("connexion");
  montrerErreur(document.querySelector("#formulaire-connexion"), "Ta session a expiré, reconnecte-toi.");
}

function ouvrirFenetre(nom) {
  if (!fenetre.open) {
    fenetre.showModal();
  }
  afficherVue(nom);
}

function afficherMessage(titre, texte) {
  fenetre.querySelector("[data-message-titre]").textContent = titre;
  fenetre.querySelector("[data-message-texte]").textContent = texte;
  ouvrirFenetre("message");
}

// Vu dans : s12/2-proposer-un-lieu (l'erreur s'écrit dans une zone de la page, pas dans un alert)
function montrerErreur(formulaire, message) {
  const zone = formulaire.querySelector("[data-erreur]");
  zone.textContent = message;
  zone.hidden = false;
  const statut = formulaire.querySelector(".message-statut");
  if (statut) {
    statut.textContent = ""; // pas d'ancien « Enregistré ✓ » à côté d'une erreur
  }
}

function montrerStatut(formulaire, message) {
  formulaire.querySelector("[data-erreur]").hidden = true;
  formulaire.querySelector(".message-statut").textContent = message;
}

// Désactive le bouton pendant l'envoi pour éviter les doubles clics
async function pendantEnvoi(formulaire, action) {
  const bouton = formulaire.querySelector('[type="submit"]');
  bouton.disabled = true;
  try {
    await action();
  } catch (erreur) {
    montrerErreur(formulaire, erreur.message);
  } finally {
    bouton.disabled = false;
  }
}

// Formulaires du compte (toutes les pages, mon-espace.html, confirmer.html)
// Vu dans : s12/2-proposer-un-lieu (écouteur submit, preventDefault, règles puis return si erreur)
document.querySelector("#formulaire-connexion").addEventListener("submit", function (evenement) {
  evenement.preventDefault();
  const formulaire = evenement.target;
  const email = formulaire.querySelector("#connexion-email").value.trim();
  const motDePasse = formulaire.querySelector("#connexion-mdp").value;

  if (email === "" || motDePasse === "") {
    montrerErreur(formulaire, "Indique ton adresse e-mail (ou ton pseudo) et ton mot de passe.");
    return;
  }
  pendantEnvoi(formulaire, async function () {
    const resultat = await api("connexion", { email: email, mdp: motDePasse });
    etat.session = resultat.jeton;
    ecrireStockage("session", CLE_SESSION, etat.session);
    appliquerDonnees(resultat);
    formulaire.reset();
    fenetre.close();
    afficherCompte();
    remplirProfil();
    annoncer("connexion");
  });
});

document.querySelector("#formulaire-inscription").addEventListener("submit", function (evenement) {
  evenement.preventDefault();
  const formulaire = evenement.target;
  const pseudo = formulaire.querySelector("#inscription-pseudo").value.trim();
  const champEmail = formulaire.querySelector("#inscription-email");
  const motDePasse = formulaire.querySelector("#inscription-mdp").value;

  if (pseudo.length < 2 || pseudo.length > 30) {
    montrerErreur(formulaire, "Ton pseudo doit faire entre 2 et 30 caractères.");
    return;
  }
  if (champEmail.value.trim() === "" || !champEmail.checkValidity()) {
    montrerErreur(formulaire, "Cette adresse e-mail n'est pas valide.");
    return;
  }
  if (motDePasse.length < 8) {
    montrerErreur(formulaire, "Le mot de passe doit contenir au moins 8 caractères.");
    return;
  }
  pendantEnvoi(formulaire, async function () {
    const resultat = await api("inscription", { pseudo: pseudo, email: champEmail.value.trim(), mdp: motDePasse });
    formulaire.reset();
    afficherMessage("Vérifie ta boîte mail", resultat.message);
  });
});

document.querySelector("#formulaire-oubli").addEventListener("submit", function (evenement) {
  evenement.preventDefault();
  const formulaire = evenement.target;
  const email = formulaire.querySelector("#oubli-email").value.trim();

  if (email === "") {
    montrerErreur(formulaire, "Indique ton adresse e-mail.");
    return;
  }
  pendantEnvoi(formulaire, async function () {
    const resultat = await api("oubli", { email: email });
    formulaire.reset();
    afficherMessage("E-mail envoyé", resultat.message);
  });
});

// ---------- Favoris, pays, agenda ----------

// Une seule demande à la fois par bouton : un double clic ne doit pas annuler le premier
const enCours = new Set();

async function basculer(table, valeur, ensemble) {
  const cle = table + ":" + valeur;
  if (enCours.has(cle)) {
    return;
  }
  enCours.add(cle);
  let resultat;
  try {
    resultat = await api("basculer", { table: table, valeur: valeur });
  } finally {
    enCours.delete(cle);
  }
  if (resultat.actif) {
    ensemble.set ? ensemble.set(valeur, false) : ensemble.add(valeur); // agenda : rappel à cocher soi-même
  } else {
    ensemble.delete(valeur);
  }
  afficherCompte();
}

// ---------- Petite bulle animée : connexion réussie, déconnexion ----------
// Elle glisse sous l'en-tête, reste 3 secondes (la barre arc-en-ciel montre le temps), puis repart.
// role="status" : un lecteur d'écran lit le message sans déplacer le focus.
// Le mouvement est coupé si l'appareil demande moins d'animations (style.css, prefers-reduced-motion).
let minuteurBulle = null;

function annoncer(type) {
  let bulle = document.getElementById("bulle-compte");
  if (!bulle) {
    bulle = creerElement("div", "bulle-compte");
    bulle.id = "bulle-compte";
    bulle.setAttribute("role", "status");
    document.body.append(bulle);
  }
  const icone = creerElement("span", "bulle-icone");
  icone.setAttribute("aria-hidden", "true");
  let texte;
  if (type === "connexion") {
    const avatar = creerElement("span");
    remplirAvatar(avatar, etat.profil.avatar, "mini");
    icone.append(avatar);
    texte = creerElement("p", "", "Bienvenue, ");
    texte.append(creerElement("strong", "", "@" + etat.profil.pseudo), " !");
  } else {
    icone.textContent = "👋";
    texte = creerElement("p", "", "À bientôt ! Tu es déconnecté·e.");
  }
  bulle.replaceChildren(icone, texte, creerElement("span", "bulle-temps"));
  bulle.dataset.type = type;

  // Retirer puis remettre la classe relance l'animation, même si la bulle était déjà là
  bulle.classList.remove("visible", "depart");
  void bulle.offsetWidth;
  bulle.classList.add("visible");
  clearTimeout(minuteurBulle);
  minuteurBulle = setTimeout(function () {
    bulle.classList.add("depart");
  }, 3000);
}

async function deconnecter() {
  try {
    await api("deconnexion");
  } catch (erreur) {
    // on se déconnecte quand même de ce côté
  }
  oublierSession();
  afficherCompte();
  annoncer("deconnexion");
}

// Un seul écouteur pour tous les boutons de la page
// Vu dans : e1-7-l-ia-a-tort (compteur.html) et e1-8-la-caisse-du-kiosque (caisse.html) :
//           addEventListener("click", function () { … }) et textContent
document.addEventListener("click", async function (evenement) {
  const cible = evenement.target.closest("button");
  if (!cible) {
    return;
  }
  try {
    if (cible.id === "bouton-compte") {
      if (etat.session) {
        location.href = adresse("pages/mon-espace.html");
      } else {
        ouvrirFenetre("connexion");
      }
    } else if (cible.dataset.ouvrir) {
      ouvrirFenetre(cible.dataset.ouvrir);
    } else if (cible.dataset.vueCible) {
      afficherVue(cible.dataset.vueCible);
    } else if (cible.hasAttribute("data-fermer")) {
      fenetre.close();
    } else if (cible.hasAttribute("data-deconnexion")) {
      await deconnecter();
    } else if (cible.dataset.enregistrer) {
      await basculer("favoris", cible.dataset.enregistrer, etat.favoris);
    } else if (cible.dataset.pays) {
      await basculer("pays", cible.dataset.pays, etat.pays);
    } else if (cible.dataset.agenda) {
      await basculer("agenda", cible.dataset.agenda, etat.agenda);
    } else if (cible.dataset.retirerPays || cible.dataset.retirerAgenda) {
      // La liste est reconstruite : le focus va au « Retirer » suivant (ou précédent), sinon au titre du bloc
      const liste = cible.closest("ul");
      const rang = Array.from(liste.querySelectorAll("button")).indexOf(cible);
      if (cible.dataset.retirerPays) {
        await basculer("pays", cible.dataset.retirerPays, etat.pays);
      } else {
        await basculer("agenda", cible.dataset.retirerAgenda, etat.agenda);
      }
      const restants = liste.querySelectorAll("button");
      const suivant = restants[Math.min(rang, restants.length - 1)];
      if (suivant) {
        suivant.focus();
      } else {
        const titreBloc = liste.closest("section").querySelector("h2, h3");
        titreBloc.tabIndex = -1;
        titreBloc.focus();
      }
    }
    // Le bouton cliqué a disparu (déconnexion, bandeau caché…) : le focus ne doit pas retomber en haut de page
    if (!cible.isConnected || cible.closest("[hidden]")) {
      rattraperFocus();
    }
  } catch (erreur) {
    if (erreur.statut !== 401) { // session expirée : sessionExpiree() a déjà ouvert la connexion
      afficherMessage("Oups", erreur.message);
    }
  }
});

document.addEventListener("change", async function (evenement) {
  const caseRappel = evenement.target.closest("[data-rappel]");
  if (!caseRappel) {
    return;
  }
  try {
    await api("rappel", { manif: caseRappel.dataset.rappel, rappel: caseRappel.checked });
    etat.agenda.set(caseRappel.dataset.rappel, caseRappel.checked);
  } catch (erreur) {
    caseRappel.checked = !caseRappel.checked;
    if (erreur.statut !== 401) { // session expirée : sessionExpiree() a déjà ouvert la connexion
      afficherMessage("Oups", erreur.message);
    }
  }
});

// ---------- Affichage ----------

function creerElement(balise, classe, texte) {
  const element = document.createElement(balise);
  if (classe) element.className = classe;
  if (texte) element.textContent = texte;
  return element;
}

function creerImagePrint(jour) {
  const image = creerElement("img");
  image.src = adresse("images/prints/" + IMAGES[jour]);
  image.alt = "";
  image.draggable = false;
  return image;
}

function remplirAvatar(element, valeur, taille = "grand") {
  element.replaceChildren();
  element.className = "avatar-rond " + taille;
  if (valeur && valeur.startsWith("carpe-")) {
    element.append(creerImagePrint("j" + valeur.slice(6)));
  } else {
    element.classList.add("avatar-" + (valeur || "arc-en-ciel"));
  }
}

// Quand l'élément qui avait le focus disparaît : on le pose sur le bouton du compte (toujours visible)
function rattraperFocus() {
  if (document.activeElement === document.body || document.activeElement === null
      || document.activeElement.closest("[hidden]")) {
    document.querySelector("#bouton-compte").focus();
  }
}

function afficherCompte() {
  const connecte = etat.session !== null && etat.profil !== null;
  const pseudo = connecte ? etat.profil.pseudo : "";

  document.body.classList.toggle("connecte", connecte);
  // Connecté·e : la photo de profil à la place du pseudo (le pseudo reste lu par les lecteurs d'écran)
  const boutonCompte = document.querySelector("#bouton-compte");
  if (connecte) {
    const avatar = creerElement("span");
    avatar.setAttribute("aria-hidden", "true");
    remplirAvatar(avatar, etat.profil.avatar, "mini");
    boutonCompte.replaceChildren(avatar);
    boutonCompte.setAttribute("aria-label", "Mon espace (@" + pseudo + ")");
    boutonCompte.title = "@" + pseudo;
    boutonCompte.removeAttribute("aria-haspopup"); // il mène à Mon espace, plus à la fenêtre de connexion
  } else {
    boutonCompte.textContent = "Se connecter";
    boutonCompte.setAttribute("aria-haspopup", "dialog");
    boutonCompte.removeAttribute("aria-label");
    boutonCompte.removeAttribute("title");
  }
  document.querySelector("#bandeau-session").hidden = !connecte;
  document.querySelectorAll("[data-pseudo]").forEach(function (zone) { zone.textContent = "@" + pseudo; });
  document.querySelectorAll("[data-email]").forEach(function (zone) { zone.textContent = connecte ? etat.profil.email : ""; });

  // Boutons actifs seulement une fois connecté·e
  // aria-pressed vrai/faux : vu dans s12/1-la-recherche-de-phare (bouton « Ouvert maintenant »)
  document.querySelectorAll("[data-enregistrer]").forEach(function (bouton) {
    const actif = etat.favoris.has(bouton.dataset.enregistrer);
    bouton.disabled = !connecte;
    bouton.setAttribute("aria-pressed", actif ? "true" : "false");
    bouton.textContent = actif ? "Enregistré ✓" : "Enregistrer";
  });
  document.querySelectorAll("[data-pays]").forEach(function (bouton) {
    const actif = etat.pays.has(bouton.dataset.pays);
    bouton.disabled = !connecte;
    bouton.setAttribute("aria-pressed", actif ? "true" : "false");
    bouton.setAttribute("aria-label", (actif ? "Retirer " : "Ajouter ") + bouton.dataset.pays + (actif ? " de" : " à") + " mes pays favoris");
    bouton.textContent = actif ? "★" : "☆";
  });
  document.querySelectorAll("[data-agenda]").forEach(function (bouton) {
    const actif = etat.agenda.has(bouton.dataset.agenda);
    bouton.disabled = !connecte;
    bouton.setAttribute("aria-pressed", actif ? "true" : "false");
    bouton.textContent = actif ? "Dans mon agenda ✓" : "Ajouter à l'agenda";
  });

  afficherMonEspace(connecte);
}

function afficherMonEspace(connecte) {
  const espace = document.querySelector("#espace-connecte");
  if (!espace) {
    return;
  }
  document.querySelector("#espace-deconnecte").hidden = connecte;
  espace.hidden = !connecte;
  if (!connecte) {
    return;
  }

  remplirAvatar(document.querySelector("#avatar-profil"), etat.profil.avatar);

  // Print de la semaine : la dernière illustration publiée
  const jours = Object.keys(IMAGES);
  const dernier = jours[jours.length - 1];
  const lienSemaine = creerElement("a", "print-semaine");
  lienSemaine.href = adresse("pages/print.html#" + dernier);
  lienSemaine.append(creerImagePrint(dernier), creerElement("span", "", PRINTS[dernier] + " · " + Number(dernier.slice(1)) + " juin"));
  document.querySelector("#print-semaine").replaceChildren(lienSemaine);

  // Prints favoris
  const listeFavoris = document.querySelector("#liste-favoris");
  listeFavoris.replaceChildren();
  Array.from(etat.favoris).sort().forEach(function (jour) {
    const lien = creerElement("a");
    lien.href = adresse("pages/print.html#" + jour);
    if (IMAGES[jour]) {
      lien.append(creerImagePrint(jour));
    }
    lien.append(creerElement("span", "visuellement-cache", PRINTS[jour] + ", " + Number(jour.slice(1)) + " juin"));
    const element = creerElement("li");
    element.append(lien);
    listeFavoris.append(element);
  });
  document.querySelector('[data-vide="favoris"]').hidden = etat.favoris.size > 0;

  // Pays favoris
  const listePays = document.querySelector("#liste-pays-favoris");
  listePays.replaceChildren();
  Array.from(etat.pays).sort().forEach(function (pays) {
    const bouton = creerElement("button", "lien-bouton", "Retirer");
    bouton.type = "button";
    bouton.dataset.retirerPays = pays;
    bouton.setAttribute("aria-label", "Retirer " + pays);
    const element = creerElement("li");
    element.append(creerElement("span", "", pays), bouton);
    listePays.append(element);
  });
  document.querySelector('[data-vide="pays"]').hidden = etat.pays.size > 0;

  afficherAgenda();
}

// Agenda de Mon espace : titre et date viennent de data.json (voir indexerManifs)
function afficherAgenda() {
  const listeAgenda = document.querySelector("#liste-agenda");
  if (!listeAgenda) {
    return;
  }
  listeAgenda.replaceChildren();
  etat.agenda.forEach(function (rappel, id) {
    const manif = manifsParId.get(id);
    const titre = manif ? manif.titre : id; // data.json pas encore arrivé, ou manif retirée
    const texte = creerElement("div");
    texte.append(creerElement("strong", "", titre));
    if (manif) {
      texte.append(creerElement("p", "petite-info", resumeManif(manif)));
    }
    const caseRappel = creerElement("input");
    caseRappel.type = "checkbox";
    caseRappel.checked = rappel;
    caseRappel.dataset.rappel = id;
    const etiquette = creerElement("label", "ligne-case");
    etiquette.append(caseRappel, " Rappel la veille");
    const bouton = creerElement("button", "lien-bouton", "Retirer");
    bouton.type = "button";
    bouton.dataset.retirerAgenda = id;
    bouton.setAttribute("aria-label", "Retirer " + titre + " de mon agenda");
    const element = creerElement("li");
    element.append(texte, etiquette, bouton);
    listeAgenda.append(element);
  });
  document.querySelector('[data-vide="agenda"]').hidden = etat.agenda.size > 0;
}

// ---------- Mon espace : profil et sécurité ----------

const formulaireProfil = document.querySelector("#profil");

function remplirProfil() {
  if (!formulaireProfil || !etat.profil) {
    return;
  }
  formulaireProfil.querySelector("#profil-pseudo").value = etat.profil.pseudo;
  formulaireProfil.querySelector("#profil-orientation").value = etat.profil.orientation || "";
  formulaireProfil.querySelector("#profil-ville").value = etat.profil.ville || "";
  formulaireProfil.querySelector("#profil-region").value = etat.profil.region || "";
  formulaireProfil.querySelector("#profil-alertes").checked = etat.profil.alertes_region;
  const avatar = formulaireProfil.querySelector('[name="avatar"][value="' + etat.profil.avatar + '"]');
  if (avatar) {
    avatar.checked = true;
  }
}

if (formulaireProfil) {
  formulaireProfil.addEventListener("submit", function (evenement) {
    evenement.preventDefault();
    const pseudo = formulaireProfil.querySelector("#profil-pseudo").value.trim();
    const avatar = formulaireProfil.querySelector('[name="avatar"]:checked');

    if (pseudo.length < 2 || pseudo.length > 30) {
      montrerErreur(formulaireProfil, "Ton pseudo doit faire entre 2 et 30 caractères.");
      return;
    }
    if (!confirm(t("Enregistrer les modifications de ton profil ?"))) {
      return;
    }
    pendantEnvoi(formulaireProfil, async function () {
      const resultat = await api("profil", {
        pseudo: pseudo,
        avatar: avatar ? avatar.value : etat.profil.avatar,
        orientation: formulaireProfil.querySelector("#profil-orientation").value,
        ville: formulaireProfil.querySelector("#profil-ville").value.trim(),
        region: formulaireProfil.querySelector("#profil-region").value,
        alertes_region: formulaireProfil.querySelector("#profil-alertes").checked
      });
      appliquerDonnees(resultat);
      afficherCompte();
      remplirProfil(); // orientation et ville en attente reviennent aux valeurs enregistrées
      // Orientation et ville ne changent qu'après le clic dans l'e-mail
      montrerStatut(formulaireProfil, resultat.attente
        ? "Enregistré ✓ Pour ton orientation et ta ville, confirme le changement dans l'e-mail qu'on vient de t'envoyer."
        : "Modifications enregistrées ✓");
    });
  });
}

const formulaireEmail = document.querySelector("#formulaire-email");
if (formulaireEmail) {
  formulaireEmail.addEventListener("submit", function (evenement) {
    evenement.preventDefault();
    const champ = formulaireEmail.querySelector("#nouvel-email");
    if (champ.value.trim() === "" || !champ.checkValidity()) {
      montrerErreur(formulaireEmail, "Cette adresse e-mail n'est pas valide.");
      return;
    }
    const motDePasse = formulaireEmail.querySelector("#email-mdp").value;
    if (motDePasse === "") {
      montrerErreur(formulaireEmail, "Indique ton mot de passe.");
      return;
    }
    pendantEnvoi(formulaireEmail, async function () {
      const resultat = await api("changer_email", { email: champ.value.trim(), mdp: motDePasse });
      formulaireEmail.reset();
      montrerStatut(formulaireEmail, resultat.message);
    });
  });
}

const formulaireMdp = document.querySelector("#formulaire-mdp");
if (formulaireMdp) {
  const boutonCode = document.querySelector("#bouton-code");
  boutonCode.addEventListener("click", async function () {
    if (boutonCode.disabled) {
      return;
    }
    boutonCode.disabled = true; // un deuxième clic enverrait un deuxième code et annulerait le premier
    try {
      const resultat = await api("demander_code");
      formulaireMdp.querySelector('[data-etape="code"]').hidden = true;
      formulaireMdp.querySelector('[data-etape="nouveau"]').hidden = false;
      montrerStatut(formulaireMdp, resultat.message);
      formulaireMdp.querySelector("#mdp-code").focus();
    } catch (erreur) {
      montrerErreur(formulaireMdp, erreur.message);
    } finally {
      boutonCode.disabled = false;
    }
  });

  formulaireMdp.addEventListener("submit", function (evenement) {
    evenement.preventDefault();
    const code = formulaireMdp.querySelector("#mdp-code").value.trim();
    const nouveau = formulaireMdp.querySelector("#mdp-nouveau").value;
    const confirmation = formulaireMdp.querySelector("#mdp-confirmation").value;

    if (code === "") {
      montrerErreur(formulaireMdp, "Indique le code reçu par e-mail.");
      return;
    }
    if (nouveau.length < 8) {
      montrerErreur(formulaireMdp, "Le mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    if (nouveau !== confirmation) {
      montrerErreur(formulaireMdp, "Les deux mots de passe ne sont pas identiques.");
      return;
    }
    pendantEnvoi(formulaireMdp, async function () {
      const resultat = await api("changer_mdp", { code: code, mdp: nouveau });
      formulaireMdp.reset();
      formulaireMdp.querySelector('[data-etape="code"]').hidden = false;
      formulaireMdp.querySelector('[data-etape="nouveau"]').hidden = true;
      montrerStatut(formulaireMdp, resultat.message);
    });
  });

  // Supprimer le compte : le mot de passe est demandé (une session volée ne suffit pas)
  const formulaireSupprimer = document.querySelector("#formulaire-supprimer");
  formulaireSupprimer.addEventListener("submit", function (evenement) {
    evenement.preventDefault();
    const motDePasse = formulaireSupprimer.querySelector("#supprimer-mdp").value;
    if (motDePasse === "") {
      montrerErreur(formulaireSupprimer, "Indique ton mot de passe.");
      return;
    }
    if (!confirm(t("Supprimer définitivement ton compte et toutes tes données ? Cette action est irréversible."))) {
      return;
    }
    pendantEnvoi(formulaireSupprimer, async function () {
      const resultat = await api("supprimer_compte", { mdp: motDePasse });
      formulaireSupprimer.reset();
      oublierSession();
      afficherCompte();
      afficherMessage("Compte supprimé", resultat.message);
    });
  });
}

// ---------- Page de confirmation (lien reçu par e-mail) ----------
// Il faut toucher un bouton : certaines messageries ouvrent les liens toutes seules pour les vérifier.

const pageConfirmation = document.querySelector("#confirmation");
if (pageConfirmation) {
  const parametres = new URLSearchParams(location.search);
  const type = parametres.get("type");
  const lien = parametres.get("jeton");
  const refus = parametres.get("refus") === "1";
  const statut = pageConfirmation.querySelector(".message-statut");
  const boutonConfirmer = document.querySelector("#bouton-confirmer");
  const formulaireReset = document.querySelector("#formulaire-reset");

  const TEXTES = {
    inscription: ["Confirme ton adresse", "Touche le bouton pour activer ton compte.", "Activer mon compte"],
    email: ["Confirme ta nouvelle adresse", "Touche le bouton pour utiliser cette adresse e-mail sur ton compte.", "Confirmer cette adresse"],
    modif: ["Confirmer une modification", "Tu t'apprêtes à changer un paramètre non obligatoire de ton profil. Est-ce bien toi ?", "Oui, c'est bien moi"],
    refus: ["Ce n'est pas toi ?", "On annule la modification, on déconnecte tous les appareils et on t'envoie un lien pour choisir un nouveau mot de passe.", "Annuler la modification"],
    reset: ["Nouveau mot de passe", "Choisis ton nouveau mot de passe.", ""],
    annulation: ["Rétablir ton ancienne adresse", "On remet ton ancienne adresse e-mail, on déconnecte tous les appareils et on t'envoie un lien pour choisir un nouveau mot de passe.", "Rétablir mon adresse"]
  };
  const cle = type === "modif" && refus ? "refus"
    : type === "email" && parametres.get("annulation") === "1" ? "annulation" : type;

  function afficherTexte(titre, texte) {
    pageConfirmation.querySelector("[data-titre]").textContent = titre;
    pageConfirmation.querySelector("[data-texte]").textContent = texte;
  }

  // Après une inscription ou un nouveau mot de passe : le bouton devient « Me connecter »
  let proposerConnexion = false;

  function terminer(message) {
    afficherTexte("C'est fait", message);
    formulaireReset.hidden = true;
    statut.textContent = "";
    proposerConnexion = type === "inscription" || type === "reset";
    boutonConfirmer.hidden = !proposerConnexion;
    boutonConfirmer.disabled = false;
    boutonConfirmer.textContent = dejaConnecte() ? "Aller à Mon espace" : "Me connecter";
    if (proposerConnexion) {
      boutonConfirmer.focus();
    } else {
      // Le bouton cliqué est caché : le focus va sur le titre, qu'un lecteur d'écran lit
      const titre = pageConfirmation.querySelector("[data-titre]");
      titre.tabIndex = -1;
      titre.focus();
    }
  }

  // Déjà connecté·e dans cet onglet : « Me connecter » mènerait à une connexion inutile
  function dejaConnecte() {
    return Boolean(etat.session || lireStockage("session", CLE_SESSION));
  }

  if (!TEXTES[cle] || !lien) {
    afficherTexte("Lien incomplet", "Ce lien n'est pas valable. Ouvre-le directement depuis l'e-mail reçu.");
  } else {
    afficherTexte(TEXTES[cle][0], TEXTES[cle][1]);
    if (type === "reset") {
      formulaireReset.hidden = false;
    } else {
      boutonConfirmer.textContent = TEXTES[cle][2];
      boutonConfirmer.hidden = false;
    }
  }

  boutonConfirmer.addEventListener("click", async function () {
    if (proposerConnexion) {
      if (dejaConnecte()) {
        location.href = adresse("pages/mon-espace.html");
      } else {
        ouvrirFenetre("connexion");
      }
      return;
    }
    boutonConfirmer.disabled = true;
    try {
      const resultat = await api("confirmer", { type: type, lien: lien, refus: refus });
      terminer(resultat.message);
    } catch (erreur) {
      statut.textContent = erreur.message;
      boutonConfirmer.disabled = false;
      // Lien d'inscription déjà utilisé ou expiré : le compte est peut-être actif, on propose de se connecter
      if (type === "inscription") {
        proposerConnexion = true;
        boutonConfirmer.textContent = dejaConnecte() ? "Aller à Mon espace" : "Me connecter";
      }
    }
  });

  formulaireReset.addEventListener("submit", function (evenement) {
    evenement.preventDefault();
    const nouveau = formulaireReset.querySelector("#reset-mdp").value;
    if (nouveau.length < 8) {
      montrerErreur(formulaireReset, "Le mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    if (nouveau !== formulaireReset.querySelector("#reset-confirmation").value) {
      montrerErreur(formulaireReset, "Les deux mots de passe ne sont pas identiques.");
      return;
    }
    pendantEnvoi(formulaireReset, async function () {
      const resultat = await api("confirmer", { type: "reset", lien: lien, mdp: nouveau });
      terminer(resultat.message);
    });
  });
}

// ---------- Checklist de manif (sur cet appareil, sans compte) ----------

const casesChecklist = document.querySelectorAll("[data-checklist]");
if (casesChecklist.length > 0) {
  const cochees = lireStockage("local", CLE_CHECKLIST) || [];
  casesChecklist.forEach(function (caseACocher) {
    caseACocher.checked = cochees.includes(caseACocher.dataset.checklist);
    caseACocher.addEventListener("change", function () {
      const liste = Array.from(casesChecklist)
        .filter(function (c) { return c.checked; })
        .map(function (c) { return c.dataset.checklist; });
      ecrireStockage("local", CLE_CHECKLIST, liste);
    });
  });
}

// ---------- Dico : recherche d'un terme ----------
// Le bouton « Naviguer » ouvre la fiche du terme tapé (dico.html#ancre).
// Vu dans : s12/2-proposer-un-lieu (submit + preventDefault) et s12/1-la-recherche-de-phare (simplifier)

const formulaireDico = document.getElementById("recherche-dico");

if (formulaireDico) {
  formulaireDico.addEventListener("submit", function (event) {
    event.preventDefault();
    const texte = simplifier(formulaireDico.querySelector("#terme").value.trim().replace(/·/g, ""));
    const zoneMessage = document.getElementById("dico-aucun");
    if (texte === "") {
      zoneMessage.textContent = "Tape un terme, par exemple « agenre ».";
      return;
    }

    // Les termes de la liste : « Asexuel·le » est comparé comme « asexuelle »
    const liens = Array.from(document.querySelectorAll(".liste-termes a"));
    const nom = function (lien) { return simplifier(lien.textContent.trim().replace(/·/g, "")); };
    const trouve = liens.find(function (lien) { return nom(lien) === texte; })
      || liens.find(function (lien) { return nom(lien).startsWith(texte); })
      || liens.find(function (lien) { return nom(lien).includes(texte); });

    if (!trouve) {
      zoneMessage.textContent = "Aucun terme ne correspond à « " + formulaireDico.querySelector("#terme").value.trim() + " ».";
      return;
    }
    zoneMessage.textContent = "";
    location.hash = trouve.hash; // affiche la fiche (:target) et la fait défiler
    // Le focus va sur la fiche : un lecteur d'écran lit la définition trouvée
    const fiche = document.querySelector(trouve.hash);
    fiche.setAttribute("tabindex", "-1");
    fiche.focus({ preventScroll: true });
  });
}

// ---------- Voyager et Ressources : recherche ----------
// Le bouton « Naviguer » garde les éléments de la liste qui contiennent le texte tapé
// (sans accents) et cache les autres. Sur Ressources, le thème choisi s'ajoute à la recherche.
// Vu dans : s12/1-la-recherche-de-phare (filtrer une liste, aria-pressed, simplifier)
//           s12/2-proposer-un-lieu (submit + preventDefault)

// aucun : début du message quand rien ne correspond, par exemple "Aucun pays"
// options (facultatif, page Prints) :
//   texte(element)          → le texte où chercher (sinon : tout le texte de l'élément)
//   garder(element, theme)  → l'élément passe-t-il le filtre choisi ? (sinon : son .surtitre)
//   videFiltre(theme)       → le message quand le filtre seul ne garde rien
function brancherRecherche(idFormulaire, selecteurElements, aucun, options = {}) {
  const formulaireListe = document.getElementById(idFormulaire);
  if (!formulaireListe) {
    return;
  }
  const champ = formulaireListe.querySelector("input[type='search']");
  const zoneMessage = formulaireListe.querySelector(".message-recherche");
  const elements = Array.from(document.querySelectorAll(selecteurElements));
  const boutonsTheme = document.querySelectorAll("[data-theme]");
  // Un thème a pu être choisi avant que la liste existe (Voyager attend pays.json) : on le reprend
  const dejaChoisi = document.querySelector("[data-theme][aria-pressed='true']");
  let themeActif = dejaChoisi ? dejaChoisi.dataset.theme : "";

  function filtrer() {
    const texte = simplifier(champ.value.trim());
    let nombre = 0;
    for (const element of elements) {
      const surtitre = element.querySelector(".surtitre");
      const themeOk = themeActif === ""
        || (options.garder ? options.garder(element, themeActif) : (surtitre && (surtitre.textContent.trim() === themeActif || surtitre.textContent.trim() === t(themeActif))));
      const texteOk = simplifier(options.texte ? options.texte(element) : element.textContent).includes(texte);
      element.hidden = !(themeOk && texteOk);
      if (!element.hidden) {
        nombre = nombre + 1;
      }
    }
    if (nombre > 0) {
      zoneMessage.textContent = "";
    } else if (texte === "") {
      zoneMessage.textContent = options.videFiltre ? options.videFiltre(themeActif) : aucun + " dans ce thème pour le moment.";
    } else {
      const bouton = document.querySelector("[data-theme][aria-pressed='true']");
      zoneMessage.textContent = aucun + " ne correspond à « " + champ.value.trim() + " »"
        + (themeActif ? " dans « " + bouton.textContent.trim() + " »." : ".");
    }
  }

  // options.apresRecherche : ce que la page fait du résultat (Voyager : montre le pays trouvé)
  function rechercher() {
    filtrer();
    if (options.apresRecherche && champ.value.trim() !== "") {
      options.apresRecherche(elements.filter(function (element) { return !element.hidden; }), simplifier(champ.value.trim()));
    }
  }

  formulaireListe.addEventListener("submit", function (event) {
    event.preventDefault();
    rechercher();
  });

  // Champ vidé (croix ou effacement) : toute la liste revient.
  // Nom complet tapé ou choisi dans les suggestions : on cherche tout de suite.
  champ.addEventListener("input", function () {
    if (champ.value.trim() === "") {
      filtrer();
    } else if (options.complet && options.complet(simplifier(champ.value.trim()))) {
      rechercher();
    }
  });

  boutonsTheme.forEach(function (bouton) {
    bouton.addEventListener("click", function () {
      themeActif = bouton.dataset.theme;
      boutonsTheme.forEach(function (autre) {
        autre.setAttribute("aria-pressed", autre === bouton ? "true" : "false");
      });
      filtrer();
    });
  });
  if (themeActif !== "") {
    filtrer();
  }
}

// Voyager : branchée plus bas, une fois la liste des pays fabriquée à partir de pays.json
brancherRecherche("recherche-ressources", ".grille-ressources > li", "Aucune ressource");

// Prints : chaque case ne montre que la date (« 02.06 ») ; on cherche aussi dans le nom
// du print (PRINTS), et le filtre « Enregistrés » lit les favoris du compte.
function clePrint(element) {
  return element.querySelector("a").hash.slice(1); // "print.html#j02" → "j02"
}

brancherRecherche("recherche-prints", ".grille-prints > li", "Aucun print", {
  texte: function (element) {
    const cle = clePrint(element);
    return PRINTS[cle] + " " + element.textContent + " " + Number(cle.slice(1)) + " juin";
  },
  garder: function (element) { // seul filtre : « Enregistrés »
    return etat.favoris.has(clePrint(element));
  },
  videFiltre: function () {
    return etat.session ? "Tu n'as pas encore enregistré de print." : "Connecte-toi pour enregistrer des prints.";
  }
});

// ---------- Voyager : carte du monde et liste des pays ----------
// pays.json : un objet par pays (code ISO, nom, niveau 1 à 4, et trois faits tirés d'ILGA World).
// images/carte-monde.svg : un <path id="pays-CA" data-nom="Canada"> par pays.
// Les deux fichiers sont chargés avec fetch ; la liste, la carte et la fiche lisent les mêmes données.
// Vu dans : s11/1-phare-charge-ses-fiches (fetch, .then, .catch, une liste fabriquée depuis un fichier JSON)
//           s11/2-les-quatre-etats (chargement, erreur, liste vide)

const zoneCarteMonde = document.getElementById("carte-monde");
const listePays = document.getElementById("liste-pays");
const NIVEAUX = { 1: "Accueil favorable", 2: "Vigilance normale", 3: "Vigilance renforcée", 4: "Zone à risque" };
let paysParCode = new Map(); // "CA" → fiche de pays.json

// Remplit la fiche de droite et marque le pays choisi sur la carte et dans la liste
function afficherFichePays(code, nomSurLaCarte) {
  const pays = paysParCode.get(code);
  document.getElementById("fiche-pays-nom").textContent = pays ? pays.nom : nomSurLaCarte;
  document.getElementById("fiche-pays-niveau").textContent = pays ? NIVEAUX[pays.niveau] : "Pas de données ILGA pour ce territoire.";

  const faits = document.querySelectorAll("#fiche-pays-lois dd");
  const valeurs = pays ? [pays.criminalisation, pays.couples, pays.expression] : ["—", "—", "—"];
  faits.forEach(function (fait, numero) { fait.textContent = valeurs[numero]; });

  // Attitudes (Williams Institute) et sécurité (faits ILGA + conseil de Prisme)
  document.getElementById("fiche-pays-attitudes").textContent = pays
    ? pays.attitudes
    : "Pas de mesure de l'acceptation sociale pour ce territoire.";
  const listeSecurite = document.getElementById("fiche-pays-securite");
  listeSecurite.replaceChildren();
  for (const fait of (pays ? pays.securite : [])) {
    listeSecurite.append(creerElement("li", "", fait));
  }
  const conseil = document.getElementById("fiche-pays-conseil");
  conseil.textContent = pays ? pays.conseil : "";
  conseil.hidden = !pays;
  const lienIlga = document.getElementById("fiche-pays-ilga");
  lienIlga.hidden = !(pays && pays.ilga);
  if (pays && pays.ilga) {
    lienIlga.href = pays.ilga;
    lienIlga.textContent = "Voir la fiche complète sur ILGA World (en anglais)";
    lienIlga.setAttribute("aria-label", "Fiche complète : " + pays.nom + ", sur ILGA World (en anglais)");
  }

  // Remarque propre à certains pays (par exemple la Crimée pour l'Ukraine et la Russie)
  const note = document.getElementById("fiche-pays-note");
  note.textContent = pays && pays.note ? pays.note : "";
  note.hidden = !(pays && pays.note);

  // Le contour du pays choisi est un tracé à part, dessiné par-dessus tous les pays
  const contourChoisi = document.querySelector(".carte-monde .contour-choisi");
  const forme = document.getElementById("pays-" + code);
  if (contourChoisi) {
    if (forme) {
      contourChoisi.setAttribute("d", forme.getAttribute("d"));
    } else {
      contourChoisi.removeAttribute("d");
    }
  }
  document.querySelectorAll(".liste-pays a").forEach(function (lien) {
    if (lien.parentElement.dataset.code === code) {
      lien.setAttribute("aria-current", "true");
    } else {
      lien.removeAttribute("aria-current");
    }
  });
}

// Une ligne de la liste :
// <li data-code="CA"><a href="#"><span class="barre niveau-1"></span>Canada<small>accueil favorable</small></a>
//   <button class="btn-etoile" data-pays="Canada" aria-pressed="false">☆</button></li>
function creerLignePays(pays) {
  const ligne = document.createElement("li");
  ligne.dataset.code = pays.code;
  ligne.dataset.zone = pays.zone; // afrique, anmo, ameriques, asie-oceanie ou europe
  ligne.dataset.nom = pays.nom;   // la recherche ne lit que le nom (pas « vigilance normale »)

  const lien = document.createElement("a");
  lien.href = "#fiche-pays";
  lien.append(creerElement("span", "barre niveau-" + pays.niveau), pays.nom, creerElement("small", "", NIVEAUX[pays.niveau].toLowerCase()));
  lien.addEventListener("click", function (event) {
    event.preventDefault();
    afficherFichePays(pays.code);
    document.getElementById("fiche-pays").scrollIntoView({ block: "nearest" });
  });

  const etoile = creerElement("button", "btn-etoile", "☆");
  etoile.type = "button";
  etoile.dataset.pays = pays.nom;
  etoile.setAttribute("aria-pressed", "false");
  etoile.setAttribute("aria-label", "Ajouter " + pays.nom + " à mes pays favoris");
  etoile.disabled = true; // afficherCompte() l'active une fois connecté·e

  ligne.append(lien, etoile);
  return ligne;
}

// La carte : chaque pays prend la couleur de son niveau, et s'ouvre au clic ou au clavier
function preparerCarte(carte) {
  carte.setAttribute("role", "group");
  carte.setAttribute("aria-label", "Carte du monde par niveau de vigilance. Chaque pays se choisit avec Tab puis Entrée.");

  // Un dégradé par couleur, clair au centre du monde et plus foncé vers les bords.
  // gradientUnits="userSpaceOnUse" : le dégradé couvre toute la carte (1000 × 500),
  // pas chaque pays séparément, donc les pays voisins de même couleur se fondent.
  // Les couleurs des arrêts sont dans style.css (.carte-monde .degrade-…).
  const SVG = "http://www.w3.org/2000/svg";
  const definitions = document.createElementNS(SVG, "defs");
  for (const nom of ["vide", "1", "2", "3", "4"]) {
    const degrade = document.createElementNS(SVG, "radialGradient");
    degrade.id = "degrade-" + nom;
    degrade.setAttribute("class", "degrade-" + nom);
    degrade.setAttribute("gradientUnits", "userSpaceOnUse");
    degrade.setAttribute("cx", "470");
    degrade.setAttribute("cy", "230");
    degrade.setAttribute("r", "560");
    for (const position of ["0", "1"]) {
      const arret = document.createElementNS(SVG, "stop");
      arret.setAttribute("offset", position);
      degrade.append(arret);
    }
    definitions.append(degrade);
  }
  carte.prepend(definitions);

  carte.querySelectorAll("path[data-nom]").forEach(function (forme) {
    const pays = paysParCode.get(forme.dataset.code);
    const titre = document.createElementNS("http://www.w3.org/2000/svg", "title");
    titre.textContent = (pays ? pays.nom + " · " + NIVEAUX[pays.niveau].toLowerCase() : forme.dataset.nom + " · pas de données");
    forme.append(titre);
    if (pays) {
      forme.classList.add("niveau-" + pays.niveau);
      forme.setAttribute("tabindex", "0");
      forme.setAttribute("role", "button");
      forme.setAttribute("aria-label", pays.nom + ", " + NIVEAUX[pays.niveau].toLowerCase());
    }
  });

  // En SVG, le dernier dessiné passe devant : un pays survolé aurait son contour
  // caché par ses voisins. On dessine donc deux contours vides tout à la fin,
  // qui copient la forme (d) du pays survolé et du pays choisi.
  function creerContour(classe) {
    const contour = document.createElementNS("http://www.w3.org/2000/svg", "path");
    contour.setAttribute("class", classe);
    contour.setAttribute("aria-hidden", "true");
    carte.append(contour);
    return contour;
  }
  creerContour("contour-choisi");
  const contourSurvol = creerContour("contour-survol");

  function survoler(event) {
    const forme = event.target.closest("path[data-nom]");
    if (forme) {
      contourSurvol.setAttribute("d", forme.getAttribute("d"));
    }
  }
  function quitter() {
    contourSurvol.removeAttribute("d");
  }
  carte.addEventListener("mouseover", survoler);
  carte.addEventListener("focusin", survoler);
  carte.addEventListener("mouseleave", quitter);
  carte.addEventListener("focusout", quitter);

  carte.addEventListener("click", function (event) {
    const forme = event.target.closest("path[data-nom]");
    if (forme) {
      afficherFichePays(forme.dataset.code, forme.dataset.nom);
    }
  });
  carte.addEventListener("keydown", function (event) {
    const forme = event.target.closest("path[data-nom]");
    if (forme && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      afficherFichePays(forme.dataset.code, forme.dataset.nom);
    }
  });
}

// ---------- Voyager : choisir une zone du monde ----------
// Chaque bouton (data-theme) zoome la carte sur sa zone et atténue les autres pays.
// Les cadrages sont dans la carte : <svg data-vue-europe="398 50 245 126" …> (serveur/carte/generer-carte.mjs).
// Le zoom est un mouvement utile (s13/1-le-mouvement-utile) : il montre d'où vient la nouvelle vue.

let zoneActive = "monde";
let animationZoom = null;

// Noms des pays (<g class="noms-pays"> dans carte-monde.svg, un <text> par pays).
// La carte grandit quand on zoome : on réduit la police d'autant pour garder environ 11 px à l'écran,
// et on n'affiche que les noms qui tiennent dans leur pays (data-largeur, data-hauteur).
const TAILLE_NOMS_ECRAN = 11; // en pixels

function afficherNoms(carte, vue) {
  const groupe = carte.querySelector(".noms-pays");
  const cadre = carte.getBoundingClientRect();
  if (!groupe || cadre.width === 0) {
    return;
  }
  // La vue garde ses proportions : elle est limitée par la largeur ou par la hauteur du cadre
  const pixelsParUnite = Math.min(cadre.width / vue[2], cadre.height / vue[3]);
  const taille = TAILLE_NOMS_ECRAN / pixelsParUnite; // en unités de la carte
  groupe.setAttribute("font-size", taille.toFixed(2));

  // Les plus grands pays d'abord : un nom qui chevaucherait un nom déjà placé est caché
  const places = [];
  const tous = Array.from(groupe.querySelectorAll("text"));
  tous.sort(function (a, b) {
    return b.dataset.largeur * b.dataset.hauteur - a.dataset.largeur * a.dataset.hauteur;
  });
  for (const nom of tous) {
    const forme = nom.dataset.code ? document.getElementById("pays-" + nom.dataset.code) : null;
    const largeurTexte = 0.56 * taille * nom.textContent.length; // estimation, sans mesurer
    const boite = {
      x: Number(nom.getAttribute("x")) - largeurTexte / 2 - taille * 0.2,
      y: Number(nom.getAttribute("y")) - taille * 0.7,
      l: largeurTexte + taille * 0.4,
      h: taille * 1.4
    };
    const tient = Number(nom.dataset.largeur) >= largeurTexte && Number(nom.dataset.hauteur) >= taille * 1.2;
    const dansLaZone = forme === null || !forme.classList.contains("hors-zone");
    const libre = places.every(function (autre) {
      return boite.x + boite.l < autre.x || autre.x + autre.l < boite.x || boite.y + boite.h < autre.y || autre.y + autre.h < boite.y;
    });
    const visible = tient && dansLaZone && libre;
    nom.classList.toggle("cache", !visible);
    if (visible) {
      places.push(boite);
    }
  }
}

addEventListener("resize", function () {
  const carte = document.querySelector("svg.carte-monde");
  if (carte) {
    afficherNoms(carte, carte.getAttribute("viewBox").split(" ").map(Number));
  }
});

function zoomerSur(zone, anime = true) {
  zoneActive = zone;
  const carte = document.querySelector("svg.carte-monde");
  if (!carte) {
    return; // la carte n'est pas encore chargée : elle appliquera zoneActive en arrivant
  }

  // Les pays hors de la zone sont atténués et sortent de l'ordre de tabulation
  carte.querySelectorAll("path[data-nom]").forEach(function (forme) {
    const pays = paysParCode.get(forme.dataset.code);
    const dansLaZone = zone === "monde" || (pays && pays.zone === zone);
    forme.classList.toggle("hors-zone", !dansLaZone);
    if (pays) {
      forme.setAttribute("tabindex", dansLaZone ? "0" : "-1");
    }
  });

  const arrivee = (carte.getAttribute("data-vue-" + zone) || carte.getAttribute("data-vue-monde")).split(" ").map(Number);
  animerVue(carte, arrivee, anime);
}

// Passe en douceur du cadrage actuel (viewBox) au cadrage « arrivee » : [x, y, largeur, hauteur]
function animerVue(carte, arrivee, anime = true) {
  const depart = carte.getAttribute("viewBox").split(" ").map(Number);
  cancelAnimationFrame(animationZoom);
  afficherNoms(carte, arrivee);

  // Moins de mouvement demandé, ou premier affichage : on saute directement à la zone
  if (!anime || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    carte.setAttribute("viewBox", arrivee.join(" "));
    return;
  }
  const duree = 450;
  const debut = performance.now();
  function etape(maintenant) {
    const t = Math.min(1, (maintenant - debut) / duree);
    const doux = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; // accélère puis ralentit
    carte.setAttribute("viewBox", depart.map(function (valeur, i) {
      return valeur + (arrivee[i] - valeur) * doux;
    }).join(" "));
    if (t < 1) {
      animationZoom = requestAnimationFrame(etape);
    }
  }
  animationZoom = requestAnimationFrame(etape);
}

// Recherche sur Voyager : le pays trouvé s'ouvre dans la fiche et la carte zoome dessus.
// Pays choisi : nom exact, sinon le seul résultat, sinon le premier nom qui commence par le texte.
function montrerPaysTrouve(lignes, texte) {
  const ligne = lignes.find(function (l) { return simplifier(l.dataset.nom) === texte; })
    || (lignes.length === 1 ? lignes[0] : null)
    || lignes.find(function (l) { return simplifier(l.dataset.nom).startsWith(texte); });
  if (!ligne) {
    return; // plusieurs résultats sans favori clair : la liste filtrée suffit
  }
  afficherFichePays(ligne.dataset.code);
  zoomerSurPays(ligne.dataset.code);
}

// Cadre la carte sur la plus grande partie du pays (son nom dans carte-monde.svg donne
// le centre et la taille : la France sans la Guyane), avec de la marge autour.
function zoomerSurPays(code) {
  const carte = document.querySelector("svg.carte-monde");
  const nom = carte ? carte.querySelector('.noms-pays text[data-code="' + code + '"]') : null;
  if (!nom) {
    return;
  }
  const x = Number(nom.getAttribute("x"));
  const y = Number(nom.getAttribute("y"));
  const largeur = Math.max(80, Number(nom.dataset.largeur) * 2.2, Number(nom.dataset.hauteur) * 2.2 * 1.6);
  const hauteur = largeur / 1.6; // mêmes proportions que le cadre (16 / 10)
  animerVue(carte, [x - largeur / 2, y - hauteur / 2, largeur, hauteur]);
}

document.querySelectorAll(".filtres-zones [data-theme]").forEach(function (bouton, i, tous) {
  bouton.addEventListener("click", function () {
    // aria-pressed tout de suite, même si la liste des pays n'est pas encore là (brancherRecherche le relira)
    tous.forEach(function (autre) { autre.setAttribute("aria-pressed", autre === bouton ? "true" : "false"); });
    zoomerSur(bouton.dataset.theme || "monde");
  });
});

if (listePays && zoneCarteMonde) {
  const zoneEtatPays = document.getElementById("etat-pays");
  zoneEtatPays.textContent = "Chargement des pays…";

  chargerJson("pays.json")
    .then(function (donnees) {
      zoneEtatPays.textContent = "";
      if (donnees.length === 0) {
        zoneEtatPays.textContent = "Aucun pays pour le moment.";
        return;
      }
      paysParCode = new Map(donnees.map(function (pays) { return [pays.code, pays]; }));

      for (const pays of donnees) {
        listePays.append(creerLignePays(pays));
      }
      // Les boutons de zone (data-theme) filtrent la liste avec la recherche
      brancherRecherche("recherche-voyager", ".liste-pays li", "Aucun pays", {
        texte: function (ligne) { return ligne.dataset.nom; },
        garder: function (ligne, zone) { return ligne.dataset.zone === zone; },
        complet: function (texte) {
          return donnees.some(function (pays) { return simplifier(pays.nom) === texte; });
        },
        apresRecherche: montrerPaysTrouve
      });
      // Suggestions sous le champ pendant la frappe (<datalist>, sans JavaScript de plus)
      const suggestions = document.createElement("datalist");
      suggestions.id = "suggestions-pays";
      for (const pays of donnees) {
        const option = document.createElement("option");
        option.value = pays.nom;
        suggestions.append(option);
      }
      document.body.append(suggestions);
      document.getElementById("pays").setAttribute("list", "suggestions-pays");
      afficherCompte(); // met à jour les étoiles des pays favoris

      // Puis la carte, qui a besoin des niveaux de pays.json
      return chargerTexte("images/carte-monde.svg")
        .then(function (texte) {
          // Le fichier SVG est lu comme un document, puis ajouté à la page (sans innerHTML)
          const documentSvg = new DOMParser().parseFromString(texte, "image/svg+xml");
          const carte = document.importNode(documentSvg.documentElement, true);
          preparerCarte(carte);
          zoneCarteMonde.replaceWith(carte);
          zoomerSur(zoneActive, false); // si une zone a été choisie pendant le chargement
        })
        .catch(function (erreur) {
          console.error(erreur);
          zoneCarteMonde.textContent = "Impossible de charger la carte. La liste des pays reste disponible.";
        });
    })
    .catch(function (erreur) {
      console.error(erreur);
      zoneEtatPays.textContent = "Impossible de charger les pays. Recharge la page dans un moment.";
      zoneCarteMonde.textContent = "Carte indisponible sans la liste des pays.";
    });
}

// ---------- Accueil : print du jour ----------
// Le jour du mois donne le print : le 5 → j05 (Pansexuel·le), quel que soit le mois.
// Si ce print n'est pas encore publié (ou le 31), on prend à tour de rôle
// un des prints publiés : il y a toujours une illustration, et elle change chaque jour.

function choisirPrintDuJour(date) {
  const jour = date.getDate(); // 1 à 31
  const cle = "j" + String(jour).padStart(2, "0");
  if (IMAGES[cle]) {
    return cle;
  }
  const publies = Object.keys(IMAGES);
  return publies[(jour - 1) % publies.length];
}

function afficherPrintDuJour() {
  const figure = document.getElementById("print-du-jour");
  if (!figure) {
    return;
  }
  const aujourdhui = new Date();
  const cle = choisirPrintDuJour(aujourdhui);

  // « Print du jour · mar 1 décembre » : la vraie date d'aujourd'hui
  const zoneDate = document.getElementById("date-print-jour");
  if (zoneDate) {
    const date = dateDuJour(aujourdhui);
    zoneDate.textContent = "Print du jour · " + date.replace(".", "");
  }
  const titre = PRINTS[cle]; // juste le nom : la date du jour est déjà en haut

  const lien = creerElement("a", "lien-print-jour");
  lien.href = adresse("pages/print.html#" + cle);
  const image = creerImagePrint(cle);
  image.alt = "Print du jour : " + titre;
  lien.append(image);
  figure.querySelector(".image-attente").replaceWith(lien);

  const legende = figure.querySelector("figcaption");
  legende.prepend(creerElement("strong", "titre-print-jour", titre)); // titre à gauche, crédit à droite

  const bouton = document.getElementById("lien-print-jour");
  if (bouton) {
    bouton.href = lien.href;
  }
}

afficherPrintDuJour();

// ---------- s11 : les cartes des manifs viennent de data.json ----------
// Vu dans : s11/1-phare-charge-ses-fiches (fetch, .then, .catch, tousLesLieux, afficherLieux)
//           s11/2-les-quatre-etats (chargement, erreur, liste vide dans #etat)
//           s11/3-dans-votre-projet (cartes refaites avec createElement et textContent, mes-cartes.md)
// index.html (accueil) et manifs.html ont chacune un #liste-cartes et un #etat,
// mais pas le même modèle de carte (voir mes-cartes.md).
// mon-espace.html lit aussi data.json, pour retrouver les manifs de l'agenda.

const conteneur = document.getElementById("liste-cartes");
const zoneEtat = document.getElementById("etat");
const zoneNombre = document.getElementById("nombre-manifs");

// La pile de toutes les manifs. Elle est vide tant que data.json n'est pas arrivé.
let tousLesLieux = [];

// En français, nos abréviations ; dans les autres langues, celles du navigateur (Intl)
const MOIS = LANGUE === "fr"
  ? ["janv.", "févr.", "mars", "avril", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."]
  : SECOURS_DATES ? SECOURS_DATES.mois.map(function (mois) { return mois.slice(0, 3); })
  : Array.from({ length: 12 }, function (_, i) {
    return new Intl.DateTimeFormat(LOCALE, { month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2026, i, 15)));
  });
const JOURS = LANGUE === "fr"
  ? ["di", "lu", "ma", "me", "je", "ve", "sa"]
  : SECOURS_DATES ? SECOURS_DATES.jours
  : Array.from({ length: 7 }, function (_, i) { // le 1er mars 2026 est un dimanche
    return new Intl.DateTimeFormat(LOCALE, { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2026, 2, 1 + i))).replace(".", "");
  });

// "Genève" → "geneve"
function versIdentifiant(texte) {
  return texte.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-");
}

// Identifiant d'agenda, le même que dans la base MySQL : "2026-06-13-lausanne"
// (api/compte.php le calcule de la même façon à partir de data.json)
function identifiantAgenda(manif) {
  return manif.date + "-" + versIdentifiant(manif.ville);
}

// "2026-06-13" → { jour: 13, mois: 6, jourSemaine: "sa" }
function lireDate(texte) {
  const morceaux = texte.split("-").map(Number); // [2026, 6, 13]
  const date = new Date(Date.UTC(morceaux[0], morceaux[1] - 1, morceaux[2]));
  return { jour: morceaux[2], mois: morceaux[1], jourSemaine: JOURS[date.getUTCDay()], annee: morceaux[0] };
}

// " 2027" si la manif n'est pas de l'année en cours, sinon rien
// (sans l'année, la Zurich Pride 2026 et celle de 2027 auraient l'air d'être la même)
function anneeSiAutre(date) {
  return date.annee === new Date().getFullYear() ? "" : " " + date.annee;
}

// "14:00" → "14h", "17:30" → "17h30", "" → "heure à confirmer" (pas encore annoncée)
function heureCourte(texte) {
  if (!texte) {
    return "heure à confirmer";
  }
  const morceaux = texte.split(":");
  if (LANGUE !== "fr") {
    return texte; // "14:00" : l'écriture habituelle en allemand, italien et anglais
  }
  return Number(morceaux[0]) + "h" + (morceaux[1] === "00" ? "" : morceaux[1]);
}

// "sa 13.06 · 14h · Lausanne" (liste de l'agenda dans Mon espace)
function resumeManif(manif) {
  const date = lireDate(manif.date);
  return date.jourSemaine + " " + manif.date.slice(8) + "." + manif.date.slice(5, 7) + (anneeSiAutre(date) ? "." + date.annee : "")
    + " · " + heureCourte(manif.heure) + " · " + manif.ville;
}

function indexerManifs(liste) {
  manifsParId = new Map(liste.map(function (manif) { return [identifiantAgenda(manif), manif]; }));
}

// Carte de manifs.html :
// <li id="2026-06-13-lausanne"><article class="carte-bloc manif">…</article></li>
function creerCarteManif(manif, connecte) {
  const date = lireDate(manif.date);
  const idAgenda = identifiantAgenda(manif);

  const element = document.createElement("li");
  element.id = idAgenda; // cible du lien « Voir le détail » de l'accueil
  const carte = document.createElement("article");
  carte.className = "carte-bloc manif";

  // Bloc date : <p class="bloc-date"><strong>13</strong><span>juin</span></p>
  const blocDate = document.createElement("p");
  blocDate.className = "bloc-date";
  const jour = document.createElement("strong");
  jour.textContent = date.jour;
  const mois = document.createElement("span");
  mois.textContent = MOIS[date.mois - 1] + anneeSiAutre(date);
  blocDate.append(jour, mois);

  const corps = document.createElement("div");
  corps.className = "manif-corps";

  const titre = document.createElement("h2");
  titre.textContent = manif.titre;

  const infos = document.createElement("p");
  infos.className = "petite-info";
  infos.textContent = manif.proposee
    ? "Heure et lieu à confirmer · " + manif.ville
    : (manif.heure ? heureCourte(manif.heure) : "Heure à confirmer") + " · " + manif.lieu + ", " + manif.ville;

  const etiquettes = document.createElement("ul");
  etiquettes.className = "etiquettes";
  const type = document.createElement("li");
  type.textContent = manif.type;
  etiquettes.append(type);
  if (manif.accesPmr) {
    const pmr = document.createElement("li");
    pmr.textContent = "accès PMR";
    etiquettes.append(pmr);
  }

  corps.append(titre, infos, etiquettes);

  // Manif ajoutée par le formulaire : le serveur ne la connaît pas, pas d'agenda.
  if (manif.proposee) {
    const note = document.createElement("p");
    note.className = "petite-info";
    note.textContent = "Proposée, à vérifier";
    carte.append(blocDate, corps, note);
    element.append(carte);
    return element;
  }

  const bouton = document.createElement("button");
  bouton.type = "button";
  bouton.className = "btn-secondaire btn-petit";
  bouton.dataset.agenda = idAgenda;
  const dansAgenda = etat.agenda.has(idAgenda);
  bouton.setAttribute("aria-pressed", dansAgenda ? "true" : "false");
  bouton.textContent = dansAgenda ? "Dans mon agenda ✓" : "Ajouter à l'agenda";
  bouton.disabled = !connecte;

  carte.append(blocDate, corps, bouton);
  element.append(carte);
  return element;
}

// Carte de index.html (Manifs à venir) :
// <article class="carte"><p class="date">Sa 13 juin · 14h</p><h3>…</h3>…</article>
function creerCarteAccueil(manif) {
  const date = lireDate(manif.date);

  const carte = document.createElement("article");
  carte.className = "carte";

  const quand = document.createElement("p");
  quand.className = "date";
  const jourSemaine = date.jourSemaine.charAt(0).toUpperCase() + date.jourSemaine.slice(1);
  quand.textContent = jourSemaine + " " + date.jour + " " + MOIS[date.mois - 1] + anneeSiAutre(date) + " · " + heureCourte(manif.heure);

  const titre = document.createElement("h3");
  titre.textContent = manif.titre;

  const commune = document.createElement("p");
  commune.className = "commune";
  commune.textContent = manif.ville;

  const description = document.createElement("p");
  description.className = "description";
  description.textContent = manif.lieu + (manif.accesPmr ? " · accès PMR" : "");

  const meta = document.createElement("div");
  meta.className = "meta";
  const badge = document.createElement("span");
  badge.className = "badge";
  badge.textContent = manif.type.charAt(0).toUpperCase() + manif.type.slice(1);
  const lien = document.createElement("a");
  lien.className = "lien-carte";
  lien.href = adresse("pages/manifs.html#" + identifiantAgenda(manif));
  lien.textContent = "Voir le détail";
  lien.setAttribute("aria-label", "Voir le détail : " + manif.titre + ", " + manif.ville);
  meta.append(badge, lien);

  carte.append(quand, titre, commune, description, meta);
  return carte;
}

// Vu dans : s11/1-phare-charge-ses-fiches (même fonction, adaptée aux cartes de Prisme)
// Date du jour à l'heure de l'appareil, écrite comme dans data.json : "2026-12-01"
// (toISOString donnerait la date en UTC : entre minuit et 1 h en Suisse, ce serait encore la veille)
function dateDuJour() {
  const maintenant = new Date();
  return maintenant.getFullYear() + "-" + String(maintenant.getMonth() + 1).padStart(2, "0")
    + "-" + String(maintenant.getDate()).padStart(2, "0");
}

// Montre une carte par manif de la liste qu'on lui donne.
// Elle efface d'abord les cartes déjà affichées.
// Accueil : seulement les prochaines manifs (pas celles déjà passées), la suite est sur manifs.html
const MANIFS_ACCUEIL = 6;

function afficherLieux(liste) {
  conteneur.textContent = "";
  const accueil = conteneur.classList.contains("cartes-grille"); // index.html
  const connecte = etat.session !== null && etat.profil !== null;

  if (accueil) {
    const aVenir = liste; // les manifs passées sont déjà retirées au chargement
    for (const manif of aVenir.slice(0, MANIFS_ACCUEIL)) {
      conteneur.append(creerCarteAccueil(manif));
    }
    const lienTout = document.getElementById("lien-toutes-manifs");
    if (lienTout) {
      const reste = aVenir.length - MANIFS_ACCUEIL;
      lienTout.hidden = reste <= 0;
      lienTout.textContent = "Voir les " + aVenir.length + " manifs à venir";
    }
    return;
  }

  for (const manif of liste) {
    conteneur.append(creerCarteManif(manif, connecte));
  }

  if (zoneNombre) {
    zoneNombre.textContent = liste.length + (liste.length > 1 ? " manifestations affichées" : " manifestation affichée");
  }

  // Arrivée depuis « Voir le détail » (manifs.html#2026-06-13-lausanne) :
  // la carte n'existait pas encore quand le navigateur a lu l'adresse.
  // Une seule fois : sinon chaque filtre ferait sauter la page.
  if (location.hash && !dejaDefile) {
    dejaDefile = true;
    const cible = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (cible) {
      cible.scrollIntoView();
    }
  }
}

let dejaDefile = false;

// Vu dans : s11/2-les-quatre-etats : chargement → erreur (.catch) → liste vide → cartes
if (conteneur && zoneEtat) {
  zoneEtat.textContent = "Chargement des manifestations…";

  chargerJson("data.json")
    .then(function (donnees) {
      zoneEtat.textContent = "";
      // Seulement les manifs à venir (aujourd'hui compris) : les passées ne s'affichent ni ne s'ajoutent à l'agenda
      const aujourdhui = dateDuJour();
      tousLesLieux = donnees.filter(function (manif) { return manif.date >= aujourdhui; });
      if (tousLesLieux.length === 0) {
        zoneEtat.textContent = "Aucune manifestation annoncée pour le moment. Repasse bientôt !";
        return;
      }
      // Dans l'ordre du calendrier (date puis heure, écrites "2026-06-13" et "14:00")
      tousLesLieux.sort(function (a, b) {
        return (a.date + a.heure).localeCompare(b.date + b.heure);
      });
      indexerManifs(donnees);
      appliquerFiltres(); // tient compte d'une région ou d'une recherche choisie pendant le chargement
    })
    .catch(function (erreur) {
      console.error(erreur);
      zoneEtat.textContent = "Impossible de charger les manifestations. Recharge la page dans un moment.";
    });
} else if (document.getElementById("liste-agenda")) {
  // Mon espace : sans data.json, l'agenda montre seulement les identifiants.
  chargerJson("data.json")
    .then(function (donnees) {
      indexerManifs(donnees);
      afficherAgenda();
    })
    .catch(function (erreur) {
      console.error(erreur);
    });
}

// ---------- s12 : recherche (accueil) et filtre par région (manifs) ----------
// Une seule fonction pour les deux pages : chaque page n'a que ses propres champs.
// Vu dans : s12/1-la-recherche-de-phare (champRecherche, appliquerFiltres, filter, includes, #aucun-resultat)

const champRecherche = document.getElementById("recherche");
const boutonsRegion = document.querySelectorAll("[data-region]");
const zoneAucunResultat = document.getElementById("aucun-resultat");
let regionActive = ""; // "" = toutes les régions

// "Genève" → "geneve" : la recherche marche avec ou sans accents
// Vu dans : s12/1-la-recherche-de-phare (fiche, « Pour les rapides » : la fonction simplifier)
function simplifier(texte) {
  return texte.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

function appliquerFiltres() {
  const texte = champRecherche ? simplifier(champRecherche.value.trim()) : "";

  const resultats = tousLesLieux.filter(function (manif) {
    const texteOk = simplifier(manif.titre).includes(texte)
      || simplifier(manif.ville).includes(texte);
    const regionOk = regionActive === "" || manif.region === regionActive;
    return texteOk && regionOk;
  });

  afficherLieux(resultats);
  if (zoneAucunResultat) {
    zoneAucunResultat.hidden = conteneur.children.length > 0; // l'accueil cache les manifs passées
  }
}

// Vu dans : s12/1-la-recherche-de-phare (bouton « Ouvert maintenant » avec aria-pressed)
boutonsRegion.forEach(function (bouton) {
  bouton.addEventListener("click", function () {
    regionActive = bouton.dataset.region;
    boutonsRegion.forEach(function (autre) {
      autre.setAttribute("aria-pressed", autre === bouton ? "true" : "false");
    });
    appliquerFiltres();
  });
});

// ---------- s13 : suggestions au clavier sous la recherche ----------
// ↓ ↑ pour parcourir, Entrée pour choisir, Échap pour fermer.
// Vu dans : s13/3-les-suggestions-au-clavier (minuteur, role="combobox", aria-activedescendant, keydown)

const listeSuggestions = document.getElementById("suggestions");
let indexActif = -1;
let minuteur;

if (champRecherche && listeSuggestions) {
  // On attend 200 ms après la dernière lettre avant de filtrer
  champRecherche.addEventListener("input", function () {
    clearTimeout(minuteur);
    minuteur = setTimeout(function () {
      appliquerFiltres();
      afficherSuggestions();
    }, 200);
  });

  champRecherche.addEventListener("keydown", function (event) {
    if (listeSuggestions.hidden) {
      return;
    }
    const nombre = listeSuggestions.children.length;

    if (event.key === "Enter" && indexActif >= 0) {
      event.preventDefault();
      choisir(listeSuggestions.children[indexActif].textContent);
    }
    if (event.key === "Escape") {
      event.preventDefault();
      fermerSuggestions();
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      indexActif = Math.min(indexActif + 1, nombre - 1);
      marquerActive();
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      indexActif = Math.max(indexActif - 1, 0);
      marquerActive();
    }
  });

  // Clic ou toucher sur une suggestion
  listeSuggestions.addEventListener("click", function (event) {
    const option = event.target.closest("li");
    if (option) {
      choisir(option.textContent);
    }
  });

  // On referme la liste quand le focus quitte la recherche
  champRecherche.addEventListener("blur", function () {
    setTimeout(fermerSuggestions, 150); // laisse le temps au clic sur une suggestion
  });
}

// Jusqu'à 5 titres ou villes, sans doublon ("Marche des fiertés" revient souvent)
function afficherSuggestions() {
  const texte = simplifier(champRecherche.value.trim());
  listeSuggestions.textContent = "";
  indexActif = -1;
  champRecherche.removeAttribute("aria-activedescendant");

  if (texte === "") {
    fermerSuggestions();
    return;
  }

  const trouves = [];
  for (const manif of tousLesLieux) {
    for (const valeur of [manif.ville, manif.titre]) {
      if (simplifier(valeur).includes(texte) && !trouves.includes(valeur)) {
        trouves.push(valeur);
      }
    }
  }

  trouves.slice(0, 5).forEach(function (valeur, numero) {
    const option = document.createElement("li");
    option.id = "suggestion-" + numero;
    option.setAttribute("role", "option");
    option.setAttribute("aria-selected", "false");
    option.textContent = valeur;
    listeSuggestions.append(option);
  });

  const ouverte = trouves.length > 0;
  listeSuggestions.hidden = !ouverte;
  champRecherche.setAttribute("aria-expanded", ouverte ? "true" : "false");
}

function fermerSuggestions() {
  listeSuggestions.hidden = true;
  champRecherche.setAttribute("aria-expanded", "false");
  champRecherche.removeAttribute("aria-activedescendant");
  indexActif = -1;
}

function marquerActive() {
  const options = listeSuggestions.querySelectorAll("li");
  for (const option of options) {
    option.setAttribute("aria-selected", "false");
  }
  const active = options[indexActif];
  active.setAttribute("aria-selected", "true");
  active.scrollIntoView({ block: "nearest" });
  champRecherche.setAttribute("aria-activedescendant", active.id);
}

function choisir(valeur) {
  champRecherche.value = valeur;
  clearTimeout(minuteur);
  appliquerFiltres();
  fermerSuggestions();
}

// ---------- s12 : formulaire « Proposer une manif » (manifs.html) ----------
// Pas de serveur pour l'enregistrer : la manif reste jusqu'au rechargement.
// Vu dans : s12/2-proposer-un-lieu (submit, preventDefault, FormData, erreurs dans #erreurs, unshift)

const formulaire = document.getElementById("proposer");

if (formulaire) {
  formulaire.addEventListener("submit", function (event) {
    event.preventDefault(); // sinon le navigateur recharge la page et tout est perdu
    const donnees = new FormData(formulaire);
    const titre = donnees.get("titre").trim();
    const ville = donnees.get("ville").trim();
    const date = donnees.get("date");

    const erreurs = [];
    if (titre.length < 3) {
      erreurs.push("Le nom de la manif doit avoir au moins 3 caractères.");
    }
    if (ville === "") {
      erreurs.push("Indique la ville où elle a lieu.");
    }
    if (date === "") {
      erreurs.push("Choisis la date de la manif.");
    }

    const zoneErreurs = document.getElementById("erreurs");
    if (erreurs.length > 0) {
      zoneErreurs.textContent = "Erreur : " + erreurs.join(" ");
      return;
    }
    zoneErreurs.textContent = "";

    // Toutes les étiquettes de etiquettes.md, avec une valeur par défaut
    tousLesLieux.unshift({
      id: tousLesLieux.length + 1,
      titre: titre,
      date: date,
      heure: "",
      lieu: "",
      ville: ville,
      region: regionActive || "À confirmer",
      type: "proposée",
      accesPmr: false,
      proposee: true
    });
    appliquerFiltres();
    formulaire.reset();
  });
}

// ---------- Discrétion sur cet appareil (réglages de Mon espace, valables sur toutes les pages) ----------
// Gardés dans ce navigateur (localStorage), jamais envoyés au serveur :
// - discret : l'onglet s'appelle « Calendrier », avec une icône neutre ;
// - code : empreinte d'un code de 4 à 8 chiffres demandé à chaque nouvel onglet (écran de verrouillage).
//   C'est un cache-écran : les données du navigateur ne sont pas chiffrées, et la page le dit ;
// - sortieNeutre : la Sortie rapide ouvre la météo au lieu de l'accueil de Prisme.
const CLE_DISCRETION = "prisme-discretion";
const CLE_DEVERROUILLE = "prisme-deverrouille";
const SITE_NEUTRE = "https://www.meteosuisse.admin.ch/";
const ICONE_NEUTRE = "data:image/svg+xml," + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect x="3" y="6" width="26" height="23" rx="4" fill="#5f6b7a"/>'
  + '<rect x="3" y="6" width="26" height="7" rx="3" fill="#3d4652"/><rect x="8" y="17" width="5" height="4" fill="#fff"/>'
  + '<rect x="19" y="17" width="5" height="4" fill="#fff"/></svg>');

function reglagesDiscretion() {
  return Object.assign({ discret: false, code: null, sortieNeutre: true }, lireStockage("local", CLE_DISCRETION) || {});
}

function changerDiscretion(changements) {
  ecrireStockage("local", CLE_DISCRETION, Object.assign(reglagesDiscretion(), changements));
}

// Empreinte du code (SHA-256 avec un sel), pour ne pas le garder tel quel
async function empreinteCode(code, sel) {
  const octets = new TextEncoder().encode(sel + ":" + code);
  if (window.crypto && crypto.subtle) {
    const hash = await crypto.subtle.digest("SHA-256", octets);
    return Array.from(new Uint8Array(hash)).map(function (o) { return o.toString(16).padStart(2, "0"); }).join("");
  }
  let h = 5381; // secours (page ouverte sans https ni localhost)
  octets.forEach(function (o) { h = (h * 33 + o) >>> 0; });
  return "s" + h.toString(16);
}

const TITRE_ORIGINAL = document.title;
const ICONES_ORIGINALES = Array.from(document.querySelectorAll('link[rel="icon"]')).map(function (lien) { return lien.href; });

function appliquerModeDiscret() {
  const discret = reglagesDiscretion().discret;
  document.title = discret ? t("Calendrier") : TITRE_ORIGINAL;
  document.querySelectorAll('link[rel="icon"]').forEach(function (lien, i) {
    lien.href = discret ? ICONE_NEUTRE : ICONES_ORIGINALES[i];
  });
}

// Écran de verrouillage : tout le reste de la page devient inerte et invisible tant que le code n'est pas bon
function verrouillerSiBesoin() {
  const reglages = reglagesDiscretion();
  if (!reglages.code || lireStockage("session", CLE_DEVERROUILLE)) {
    return;
  }
  document.documentElement.classList.add("verrouille");
  const autres = Array.from(document.body.children);
  autres.forEach(function (element) { element.inert = true; });

  const ecran = creerElement("div", "ecran-verrou");
  ecran.setAttribute("role", "dialog");
  ecran.setAttribute("aria-modal", "true");
  ecran.setAttribute("aria-labelledby", "titre-verrou");
  const formulaire = creerElement("form", "formulaire carte-bloc");
  formulaire.noValidate = true;
  const titre = creerElement("h1", "", "Calendrier");
  titre.id = "titre-verrou";
  const etiquette = creerElement("label", "", "Entre ton code");
  etiquette.htmlFor = "code-verrou";
  const champ = creerElement("input", "champ");
  Object.assign(champ, { type: "password", id: "code-verrou", inputMode: "numeric", autocomplete: "off", maxLength: 8 });
  const erreur = creerElement("p", "alerte-erreur");
  erreur.setAttribute("data-erreur", "");
  erreur.hidden = true;
  const ouvrir = creerElement("button", "btn-primaire", "Ouvrir");
  ouvrir.type = "submit";
  const oubli = creerElement("button", "lien-bouton", "Code oublié ?");
  oubli.type = "button";
  formulaire.append(titre, etiquette, champ, erreur, ouvrir, oubli);
  ecran.append(formulaire);
  document.body.append(ecran);
  champ.focus();

  formulaire.addEventListener("submit", async function (evenement) {
    evenement.preventDefault();
    if (await empreinteCode(champ.value, reglages.code.sel) !== reglages.code.empreinte) {
      champ.value = "";
      montrerErreur(formulaire, "Code incorrect.");
      champ.focus();
      return;
    }
    ecrireStockage("session", CLE_DEVERROUILLE, true);
    ecran.remove();
    autres.forEach(function (element) { element.inert = false; });
    document.documentElement.classList.remove("verrouille");
  });

  // Sans le code, on ne peut que tout effacer : réglages, compte de test et session de cet appareil
  oubli.addEventListener("click", function () {
    if (!confirm(t("Effacer tous les réglages de ce site enregistrés sur cet appareil ? Tu seras aussi déconnecté·e."))) {
      return;
    }
    [CLE_DISCRETION, CLE_COMPTE_TEST, CLE_CHECKLIST].forEach(function (cle) { ecrireStockage("local", cle, null); });
    ecrireStockage("session", CLE_SESSION, null);
    location.reload();
  });
}

// Les trois interrupteurs de Mon espace
const zoneDiscretion = document.getElementById("discretion");
if (zoneDiscretion) {
  const caseDiscret = document.getElementById("mode-discret");
  const caseCode = document.getElementById("verrouillage");
  const caseSortie = document.getElementById("sortie");
  const formulaireCode = document.getElementById("formulaire-code");
  const statutDiscretion = document.getElementById("statut-discretion");

  function remplirDiscretion() {
    const reglages = reglagesDiscretion();
    caseDiscret.checked = reglages.discret;
    caseCode.checked = reglages.code !== null;
    caseSortie.checked = reglages.sortieNeutre;
  }
  remplirDiscretion();

  caseDiscret.addEventListener("change", function () {
    changerDiscretion({ discret: caseDiscret.checked });
    appliquerModeDiscret();
    statutDiscretion.textContent = caseDiscret.checked ? "Mode discret activé ✓" : "Mode discret désactivé";
  });

  caseSortie.addEventListener("change", function () {
    changerDiscretion({ sortieNeutre: caseSortie.checked });
    statutDiscretion.textContent = caseSortie.checked ? "La Sortie rapide ouvrira la météo ✓" : "La Sortie rapide reviendra à l'accueil";
  });

  caseCode.addEventListener("change", function () {
    if (caseCode.checked) {
      // Le code n'est enregistré qu'après le formulaire : jusque-là, l'interrupteur reste « en attente »
      formulaireCode.hidden = false;
      formulaireCode.querySelector("[data-erreur]").hidden = true;
      formulaireCode.querySelector("#code-nouveau").focus();
    } else {
      formulaireCode.hidden = true;
      changerDiscretion({ code: null });
      statutDiscretion.textContent = "Code retiré";
    }
  });

  formulaireCode.querySelector("[data-annuler-code]").addEventListener("click", function () {
    formulaireCode.reset();
    formulaireCode.hidden = true;
    remplirDiscretion();
    caseCode.focus();
  });

  formulaireCode.addEventListener("submit", async function (evenement) {
    evenement.preventDefault();
    const code = formulaireCode.querySelector("#code-nouveau").value;
    if (!/^\d{4,8}$/.test(code)) {
      montrerErreur(formulaireCode, "Le code doit faire 4 à 8 chiffres.");
      return;
    }
    if (code !== formulaireCode.querySelector("#code-confirmation").value) {
      montrerErreur(formulaireCode, "Les deux codes ne sont pas identiques.");
      return;
    }
    const sel = Array.from(crypto.getRandomValues(new Uint8Array(8))).map(function (o) { return o.toString(16).padStart(2, "0"); }).join("");
    changerDiscretion({ code: { sel: sel, empreinte: await empreinteCode(code, sel) } });
    ecrireStockage("session", CLE_DEVERROUILLE, true); // pas besoin de le retaper dans cet onglet
    formulaireCode.reset();
    formulaireCode.hidden = true;
    remplirDiscretion();
    statutDiscretion.textContent = "Code enregistré ✓ Il sera demandé au prochain onglet.";
    caseCode.focus();
  });
}

appliquerModeDiscret();
verrouillerSiBesoin();

// ---------- Sortie rapide (bouton en bas de chaque page) ----------
// 1. déconnexion (le jeton de session est effacé, le serveur est prévenu sans attendre la réponse) ;
// 2. départ vers la météo (réglage par défaut) ou vers l'accueil de Prisme. location.replace : la page quittée
//    est remplacée dans l'historique, le bouton « Retour » du navigateur n'y ramène donc pas.
//    Les autres pages déjà visitées restent dans l'historique : aucun site ne peut l'effacer.
const PAGE_SORTIE = adresse("index.html");

// La bulle « À bientôt » ne peut pas s'afficher ici : la page change tout de suite.
// On laisse donc un mot dans sessionStorage, et l'accueil l'affiche en arrivant (demarrer).
const CLE_ANNONCE = "prisme-annonce";

function sortieRapide() {
  if (etat.session && !reglagesDiscretion().sortieNeutre) {
    ecrireStockage("session", CLE_ANNONCE, "deconnexion");
  }
  if (etat.session && !SANS_SERVEUR) {
    fetch(API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "deconnexion", jeton: etat.session }),
      keepalive: true // la demande part même si la page se ferme
    }).catch(function () {});
  }
  oublierSession();
  ecrireStockage("session", CLE_DEVERROUILLE, null);
  location.replace(reglagesDiscretion().sortieNeutre ? SITE_NEUTRE : PAGE_SORTIE);
}

document.querySelectorAll(".sortie-rapide").forEach(function (bouton) {
  bouton.addEventListener("click", sortieRapide);
  if (reglagesDiscretion().sortieNeutre) {
    bouton.title = "Te déconnecte et ouvre la météo";
  }
});

// ---------- Démarrage ----------

// TEMPORAIRE (voir apiSansServeur) : bouton de connexion sans mot de passe, seulement en file://
function ajouterBoutonTest() {
  const vueConnexion = fenetre.querySelector('[data-vue="connexion"]');
  const bloc = creerElement("div", "bloc-test");
  bloc.append(creerElement("p", "petite-info", "Site ouvert sans serveur : les vrais comptes ne marchent pas. Le compte test garde tes choix dans ce navigateur."));
  const bouton = creerElement("button", "btn-primaire", "Connexion de test");
  bouton.type = "button";
  bouton.addEventListener("click", async function () {
    const resultat = await api("connexion-test");
    etat.session = resultat.jeton;
    ecrireStockage("session", CLE_SESSION, etat.session);
    appliquerDonnees(resultat);
    fenetre.close();
    afficherCompte();
    remplirProfil();
    annoncer("connexion");
  });
  bloc.append(bouton);
  vueConnexion.querySelector("h2").after(bloc);
}

if (SANS_SERVEUR) {
  ajouterBoutonTest();
}

async function demarrer() {
  etat.session = lireStockage("session", CLE_SESSION);
  if (etat.session) {
    try {
      appliquerDonnees(await api("moi"));
    } catch (erreur) {
      // Seule une session refusée par le serveur (401) est oubliée ; une coupure réseau ne déconnecte pas
      if (erreur.statut === 401 || erreur.statut === 400) {
        oublierSession();
      }
    }
  }
  afficherCompte();
  remplirProfil();

  // Arrivée après la Sortie rapide : la bulle « À bientôt » s'affiche ici, une seule fois
  const annonce = lireStockage("session", CLE_ANNONCE);
  if (annonce) {
    ecrireStockage("session", CLE_ANNONCE, null);
    annoncer(annonce);
  }
}

demarrer();
