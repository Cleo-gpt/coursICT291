# Comptes Prisme : PHP + MySQL

Tout tient dans `site/api/` (deux fichiers PHP, aucune bibliothèque) et une base MySQL de 8 tables :
`compte.php` répond au site, `rappels.php` tourne une fois par jour (voir « Rappels : la tâche planifiée »).

## Sur ton Mac avec MAMP

1. **Dossier du site** : MAMP → *Preferences* (ou *Settings*) → *Server* → *Document Root*
   → choisis le dossier `Lgbt encyclopédie/site`.
2. **Démarrer** MAMP (*Start*). Par défaut : Apache sur le port `8888`, MySQL sur `8889`.
3. **Créer la base** : ouvre phpMyAdmin (bouton *WebStart* → *Tools* → *phpMyAdmin*)
   → onglet **Importer** → choisis [`schema.sql`](schema.sql) → **Exécuter**.
   Tu dois voir la base `prisme` avec 8 tables.
4. **Ouvrir le site** : http://localhost:8888
   (pas en double-cliquant `index.html`, sinon le PHP ne tourne pas).

Les réglages sont dans `site/api/config.php`. Ce fichier n'est **pas** sur GitHub (il contiendra tes vrais mots de passe) :
crée-le en copiant le modèle [`site/api/config.exemple.php`](../site/api/config.exemple.php). Sans lui, le site utilise
le modèle, qui a déjà les valeurs MAMP par défaut (utilisateur `root`, mot de passe `root`, port `8889`).

### Les e-mails : trois modes (dans `api/config.php`)

- **`'popup'`** (réglé par défaut) : démo sur ton Mac. Au lieu d'être envoyé, l'e-mail s'affiche
  dans une fenêtre sur le site, avec son bouton (« Confirmer mon adresse », « Accepter », le code…).
  Ce mode est **refusé automatiquement** si le site n'est pas ouvert depuis ton ordinateur :
  en ligne, n'importe qui verrait sinon les liens « mot de passe oublié » des autres.
- **`'smtp'`** : vrais e-mails, même depuis MAMP. Remplis `smtp_hote`, `smtp_port`, `smtp_securite`,
  `smtp_utilisateur`, `smtp_mot_de_passe` avec une vraie boîte mail :
  - Infomaniak : `mail.infomaniak.com`, port `465`, `'ssl'`, ton adresse et son mot de passe.
  - Gmail : `smtp.gmail.com`, port `465`, `'ssl'`, ton adresse Gmail et un
    **mot de passe d'application** (Compte Google → Sécurité → Validation en deux étapes → Mots de passe des applications).
  L'expéditeur (`expediteur`) doit être la même adresse que `smtp_utilisateur`, sinon l'e-mail est souvent refusé.
- **`'mail'`** : vrais e-mails avec la fonction `mail()` de l'hébergeur (ne marche pas sur MAMP).

## Sur ton hébergement

1. Envoie le contenu de `site/` sur le serveur (FTP ou gestionnaire de fichiers).
2. Crée une base MySQL chez ton hébergeur et importe `schema.sql` avec son phpMyAdmin.
   Si l'hébergeur impose un nom de base, retire les deux premières lignes du fichier
   (`CREATE DATABASE` et `USE`) et importe directement dans la base créée.
3. Copie `api/config.exemple.php` en `api/config.php` **sur le serveur**, puis modifie la copie :
   - `db_dsn` : hôte, port et nom de la base donnés par l'hébergeur
     (ex. `mysql:host=xyz.myd.infomaniak.com;dbname=abc_prisme;charset=utf8mb4`)
   - `db_utilisateur`, `db_mot_de_passe` : ceux de la base
   - `site_url` : `https://ton-domaine.ch`
   - `expediteur` : une adresse de ton domaine, avec un nom neutre (`Calendrier P. <compte@ton-domaine.ch>`)
   - `mode_email` : `'smtp'` (recommandé, avec la boîte mail de ton domaine) ou `'mail'`
