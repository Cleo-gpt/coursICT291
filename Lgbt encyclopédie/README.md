# Prisme

Prisme est fait pour Émilie, 23 ans, lesbienne et très engagée : elle y trouve vite les manifs des fiertés les plus proches de chez elle, et apprend les mots des autres orientations dans le Dico.

Site : https://cleo-gpt.github.io/coursICT291/Lgbt%20encyclop%C3%A9die/site/

Dossiers du rendu : [design/](design/) (note 1) · [UX.md](UX.md) · [TESTS.md](TESTS.md) · [fiche d'architecture](documents/fiche-architecture.md)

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
├── UX.md                  Recherche UX : persona, brief → site, 5 critères, point faible
├── TESTS.md               Plan de test (6 cas), test croisé, corrections, nouveau test
├── design/
│   ├── wireframes/        Wireframes (.dc.html + support.js, à garder ensemble)
│   │                      + 01-accueil-mobile.png, 02-recherche-filtre.png,
│   │                      03-detail-mobile.png (export e2-4, version grise)
│   ├── README.md          Les 9 éléments du dossier design : où est quoi, ce qui reste à faire
│   ├── persona.md, user-flow.md, brief.md, contrastes.md, choix.md
│   ├── maquette-finale.html + .png  La piste D corrigée (Nunito), avec ses captures
│   ├── tests-utilisateurs.md  Fiche du test utilisateur (e2-7), à remplir pendant le test
│   ├── propositions/      Les 4 pistes graphiques (images + maquettes HTML)
│   ├── critique.md        Critique des 4 pistes
│   └── audits/            Daltonisme, eCH-0059, WCAG avancé
└── documents/
    ├── consignes/         Fiches du cours (PDF)
    ├── fiche-architecture.md  Fiche d'entretien (note 3), à recopier sur papier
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

## Ce que j'ai ajouté

Le persona est Émilie (voir `design/persona.md`). Ses notes disent : « à voir si ça expose pas trop » et « toujours un bouton retour ».

### 1. Le bouton « Sortie rapide »

- **Ce que c'est :** un bouton en bas de chaque page. Un clic déconnecte la personne, la ramène à l'accueil de Prisme et remplace la page quittée dans l'historique : le bouton « Retour » du navigateur ne rouvre pas la page où elle était.
- **Pourquoi pour Émilie :** elle est très présente sur les réseaux et peut consulter Prisme dans un endroit où quelqu'un regarde son écran. Elle quitte en un geste, sans laisser de trace.
- **Où le voir :** en bas de chaque page (`site/index.html`, bouton `.sortie-rapide`) ; le code est la fonction `sortieRapide()` dans `site/app.js`.

### 2. La carte du monde de Voyager

- **Ce que c'est :** une carte où chaque pays est colorié selon ses lois sur les personnes LGBTQIA+ (4 niveaux), avec une fiche par pays : lois, attitudes de la population, conseil de sécurité.
- **Pourquoi pour Émilie :** ses notes demandent « information sur la communauté LGBT friendly dans le monde ». Les couleurs ne sont jamais seules : chaque pays a aussi sa fiche en texte, et la légende écrit les niveaux.
- **Où le voir :** page Voyager (`site/pages/voyager.html`), données dans `site/pays.json`.

### 3. Un menu qui ne fait pas quitter la page

- **Ce que c'est :** le menu éventail (voir « Style Coulure »). Il s'ouvre par-dessus la page, qui reste là, floue ; Échap ou un clic à côté le referme.
- **Pourquoi pour Émilie :** son user flow note « rester sur la page mais avoir un effet de plongée / aspiration ». Le menu part du bouton « Menu » et garde le retour à un geste (Échap, clic à côté, bouton rond qui devient une croix).
- **Où le voir :** bouton « Menu » en haut de chaque page ; code : `ajouterMenuEventail()` dans `site/app.js`, styles à la fin de `site/css/coulure.css`.

### Alternative écartée

Garder les polices Nunito servies par Google Fonts (une ligne dans le `<head>`, plus simple). Je l'ai écartée : Google voit l'adresse IP de chaque personne qui ouvre une page, ce qui va contre ce qu'Émilie craint (s'exposer). Les polices sont maintenant des fichiers dans `site/polices/`, et aucune page ne contacte un service extérieur.

## Micro-interactions

