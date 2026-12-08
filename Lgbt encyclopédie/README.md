# Prisme

Prisme est fait pour Emilie, 23 ans, lesbienne et très engagée : elle y trouve vite les manifs des fiertés les plus proches de chez elle, et apprend les mots des autres orientations dans le Dico.

**Site en ligne :** https://cleo-gpt.github.io/coursICT291/Lgbt%20encyclop%C3%A9die/site/

Calendrier du mois des fiertés, prints, dico, manifs et conseils voyage (projet ICT 291).

Sur GitHub Pages, il n'y a pas de PHP : le bouton « Connexion de test » ouvre un compte de démo gardé dans le navigateur.

```
Lgbt encyclopédie/
├── site/                  Le site en ligne (racine MAMP / hébergement)
│   ├── index.html         L'accueil (point d'entrée du site)
│   ├── pages/             Les autres pages : manifs, preparer-manif, dico, prints,
│   │                      print, voyager, ressources, mon-espace, confirmer
│   ├── data.json          Les 37 fiches de manifs (s10), lues par fetch (s11)
│   ├── pays.json          Les pays de Voyager et leur niveau (ILGA World, voir serveur/carte/)
│   ├── etiquettes.md      Étiquettes de data.json (s10)
│   ├── mes-cartes.md      Carte HTML ↔ étiquettes (s11)
│   ├── css/style.css      Styles (piste D, polices Nunito)
│   ├── css/coulure.css    Le style « Coulure » posé sur style.css (voir « Style Coulure »)
│   ├── app.js             Le seul fichier JS (à la racine, fiche s11) : comptes, cartes depuis data.json…
│   ├── langues/           Traductions (9 langues), générées depuis serveur/traductions/interface.tsv
│   ├── hors-ligne/        Copies .js de data.json, pays.json et de la carte, pour ouvrir le site
│   │                      sans serveur (file://) ; refaites par serveur/hors-ligne.mjs
│   ├── polices/           Nunito, Bricolage Grotesque (SIL OFL), servies par le site
│   ├── icones/            Icônes SVG (SVG Repo, voir « Sources des icônes »)
│   ├── images/            Illustrations (prints/ = une par jour de juin, JPEG
│   │                      d'origine en pleine qualité, à ne pas compresser)
│   └── api/               Serveur PHP des comptes (seul compte.php est public ;
│                          config.exemple.php = modèle, config.php = vrais réglages, pas sur GitHub)
├── serveur/               Mise en place MySQL : GUIDE.md + schema.sql
│   ├── traductions/       interface.tsv (FR → 9 langues) + generer.mjs qui refait site/langues/
│   └── carte/             Scripts qui refont pays.json (ILGA World) et la carte de Voyager
├── design/
│   ├── wireframes/        Wireframes (.dc.html + support.js, à garder ensemble)
│   │                      + 01-accueil-mobile.png, 02-recherche-filtre.png,
│   │                      03-detail-mobile.png (export e2-4, version grise)
│   ├── tests-utilisateurs.md  Fiche du test utilisateur (e2-7), à remplir pendant le test
│   ├── propositions/      Les 4 pistes graphiques (images + maquettes HTML)
│   ├── critique.md        Critique des 4 pistes
│   └── audits/            Daltonisme, eCH-0059, WCAG avancé
└── documents/
    ├── consignes/         Fiches du cours (PDF)
    └── idees/             Idée de départ, croquis, notes manuscrites
```

`data.json`, `etiquettes.md` et `mes-cartes.md` restent à côté de `index.html` : c'est ce que demandent les fiches s10 et s11.

Dans `app.js`, les chemins passent par `adresse("…")`, qui part de la racine du site :
le même code marche depuis `index.html` et depuis `pages/`.

## Recherche, filtre et formulaire (s12)

- **Accueil** : la recherche porte sur les étiquettes `titre` et `ville`, avec ou sans accents. Un mot absent affiche un message.
- **Manifs** : les boutons de région filtrent sur l'étiquette `region` (« Toutes » par défaut).
- **Proposer une manif** (page Manifs) : nom, ville et date. Le formulaire vide affiche ses erreurs dans `#erreurs`, sans `alert`.

Les fiches ajoutées par le formulaire restent affichées jusqu'au rechargement de la page : il n'y a pas de serveur pour les enregistrer.

## Suggestions au clavier (s13)

Sous la recherche de l'accueil, jusqu'à 5 titres ou villes sont proposés. ↓ et ↑ pour les parcourir, Entrée pour choisir, Échap pour fermer. La recherche attend 200 ms après la dernière lettre.

