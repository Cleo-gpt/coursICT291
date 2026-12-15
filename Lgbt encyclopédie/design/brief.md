# Brief : Prisme

## 1. Pitch

Prisme est un site pour les personnes LGBTQIA+ qui veulent savoir ce qui se passe près de chez elles pendant le mois des fiertés. Il réunit un calendrier de juin avec une illustration par jour, la liste des manifs de Suisse à filtrer par région, un dico des orientations et une carte du monde des lois. Il le fait sans exposer la personne qui le consulte.

*(Le pitch doit être validé par l'enseignant·e.)*

## 2. Pour qui

Émilie, 23 ans, lausannoise, étudiante en cybersécurité, lesbienne, très engagée ([persona.md](persona.md)).
**Tâche principale :** trouver la prochaine manif près de chez elle et l'ajouter à son agenda ([user-flow.md](user-flow.md)).

## 3. Écrans

| Écran | Fichier | Ce qu'il contient (blocs) | Étiquettes de `data.json` utilisées |
| --- | --- | --- | --- |
| Accueil | `index.html` | Print du jour, calendrier de juin, recherche avec suggestions, 6 prochaines manifs | `titre`, `ville`, `date`, `heure` |
| Manifs | `pages/manifs.html` | Boutons de région, liste des manifs, « Proposer une manif » | `region`, `type`, `lieu`, `accesPmr` |
| Prints | `pages/prints.html`, `pages/print.html` | Grille des illustrations, détail d'un print avec son crédit | — |
| Dico | `pages/dico.html` | Recherche, une définition par orientation | — |
| Voyager | `pages/voyager.html` | Carte du monde, fiche par pays | `pays.json` |
| Mon espace | `pages/mon-espace.html` | Favoris, pays enregistrés, agenda, profil | — |

## 4. Fonctions obligatoires

- Les cartes viennent de `data.json` (≥ 20 fiches) par `fetch`.
- Recherche (accueil) **et** filtre par région (Manifs). Un message dit quand rien n'est trouvé.
- Formulaire « Proposer une manif », validé en JavaScript, erreurs dans `#erreurs`.
- Bouton « Sortie rapide » en bas de chaque page.
- Au moins 3 micro-interactions ; au moins une icône SVG.

## 5. Contraintes

- **Mobile d'abord :** lisible à 390 px de large, sans défilement de côté.
- **Lisibilité :** texte courant de 16 px au moins ; contrastes de 4,5:1 au moins ; rien n'est dit par la couleur seule.
- **Clavier :** tout se fait au clavier, avec un contour visible (3 px) sur l'élément actif.
- **Technique :** HTML, CSS et JavaScript seuls.

## 6. Interdits

- Aucun `alert` : les erreurs s'écrivent dans la page.
- Aucune bibliothèque (Bootstrap, React, Sass) et aucun service extérieur chargé pendant la visite (pas de Google Fonts).
- Aucune donnée personnelle affichée : pas d'étiquette `organisateur` ni `contact` dans `data.json`.
- Aucune information sur l'orientation d'une personne réelle.
- Pas de texte de moins de 12 px.
