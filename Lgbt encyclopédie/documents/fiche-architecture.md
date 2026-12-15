# Architecture de mon app

**À recopier à la main sur la fiche papier (note3-entretien-fiche-architecture.pdf), et à comprendre : à l'entretien, on me demande de l'expliquer avec mes mots.**

**Nom :** Prisme

**Adresse du site :** https://cleo-gpt.github.io/coursICT291/Lgbt%20encyclop%C3%A9die/site/ _(à remplacer par l'adresse sur mediamatique.ch quand le site y sera)_

**Repo :** https://github.com/Cleo-gpt/coursICT291 (dossier « Lgbt encyclopédie »)

## Fichiers (le plan de l'appartement)

- `index.html` sert à : la page d'accueil, avec les emplacements vides (recherche, `#liste-cartes`, `#etat`) que le JavaScript remplit. Les autres pages sont dans `pages/`.
- `style.css` (ici `css/style.css` et `css/coulure.css`) sert à : la mise en forme. `style.css` donne les couleurs, les tailles et les cartes ; `coulure.css` pose par-dessus le fond de ciel, le pot de peinture, le ruban et le menu éventail.
- `app.js` (le seul fichier JavaScript) sert à : charger `data.json`, fabriquer les cartes, faire marcher la recherche, le filtre, le formulaire, les comptes, le menu, la traduction.
- `data.json` contient (étiquettes) : `id`, `titre`, `date`, `heure`, `lieu`, `ville`, `region`, `type`, `accesPmr` (37 fiches de manifs). Voir `site/etiquettes.md`.

## Trajet des données

`data.json` → **fetch** (`chargerTexte()` / `chargerJson()`) → **mémoire JS** (le tableau `tousLesLieux`) → **cartes** (`afficherLieux()` appelle `creerCarteAccueil()` ; sur la page Manifs, `creerCarteManif()`) → écran

Quand on tape dans la recherche, `appliquerFiltres()` refait la liste à partir de `tousLesLieux` et redessine les cartes.

## 3 micro-interactions

1. Les boutons changent de couleur au survol et au clic (« je t'ai entendu·e »).
2. Les cartes apparaissent en fondu à chaque recherche ou filtre (« la liste a changé »).
3. Les erreurs du formulaire apparaissent en fondu dans `#erreurs` (« regarde ici »). _(Il y en a une quatrième : le menu éventail.)_

## Écarts maquette → code

- Police : Nunito partout au lieu de la police à empattements de la maquette (plus lisible sur téléphone).
- Le print du jour suit la vraie date, pas une date écrite en dur.
- Une recherche et une grille de 6 manifs sur l'accueil, absentes de la maquette.

## Journal IA : 3 prompts (titres seulement, détail dans le README)

1. Carte du monde de la page Voyager.
2. Moins de manifs sur l'accueil.
3. Bouton « Sortie rapide ».