## Micro-interactions

- Les boutons changent de couleur en douceur au survol et au clic, avec un halo lavande. Ils disent : « ceci se clique, je t'ai entendu·e ».
- Les cartes des manifs apparaissent en fondu, au chargement, à chaque recherche et à chaque filtre. Elles disent : « la liste a changé ».
- Les erreurs du formulaire « Proposer une manif » apparaissent en fondu. Elles disent : « regarde ici : il y a quelque chose à corriger ».

Les trois sont coupés quand l'appareil demande moins d'animations (`prefers-reduced-motion: reduce`, à la fin de `css/style.css`).

## Vie privée

- **Aucun service extérieur** n'est contacté pendant la visite : la police Nunito est dans `site/polices/` (au lieu de Google Fonts, qui voyait l'adresse IP de chaque visiteur·euse).
- `<meta name="referrer" content="no-referrer">` sur toutes les pages : un site ouvert depuis Prisme (Instagram, une association, MétéoSuisse avec la sortie rapide) ne sait pas que la personne venait de Prisme.
- Les vrais mots de passe du serveur vont dans `site/api/config.php`, ignoré par git ; le dépôt public n'a que le modèle `config.exemple.php`.

## Style Coulure

Le site porte le style **Coulure** : un pot de peinture renversé en haut à gauche, dont le ruban arc-en-ciel ondule le long de la page, sur un fond de ciel pâle semé de petites étoiles or et lilas.
Il part de la piste D (`design/critique.md`) et change ses couleurs, la police des titres (Bricolage Grotesque) et les arrondis dans `site/css/coulure.css` ; `app.js` dessine le pot et le ruban, qui suit la hauteur de la page.
Sur les écrans étroits, le contenu se décale un peu vers la droite pour laisser la place au ruban. Le texte garde un contraste d'au moins 4.5:1.

La navigation est un **menu « éventail »** : le bouton rond « Menu » de l'en-tête ouvre un grand cercle d'où partent un arc et des traits vers six pilules lilas (une icône dans un rond blanc + le nom de la page), qui se déploient l'une après l'autre. Il se ferme avec Échap, un clic à côté ou en quittant le menu au clavier ; les flèches passent d'une page à l'autre. Avec « réduire les animations », les pilules apparaissent sans bouger. Sans JavaScript, les liens restent affichés en ligne.

Les autres pistes essayées (Étang, Affiche, Vitrail, Coulure nuit, Nuages dorés) restent en maquettes dans `design/propositions-artistiques/`.

## Langues

Le site est écrit en français et se traduit à l'affichage (menu de langue en haut de chaque page) :
français, allemand, italien, romanche, anglais, espagnol, portugais, néerlandais, polonais et albanais.
Seule l'interface est traduite ; les définitions du Dico, les fiches des manifs, les conseils et les noms de pays restent en français.

Les traductions ont été faites avec une IA (voir le journal IA) et doivent être relues par des personnes qui parlent ces langues, en particulier le romanche.
Pour corriger un texte : modifier `serveur/traductions/interface.tsv` (une colonne par langue), puis lancer `node serveur/traductions/generer.mjs`.

## Sources des icônes

