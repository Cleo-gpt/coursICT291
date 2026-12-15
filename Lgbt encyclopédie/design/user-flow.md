# User flow : trouver une manif près de chez soi

**Tâche :** « Trouver la prochaine manif près de chez moi et l'ajouter à mon agenda » (Émilie, voir [persona.md](persona.md)).

## Les 4 jalons

| # | Jalon | Écran | Ce qu'Émilie fait | Ce que le site répond (retour visuel) |
| --- | --- | --- | --- | --- |
| 1 | Entrée en scène | Accueil (`index.html`) | Arrive avec une intention claire : voir ce qui se passe près d'elle | Le print du jour, le calendrier et la recherche « Ex : Lausanne, Genève, marche… » sont visibles sans défiler |
| 2 | Consultation / recherche | Accueil | Tape « Lausanne » dans la recherche | Jusqu'à 5 suggestions ; les cartes se réduisent en fondu aux manifs de Lausanne |
| 3 | Sélection / décision | Accueil → Manifs (`manifs.html#…`) | Clique sur « Voir le détail » de la carte | La carte de la manif s'ouvre dans la liste : date, heure, lieu, accès PMR |
| 4 | Conclusion gratifiante | Manifs | Clique sur « Ajouter à l'agenda » | Le bouton devient « Dans mon agenda ✓ » (si elle n'est pas connectée, la fenêtre de connexion s'ouvre d'abord) |

**4 clics ou moins** (recherche, détail, agenda, et la connexion si besoin).

## Test de l'impasse

- **Un écran sans retour ?** Non : chaque page intérieure a un bouton « ← Retour » ; le logo « Prisme » ramène à l'accueil et le bouton « Menu » ouvre les 6 pages ; sur téléphone, la barre d'onglets en bas reste visible.
- **Une action sans réponse visuelle ?** Non : recherche (cartes en fondu, message si rien), agenda (bouton qui change), formulaire (erreurs dans `#erreurs`).

## Cas d'échec

| Situation | Ce que voit Émilie |
| --- | --- |
| Recherche sans résultat (« zzzz ») | « Aucune manif ne correspond à ta recherche. » |
| `data.json` introuvable | « Impossible de charger les manifestations. Recharge la page dans un moment. » |
| Formulaire « Proposer une manif » vide | « Erreur : Le nom de la manif doit avoir au moins 3 caractères. Indique la ville où elle a lieu. Choisis la date de la manif. » |
