# Contrastes et parcours au clavier

**Mesure :** [WebAIM Contrast Checker](https://webaim.org/resources/contrastchecker/), le 15 décembre 2026, sur les couleurs réelles du site (`site/css/style.css` et `site/css/coulure.css`). J'ai d'abord calculé chaque ratio avec la formule WCAG, puis confirmé les 10 paires dans WebAIM (seules les couleurs ont été envoyées). WebAIM arrondit vers le bas, d'où 5,64 au lieu de 5,65.

Minimum : 4,5:1 pour le texte, 3:1 pour les grands textes et les contours.

## Maquette finale (`maquette-finale.html`, piste D avec Nunito)

Mesuré dans WebAIM le 15 décembre 2026, sur les couleurs de la piste D. Tout passe sans correction de couleur : la seule correction de la maquette est la police (Nunito à la place de la police à empattements et de la police étroite).

| Élément | Texte | Fond | Ratio | OK ? |
| --- | --- | --- | --- | --- |
| Texte courant | `#2a1845` | `#f6f1fc` | **14,3:1** | oui |
| Texte secondaire | `#54456d` | `#f6f1fc` | **7,71:1** | oui |
| Texte discret | `#6b5e82` | `#f6f1fc` | **5,32:1** | oui |
| Étiquettes violettes | `#5a32bd` | `#f6f1fc` | **7,20:1** | oui |
| Étiquettes violettes sur bloc doux | `#5a32bd` | `#ece3fa` | **6,44:1** | oui |
| Texte discret sur bloc doux | `#6b5e82` | `#ece3fa` | **4,77:1** | oui (le plus juste) |
| Bouton principal | `#ffffff` | `#6b3fd4` | **6,38:1** | oui |
| En-tête | `#fbf8ff` | `#3a1f6b` | **12,5:1** | oui |
| Texte discret de l'en-tête | `#cbbde6` | `#3a1f6b` | **7,53:1** | oui |
| Texte sur jaune | `#2a1845` | `#f5d90a` | **11,2:1** | oui |
| Numéros du calendrier | `#2a1845` | `#fbe0df` | **12,7:1** | oui |

## Site actuel (style Coulure)

| Élément | Texte | Fond | Ratio | OK ? |
| --- | --- | --- | --- | --- |
| Titres et texte courant | `#1f1b3a` | `#eef1f7` | **14,5:1** | oui |
| Texte discret | `#4f4a68` | `#eef1f7` | **7,38:1** | oui |
| Liens et étiquettes violettes | `#6b3fd4` | `#eef1f7` | **5,64:1** | oui |
| Bouton principal « Ouvrir le print » | `#ffffff` | `#6b3fd4` | **6,38:1** | oui |
| Bouton « Se connecter » | `#1f1b3a` | `#f5d90a` | **11,6:1** | oui |
| Menu et texte de l'en-tête | `#f6f3ff` | `#1f1b3a` | **15,0:1** | oui |
| Texte discret de l'en-tête | `#c9c4e0` | `#1f1b3a` | **9,76:1** | oui |
| Pilules du menu | `#1f1b3a` | `#c9a7ec` | **8,01:1** | oui |
| Pilule de la page courante | `#ffffff` | `#6b3fd4` | **6,38:1** | oui |
| Pire cas du fond céleste (violet sur le halo lilas) | `#6b3fd4` | `#dfd8fa` (`#e7e3fb` + halo à 15 %) | **4,66:1** | oui |

**Un défaut trouvé et corrigé le 15 décembre :** avec les halos du fond à 35 %, le texte violet tombait à **4,14:1** (sous 4,5). Les halos sont passés à 15 % et 20 % : le pire cas est maintenant 4,66:1.

## Ce qui ne passe pas par la couleur seule

- Carte de Voyager : chaque pays a une fiche en texte, et la légende écrit les niveaux à côté des couleurs.
- Page courante dans la barre d'onglets : l'icône passe de grisée à nette et le mot passe en violet.
- Erreurs du formulaire : le mot « Erreur : » commence le message.

## Parcours au clavier (page d'accueil, à partir du haut de la page)

| Tab n° | L'élément | Contour visible |
| --- | --- | --- |
| 1 | Lien « Aller au contenu » | oui, 3 px violet |
| 2 | Logo « Prisme » | oui, 3 px jaune |
| 3 | Bouton « Menu » | oui, 3 px jaune |
| 4 | Menu de langue | oui, 3 px jaune |
| 5 | « Se connecter » | oui, 3 px jaune |
| 6–7 | « Ouvrir le print », « Voir la collection » | oui, 3 px violet |
| 8–9 | Le print du jour, le crédit de l'artiste | oui, 3 px violet |
| 10 et suivants | Les jours du calendrier, un par un | oui, 3 px violet |

Dans le menu : Entrée sur « Menu » l'ouvre et met le focus sur « Calendrier » ; ↓ passe à « Prints » ; Échap le ferme et rend le focus au bouton « Menu ».