Toutes viennent de [SVG Repo](https://www.svgrepo.com), collection *Solar Linear Icons*, auteur **Solar Icons**, licence **CC Attribution** ([CC BY 4.0](https://www.svgrepo.com/page/licensing/#CC%20Attribution)) : l'auteur doit être cité.

| Fichier (`site/icones/`) | Icône d'origine | Où |
| --- | --- | --- |
| `calendrier.svg` | [calendar](https://www.svgrepo.com/svg/524350/calendar) | Barre d'onglets (mobile) |
| `prints.svg` | [gallery](https://www.svgrepo.com/svg/524596/gallery) | Barre d'onglets |
| `dico.svg` | [book](https://www.svgrepo.com/svg/524328/book) | Barre d'onglets |
| `voyager.svg` | [earth](https://www.svgrepo.com/svg/524520/earth) | Barre d'onglets |
| `moi.svg` | [user](https://www.svgrepo.com/svg/524211/user) | Barre d'onglets |
| `loupe-blanche.svg` | [magnifer](https://www.svgrepo.com/svg/524713/magnifer) | Bouton « Naviguer » des recherches |

Modifications : `width`/`height` de 800 px retirés (la taille est donnée dans le HTML) et, pour `loupe-blanche.svg`, trait passé en blanc pour se voir sur le bouton violet.

Les drapeaux du menu de langue (`site/icones/drapeaux/`) sont dessinés pour Prisme en SVG, en version simplifiée : les drapeaux nationaux sont libres de droits. Le romanche n'a pas de drapeau propre : il a le drapeau suisse.

Chaque icône est posée à côté d'un mot, donc `alt=""` : le lecteur d'écran lit le mot, pas l'icône deux fois.

## État du projet (semaine 14)

Vérifié le 8 décembre 2026 sur le site en ligne (fenêtre privée, largeur 390 px).

| Point | Où j'en suis | Ce qui manque | Semaine prévue |
| --- | --- | --- | --- |
| Recevabilité Pages | fait | — (le site s'ouvre en fenêtre privée) | — |
| Recevabilité data.json fetch | fait | — (`data.json` chargé par `fetch`, statut 200) | — |
| Recevabilité HTML-CSS-JS | fait | — (ni Bootstrap, ni React, ni `.scss` ; le PHP des comptes ne tourne pas sur Pages, un compte de démo le remplace) | — |
| 1. Pages, data.json (30 fiches), fetch | fait | — (37 fiches, JSON valide d'après `controle-json.html` ; l'heure est vide pour quelques manifs pas encore annoncées) | — |
| 2. Recherche ou filtre, formulaire #erreurs | fait | — (« Zurich » → 1 carte, « zzzz » → message ; formulaire vide → 3 erreurs dans `#erreurs`, sans `alert`) | — |
| 3. 3 micro-interactions, responsive, SVG | fait | — (pas de débordement à 390 px, zones de tap ≥ 24 px, icônes SVG ajoutées cette semaine) | — |
| 4. Commits réguliers et parlants | fait | — (commits chaque semaine, messages qui disent ce qui change) | — |
| 5. README et journal IA | à moitié | Écrire moi-même, dans le journal IA, ce qui était faux et ce que j'ai corrigé (3 entrées) | 14 |

## Écarts avec la maquette

La maquette est la piste D (`design/propositions/piste-d-violet-arc-en-ciel.png`).

- **Maquette :** titres en police à empattements et petites étiquettes en police étroite (machine à écrire).
  **Code :** tout le site est en Nunito (police de la piste B).
  **Pourquoi :** Nunito est ronde et se lit mieux sur un téléphone ; la police étroite de D était difficile à lire en petit (voir `design/critique.md`).
- **Maquette :** « Print du jour · mar 16 juin », une date écrite en dur.
  **Code :** le print du jour suit la vraie date du jour.
  **Pourquoi :** Emilie revient chaque jour ; une date figée affichait un jour faux dès le lendemain.
- **Maquette :** pas de barre de recherche, et pas de grille de cartes de manifs sur l'accueil.
  **Code :** une recherche (titre ou ville) et une grille limitée aux 6 prochaines manifs, avec un lien vers la liste complète.
  **Pourquoi :** la recherche est demandée par la fiche s12 et sert la tâche d'Emilie (trouver une manif près de chez elle) ; avec les 37 fiches, l'accueil devenait beaucoup trop long sur téléphone.

## Journal IA

### 1. Carte du monde de la page Voyager

- **Outil et date :** Claude Code (Claude Opus), 1er décembre 2026
- **Ce que j'ai demandé :** « Inspire en toi pour la carte du monde » (avec une capture d'une carte du monde bleue)
- **Ce que l'IA a rendu de faux ou d'inutile :** _(à écrire par moi)_
- **Ce que j'ai corrigé à la main :** _(à écrire par moi)_ — fichiers `site/app.js`, `site/css/style.css` ; commit `0979574`

### 2. Moins de manifs sur l'accueil

- **Outil et date :** Claude Code (Claude Opus), 1er décembre 2026
- **Ce que j'ai demandé :** « Pour la page d'accueil mets moins de manifs »
- **Ce que l'IA a rendu de faux ou d'inutile :** _(à écrire par moi)_
- **Ce que j'ai corrigé à la main :** _(à écrire par moi)_ — fichiers `site/index.html`, `site/app.js` ; commit `70a3a5a`

### 3. Bouton « Sortie rapide »

- **Outil et date :** Claude Code (Claude Opus), 1er décembre 2026
- **Ce que j'ai demandé :** « répare le bouton sortie rapide », puis « La sortie me ramène sur la page meteo suisse » et « La page du site »
- **Ce que l'IA a rendu de faux ou d'inutile :** _(à écrire par moi)_
- **Ce que j'ai corrigé à la main :** _(à écrire par moi)_ — fichiers `site/app.js` et toutes les pages HTML (bouton) ; commit `0e302f3`