4. Active le **HTTPS** (certificat gratuit Let's Encrypt chez presque tous les hébergeurs) :
   indispensable, sinon les mots de passe passent en clair.
5. Vérifie que `https://ton-domaine.ch/api/config.php` affiche une erreur « Forbidden » :
   le fichier [`.htaccess`](../site/api/.htaccess) bloque tout sauf `compte.php`.

Exigences : PHP 8.0 ou plus récent, MySQL 5.7+ ou MariaDB 10.3+ (presque tous les hébergeurs).

## Sécurité déjà en place

- Mots de passe chiffrés avec `password_hash()` (jamais stockés en clair).
- Requêtes SQL préparées partout : pas d'injection SQL.
- Pas de cookie : le jeton de session est gardé dans l'onglet (`sessionStorage`),
  donc déconnexion à la fermeture de l'onglet et pas d'attaque par formulaire envoyé depuis un autre site.
  Le serveur fait aussi expirer les sessions après 12 heures.
- Le site ne dit jamais si une adresse a un compte (inscription et « mot de passe oublié »
  répondent toujours pareil) : impossible de tester l'adresse de quelqu'un pour l'outer.
- Limite d'essais (15 minutes) : 30 connexions par adresse IP et 10 par identifiant, toutes IP confondues
  (IP gardée sous forme de hash). Le code à 6 chiffres est effacé après 5 codes faux.
- Les e-mails partent **après** la réponse : elle met le même temps qu'un compte existe ou non,
  et une panne du serveur d'e-mails ne change rien à la réponse (l'erreur va dans le journal PHP).
  Pour la même raison, une connexion avec un identifiant inconnu vérifie quand même un faux mot de passe.
- Le mode `'popup'` est refusé dès que le site n'est pas ouvert directement sur ton Mac
  (même derrière un tunnel ou un proxy comme ngrok ou Cloudflare).
- Changer d'adresse e-mail et supprimer le compte demandent le mot de passe. L'ancienne adresse reçoit
  un lien « Rétablis ton ancienne adresse » (7 jours), qui coupe aussi toutes les sessions.
- Le serveur n'accepte que du JSON (`Content-Type: application/json`), et refuse les adresses avec
  guillemets ou caractères de contrôle (ils casseraient l'envoi SMTP). En mode `'tls'`, l'envoi s'arrête
  si le chiffrement échoue (le mot de passe SMTP ne part jamais en clair).
- Inscriptions jamais confirmées : effacées après 2 jours.
- Liens et codes par e-mail à usage unique, avec expiration (15 min à 24 h).
- Orientation et ville : appliquées seulement après « Accepter » dans l'e-mail.
  « Ce n'est pas moi » annule, déconnecte tous les appareils et envoie un lien de nouveau mot de passe.
- Suppression du compte : efface aussi sessions, favoris, pays, agenda et liens (`ON DELETE CASCADE`).

## Rappels : la tâche planifiée (cron)

[`site/api/rappels.php`](../site/api/rappels.php) envoie le **rappel la veille** : un e-mail neutre (« Tu as noté
un événement pour demain dans ton agenda », sans nom de manif ni ville) à chaque personne qui a coché
« Rappel la veille » pour une manif du lendemain. Une seule fois par personne et par manif, même si le script
tourne plusieurs fois. Si l'envoi échoue, le passage suivant réessaie. Il fait aussi le ménage
(sessions et liens expirés, inscriptions jamais confirmées).

- **Sur ton Mac, pour tester** (mode `'popup'` : les e-mails s'affichent dans le Terminal au lieu de partir).
  `--date` fait comme si on était un autre jour, ici la veille de la manif d'Arosa :
  ```
  /Applications/MAMP/bin/php/php8.5.2/bin/php "site/api/rappels.php" --date=2027-01-15
  ```
- **Chez l'hébergeur** : panneau de l'hébergeur → *Tâches planifiées* (ou *Cron jobs*) → nouvelle tâche,
  **tous les jours à 18 h**, avec la commande :
  ```
  php /chemin/vers/le/site/api/rappels.php
  ```
  (le chemin exact est indiqué par l'hébergeur ; le script doit tourner avec la même version de PHP que le site).
  Tu peux aussi la lancer toutes les heures : rien n'est envoyé deux fois.
- Le script ne s'ouvre pas depuis le navigateur : `.htaccess` le bloque, et il refuse de tourner
  ailleurs qu'en ligne de commande.
- La table `rappels_envoyes` est créée par le script lui-même la première fois : rien à importer.

## Pas encore fait

- **Alertes de la région** : le choix est enregistré (`utilisateurs.alertes_region`), mais rien n'est encore
  envoyé. Il faudra retenir quelles manifs ont déjà été annoncées, puis ajouter l'envoi à `rappels.php`.
- **Page de confidentialité** : faite (`pages/confidentialite.html`). Avant la mise en ligne, remplir
  l'adresse de contact, la personne responsable et l'hébergeur (marqués « à compléter »).
