# UX : Prisme est pensé pour Émilie

Mesures faites le 15 décembre 2026 sur le site, à 390 px de large. Les sources de ce dossier sont dans [design/](design/README.md).

## 1. Pour qui, pour quoi

- **Persona :** Émilie, 23 ans, lausannoise, étudiante en cybersécurité, lesbienne, très engagée. Elle a peu de temps entre ses études et son engagement, et du mal à distinguer les sources fiables : les manifs sont éparpillées sur des sites et des réseaux différents. Voir [design/persona.md](design/persona.md).
- **Tâche principale :** « Trouver la prochaine manif près de chez moi et l'ajouter à mon agenda. » Voir [design/user-flow.md](design/user-flow.md).

Je fais cette tâche sur le site, de bout en bout : accueil → recherche « Lausanne » → « Voir le détail » → « Ajouter à l'agenda » → le bouton devient « Dans mon agenda ✓ ».

## 2. Du brief au site

Brief : [design/brief.md](design/brief.md) (section 3, écrans).

| Écran du brief | Ce que le site fait maintenant | Différence avec le brief, et pourquoi | Où le voir |
| --- | --- | --- | --- |
| Accueil | Print du jour, calendrier de juin, recherche avec suggestions, 6 prochaines manifs | Le print suit la vraie date du jour (la maquette l'avait écrite en dur) ; la recherche et la grille de 6 manifs sont ajoutées : elles servent la tâche d'Émilie | `index.html`, en haut puis en descendant |
| Recherche et filtre (Manifs) | Boutons de région, liste filtrée, message si rien | Aucune | `pages/manifs.html`, boutons sous le titre |
| Détail d'un print | Illustration en grand, titre, crédit de l'artiste, fil d'Ariane | Aucune | `pages/print.html`, clic sur un jour du calendrier |
| Dico | Recherche et une définition par orientation | Aucune | `pages/dico.html` |
| Voyager | Carte du monde par niveau de lois, fiche par pays | Écran ajouté à partir de mes notes (« information sur la communauté LGBT friendly dans le monde ») | `pages/voyager.html` |

Les autres écarts (police, style Coulure) sont dans « Écarts avec la maquette » du [README](README.md).

## 3. Les cinq critères

| Critère | Preuve | Où l'ouvrir |
| --- | --- | --- |
| **Lisibilité** | Le texte courant fait **16 px** (`font-size: 16px` sur `body`, relevé dans les outils de développement, onglet Calculé). Les petites étiquettes (« PRINT DU JOUR », badges, dates) font **14 px** (passées de 12,8 à 14 px le 15 décembre) | `site/css/style.css`, règle `body` ; page d'accueil |
| **Navigation** | Le logo « Prisme » ramène à l'accueil depuis toutes les pages. Sur téléphone, la barre d'onglets en bas montre la page où on est (mot en violet, icône plus nette que les autres). Sur le détail d'un print, un fil d'Ariane « Prints · juin 2026 · 1 » permet de revenir. Chaque page intérieure a un bouton « ← Retour » en haut. Le bouton rond « Menu » (sans texte visible, lu « Menu » par les lecteurs d'écran) ouvre les 6 pages, et la pilule de la page en cours est mise en valeur | Barre en bas (390 px) ; `pages/print.html` |
| **Retour visuel** | Quatre micro-interactions, décrites par « Il dit : … » dans le README : boutons qui changent de couleur, cartes en fondu, erreur du formulaire dans `#erreurs`, menu éventail. Après « Ajouter à l'agenda », le bouton devient « Dans mon agenda ✓ ». États de chargement, d'erreur et de liste vide écrits | Section « Micro-interactions » du README ; page Manifs |
| **Cohérence** | Un seul style de carte (`.carte-bloc` : fond blanc, coins arrondis, bord fin) sur l'accueil, Voyager et le Dico. Un seul style de titre : tous les `h1`, `h2` et `h3` utilisent la police `--font-titre` (Bricolage Grotesque). Un seul bouton principal (`.btn-primaire`, violet) sur toutes les pages | `site/css/style.css` (`.carte-bloc`, `.btn-primaire`) ; `index.html` et `pages/voyager.html` |
| **Accessibilité visuelle** | Contrastes mesurés : texte 14,5:1, texte discret 7,38:1, liens violets 5,64:1 (4,66:1 au pire endroit du fond céleste), bouton principal 6,38:1. Rien n'est dit par la couleur seule : la carte de Voyager a une fiche texte et une légende écrite ; l'erreur du formulaire commence par « Erreur : ». Contour de focus de 3 px sur tout | [design/contrastes.md](design/contrastes.md) (mesuré dans WebAIM) |

## 4. Ce que le test a changé

**À écrire après le test croisé** (voir [TESTS.md](TESTS.md), partie 2) : pas encore fait.

À remplir quand le test sera fait :
1. Un fait observé, pas un avis (« elle a cherché le bouton pendant 20 secondes »).
2. Le seul changement fait à cause de ce fait.
3. L'adresse du commit sur GitHub (celle qui finit par `/commit/` et le hash).
4. Ce qui était différent avant et après (captures dans `design/iteration/avant.png` et `apres.png`).

## 5. Ce qui reste faible

**Le critère le plus faible pour Émilie : la lisibilité des tout petits textes.**

- **Preuve :** les étiquettes font maintenant 14 px, mais quatre textes restent plus petits (relevé dans `site/css/style.css`) : les mots de la barre d'onglets en bas du téléphone (`.barre-onglets a`, 11,2 px), les numéros des jours du calendrier (`.jour .num`, 11,2 px), le pied de page (`.footer-site p`, 12 px) et la légende sous le print du jour (12 px). Ils passent le contraste, mais sont petits sur un écran de téléphone.
- **Ce que je changerais avec une semaine de plus :** les passer à 13 ou 14 px, en vérifiant que les cinq onglets tiennent toujours côte à côte à 390 px.

**Un ancien point faible, corrigé le 15 décembre :** Émilie demande « toujours un bouton retour pour ne jamais se perdre », et seul le détail d'un print en avait un. Chaque page intérieure a maintenant « ← Retour », et la page courante est repérée dans le menu (pilule mise en valeur) et dans la barre d'onglets du téléphone. Le nom de la page n'est plus écrit à côté du bouton « Menu » : il a été retiré pour garder un simple rond. Je l'ai vu moi-même en relisant le site ; il n'est pas venu d'un test.

Autres points faibles connus : les traductions faites par une IA doivent être relues (surtout le romanche) ; les prints ne couvrent pas encore tout le mois (les jours sans print restent des cases colorées).