- **Boutons** — Il dit : « ceci se clique, je t'ai entendu·e ». Le bouton change de couleur en douceur au survol et au clic, avec un halo lavande (visible sur « Ouvrir le print », accueil).
- **Cartes des manifs** — Il dit : « la liste a changé ». Les cartes apparaissent en fondu au chargement, à chaque recherche et à chaque filtre (accueil et page Manifs).
- **Erreurs du formulaire** — Il dit : « regarde ici : il y a quelque chose à corriger ». Le message apparaît en fondu dans `#erreurs` (page Manifs, « Proposer une manif », en l'envoyant vide).
- **Menu éventail** — Il dit : « voilà où tu peux aller, et tu n'as pas quitté la page ». Le bouton « Menu » (en haut de chaque page) ouvre un halo autour de lui, d'où six pilules descendent l'une après l'autre ; la page derrière devient floue.
- **Pot de peinture** — Il dit : « je peux bouger, joue avec moi ». Au survol il penche un peu ; un clic le relève (la fin de la peinture glisse vers le bas et disparaît, puis les gouttes s'en vont), un autre clic le renverse et la peinture recoule. Son nom est traduit dans les 10 langues.

Les quatre sont coupés ou simplifiés quand l'appareil demande moins d'animations (`prefers-reduced-motion: reduce`, à la fin de `css/style.css` et de `css/coulure.css`).

## Vie privée

- **Aucun service extérieur** n'est contacté pendant la visite : la police Nunito est dans `site/polices/` (au lieu de Google Fonts, qui voyait l'adresse IP de chaque visiteur·euse).
- `<meta name="referrer" content="no-referrer">` sur toutes les pages : un site ouvert depuis Prisme (Instagram, une association, MétéoSuisse avec la sortie rapide) ne sait pas que la personne venait de Prisme.
- Les vrais mots de passe du serveur vont dans `site/api/config.php`, ignoré par git ; le dépôt public n'a que le modèle `config.exemple.php`.

## Style Coulure

Le site porte le style **Coulure** : un pot de peinture renversé en haut à gauche, dont le ruban arc-en-ciel ondule le long de la page, sur un fond de ciel pâle semé de petites étoiles or et lilas.
Il part de la piste D (`design/critique.md`) et change ses couleurs, la police des titres (Bricolage Grotesque) et les arrondis dans `site/css/coulure.css` ; `app.js` dessine le pot et le ruban, qui suit la hauteur de la page. Au chargement, la peinture sort du pot, qui se renverse, puis coule jusqu'en bas (animation coupée quand l'appareil demande moins d'animations).
Sur les écrans étroits, le contenu se décale un peu vers la droite pour laisser la place au ruban. Le texte garde un contraste d'au moins 4.5:1.

La navigation est un **menu « éventail »** : le bouton « Menu » ouvre un éventail de six pilules lilas (le nom de la page + une icône dans un rond blanc). À partir de 900 px de large, le bouton est au milieu de l'en-tête et les pilules s'ouvrent en demi-cercle sous lui, du milieu vers les bords, en trois vagues (Dico et Manifs, puis Prints et Voyager, puis Calendrier et Ressources) ; la fermeture suit l'ordre inverse. En dessous, le bouton est dans le coin en haut à droite et les pilules descendent vers le bas et la gauche. Le bouton est un simple rond, sans texte visible : « Menu » reste lu par les lecteurs d'écran, et la page en cours est mise en valeur dans l'éventail. Chaque page intérieure a aussi un bouton « ← Retour » en haut : il revient à la page d'avant, ou à l'accueil si on arrive directement. Il se ferme avec Échap, un clic à côté ou en quittant le menu au clavier ; à la souris, il s'ouvre sans contour de focus, au clavier le focus va sur la page en cours ; les flèches passent d'une page à l'autre. Avec « réduire les animations », les pilules apparaissent sans bouger. Sans JavaScript, les liens restent affichés en ligne.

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

Les six icônes du menu éventail (calendrier, image, livre, mégaphone, globe, cœur) sont dessinées pour Prisme, en SVG, dans `ajouterMenuEventail()` (`site/app.js`) : formes simples, pas de source extérieure, pas de licence à citer.
Les favicons (`site/images/icones/`) sont faits par `serveur/favicon.mjs` à partir du rond arc-en-ciel du logo (dessiné pour Prisme).

Chaque icône est posée à côté d'un mot, donc `alt=""` : le lecteur d'écran lit le mot, pas l'icône deux fois.

### Images, carte, données et polices

| Fichier | Source | Licence / droits |
| --- | --- | --- |
| `site/images/prints/*.jpg` (les prints du calendrier) | [La lanterne de Yuna](https://www.instagram.com/la_lanterne_de_yuna/), illustratrice | © de l'artiste, utilisées avec son accord. Le crédit est écrit sous chaque print (page d'accueil et page Print). |
| `site/images/carte-monde.svg` | Frontières [Natural Earth](https://www.naturalearthdata.com/) 1:110m, via le paquet `world-atlas` | Domaine public (Natural Earth) |
| `site/pays.json` (lois, niveaux) | [ILGA World Database](https://database.ilga.org/), données de juin 2026 | Source citée sur la page Voyager |
| `site/pays.json` (attitudes) | Williams Institute (UCLA), Global Acceptance Index 2017-2020 | Source citée sur la page Voyager |
| `site/polices/nunito-*.woff2` | [Nunito](https://fonts.google.com/specimen/Nunito) (fichiers copiés, rien n'est chargé depuis Google) | SIL Open Font License 1.1 (`site/polices/OFL.txt`) |
| `site/polices/bricolage-grotesque.woff2` | [Bricolage Grotesque](https://fonts.google.com/specimen/Bricolage+Grotesque) | SIL Open Font License 1.1 |
| `site/icones/drapeaux/*.svg` | dessinés pour Prisme | libres (drapeaux nationaux simplifiés) |

## État du projet

Semaine 14, vérifié le 15 décembre 2026 sur le site (navigateur neuf, largeur 390 px).

| Point | Où j'en suis | Ce qui manque | Semaine prévue |
| --- | --- | --- | --- |
| Recevabilité : site ouvert en navigation privée | à moitié | Il s'ouvre sur GitHub Pages ; l'adresse sur mediamatique.ch reste à publier | 14 |
| Recevabilité : `data.json` chargé par `fetch` | fait | — (37 fiches, `fetch` dans `chargerTexte()`, statut 200) | — |
| Recevabilité : HTML, CSS et JavaScript seuls | fait | — (ni Bootstrap, ni React, ni Sass ; `node_modules` n'est pas dans le dépôt) | — |
| Recevabilité : `release/` et « Release finale » | à faire | À faire à la dernière séance, avec `RELEASE.md` | dernière séance |
| 1. Site en ligne, `data.json` ≥ 20 fiches, `fetch` | fait | — | — |
| 2. Recherche ou filtre, formulaire `#erreurs` | fait | — (« zzzz » → message ; formulaire vide → 3 erreurs dans `#erreurs`, sans `alert`) | — |
| 3. Micro-interactions, responsive, SVG | fait | — (4 micro-interactions, aucun débordement à 390 px sur 10 pages, icônes SVG) | — |
| 4. Commits réguliers et parlants | fait | — (des commits chaque semaine depuis le 16 septembre) | — |
| 5. README et journal IA | à moitié | Écrire moi-même, dans le journal IA, ce qui était faux et ce que j'ai corrigé (3 entrées) | 14 |
| 6. Tests (`TESTS.md`) | à moitié | Plan de 6 cas fait ; reste le test croisé avec un·e camarade, deux corrections avec leur commit, puis le nouveau test | 14 |
| 7. Recherche UX (`UX.md`) | à moitié | Parties 1, 2, 3 et 5 écrites ; la partie 4 attend le test croisé | 14 |
| 8. Créativité (« Ce que j'ai ajouté ») | fait | — (3 éléments et une alternative écartée) | — |
| 9. Rendu professionnel (8 contrôles) | à moitié | 6 contrôles sur 8 passés ; le bouton « Connexion de test » est du texte provisoire visible, et l'orthographe reste à relire par moi (liste ci-dessous) | 14 |

Les 8 contrôles du rendu professionnel, passés le 15 décembre 2026 :

1. **Aucun texte provisoire visible : non.** Le bouton « Connexion de test » (et le pseudo « Compte test ») se voit en ligne, parce que le PHP des vrais comptes ne tourne pas sur GitHub Pages. À décider : le renommer en démo, ou le garder.
2. **`<title>` propre et `lang="fr"` : oui** sur les 11 pages (« Dico — Prisme », etc.).
3. **Console sans erreur rouge : oui** sur 10 pages ouvertes à 390 px, y compris pendant la recherche et le formulaire.
4. **Aucun 404 : oui** (aucune réponse 4xx sur ces 10 pages).
5. **Au plus deux fautes d'orthographe : à relire par moi.** Je n'en ai pas trouvé à l'écran, mais je ne l'ai pas relu mot à mot.
6. **Les trois états se voient : oui.** Chargement (« Chargement des manifestations… »), erreur (`data.json` bloqué → « Impossible de charger les manifestations… »), liste vide (« zzzz » → « Aucune manif ne correspond à ta recherche. »).
7. **Sources et licences des images et icônes : oui**, tableau « Sources des icônes » ci-dessus.
8. **Aucun fichier de brouillon : oui.** `.DS_Store` est dans `.gitignore`, aucun fichier « copie », « test » ou « ancien » dans le dépôt.

## Écarts avec la maquette

La maquette est la piste D (`design/propositions/piste-d-violet-arc-en-ciel.png`).

- **Maquette :** titres en police à empattements et petites étiquettes en police étroite (machine à écrire).
  **Code :** tout le site est en Nunito (police de la piste B).
  **Pourquoi :** Nunito est ronde et se lit mieux sur un téléphone ; la police étroite de D était difficile à lire en petit (voir `design/critique.md`).
- **Maquette :** « Print du jour · mar 16 juin », une date écrite en dur.
  **Code :** le print du jour suit la vraie date du jour.
  **Pourquoi :** Émilie revient chaque jour ; une date figée affichait un jour faux dès le lendemain.
- **Maquette :** pas de barre de recherche, et pas de grille de cartes de manifs sur l'accueil.
  **Code :** une recherche (titre ou ville) et une grille limitée aux 6 prochaines manifs, avec un lien vers la liste complète.
  **Pourquoi :** la recherche est demandée par la fiche s12 et sert la tâche d'Émilie (trouver une manif près de chez elle) ; avec les 37 fiches, l'accueil devenait beaucoup trop long sur téléphone.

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
