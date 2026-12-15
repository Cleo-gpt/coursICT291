# Tests

## 1. Mon plan de test

Fait le 15 décembre 2026, dans un navigateur neuf (sans mémoire d'une visite), à 390 px de large, sur une copie locale du même code que le site en ligne. **À refaire sur l'adresse du site en ligne avant le rendu.**

| N° | Ce qu'on teste | Étapes | Résultat attendu | Résultat obtenu | OK ? |
| --- | --- | --- | --- | --- | --- |
| 1 | Cas normal : un mot qui existe | Accueil, taper « Zurich » dans la recherche | Une seule carte, « Zurich Pride » | 1 carte affichée, pas de message d'erreur | oui |
| 2 | Cas vide : aucun résultat | Accueil, taper « zzzz » | Un message dit que rien n'est trouvé, aucune carte | Aucune carte ; le message « Aucune manif ne correspond à ta recherche. » apparaît | oui |
| 3 | Cas vide : formulaire vide | Page Manifs, « Proposer une manif », cliquer sur envoyer sans rien écrire | Trois erreurs écrites dans `#erreurs`, sans fenêtre `alert` | « Erreur : Le nom de la manif doit avoir au moins 3 caractères. Indique la ville où elle a lieu. Choisis la date de la manif. », aucune fenêtre | oui |
| 4 | Limite : le nom a 2 caractères | Nom « ab », ville « Lausanne », date du 12.06.2027, envoyer | Une seule erreur sur le nom (minimum 3) | « Erreur : Le nom de la manif doit avoir au moins 3 caractères. » À 3 caractères (« abc »), le formulaire est accepté, `#erreurs` est vide | oui |
| 5 | Saisie bizarre : majuscules et accent | Accueil, taper « ZÜRICH » | Une seule carte, comme pour « Zurich » | 1 carte affichée (« zurich » et « geneve » sans accent donnent aussi 1 carte chacun) | oui |
| 6 | Saisie bizarre : espaces seuls | Page Manifs, nom « ␣␣␣ » et ville « ␣␣␣ » (espaces), pas de date, envoyer | Les espaces comptent pour rien : mêmes trois erreurs qu'un formulaire vide | Les trois erreurs apparaissent, comme au cas 3 | oui |

Constat en plus (cas 5, variante) : dans la recherche de l'accueil, trois espaces seuls ne filtrent rien (les 6 cartes restent affichées) et ne donnent pas de message. C'est voulu, mais je note ce que j'ai vu.

## 2. Test croisé reçu

- **Camarade :** _(à remplir)_
- **Date :** _(à remplir)_
- **Tâche :** « Tu habites à Lausanne. Trouve la prochaine manif près de chez toi et ajoute-la à ton agenda. » (5 minutes au plus)
- **Observations :** _(à remplir pendant le test : ce que la personne fait et dit, sans que j'aide)_
- **Réussite :** _(réussie / réussie avec aide / abandonnée, et en combien de minutes)_

## 3. Ce que j'ai corrigé

| Problème | Gravité | Commit |
| --- | --- | --- |
| _(à remplir : un problème vu pendant le test croisé, d'abord ceux qui bloquent la tâche)_ | | |
| _(à remplir)_ | | |

Aucune correction n'est écrite avant le test croisé : elles doivent venir de ce que ma ou mon camarade a vécu.

Corrections faites avant le test, pendant mes contrôles du 15 décembre (elles ne comptent pas comme corrections du test croisé) :

| Problème | Gravité | Commit |
| --- | --- | --- |
| Le texte violet tombait à 4,14:1 sur le halo lilas du fond (minimum 4,5:1) ; halos rendus plus clairs, pire cas à 4,66:1 | moyenne | [761cf4b](https://github.com/Cleo-gpt/coursICT291/commit/761cf4b) (le commit de l'animation de la peinture, qui contient aussi cette correction) |
| Pas de bouton « Retour » sur 9 pages sur 10, alors qu'Émilie demande « toujours un bouton retour » ; ajout d'un « ← Retour » (le nom de la page à côté de « Menu », ajouté dans ce commit, a été retiré depuis) | moyenne | [1a94d02](https://github.com/Cleo-gpt/coursICT291/commit/1a94d02) |

## 4. Nouveau test

À faire après les corrections : refaire les six cas du plan, et noter pour chacun le résultat d'avant et celui d'après.

| N° | Avant | Après | OK ? |
| --- | --- | --- | --- |
| 1 | 1 carte | _(à remplir)_ | |
| 2 | message « Aucune manif… » | _(à remplir)_ | |
| 3 | 3 erreurs dans `#erreurs` | _(à remplir)_ | |
| 4 | 1 erreur sur le nom | _(à remplir)_ | |
| 5 | 1 carte | _(à remplir)_ | |
| 6 | 3 erreurs dans `#erreurs` | _(à remplir)_ | |
