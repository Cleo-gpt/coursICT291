<?php
// Prisme — API des comptes. Le site l'appelle avec fetch (POST + JSON).
// Toutes les requêtes SQL sont préparées : pas d'injection SQL possible.

declare(strict_types=1);
ini_set('display_errors', '0');

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

// config.php = vrais réglages (jamais sur GitHub) ; sinon le modèle avec les valeurs MAMP
$config = require (is_file(__DIR__ . '/config.php') ? __DIR__ . '/config.php' : __DIR__ . '/config.exemple.php');

// Valeurs acceptées
const AVATARS = ['arc-en-ciel', 'violet', 'rose', 'bleu', 'vert', 'orange', 'jaune',
    'carpe-01', 'carpe-02', 'carpe-03', 'carpe-04', 'carpe-05', 'carpe-06', 'carpe-07', 'carpe-08'];
const REGIONS = ['romande', 'alemanique', 'tessin'];
const TERMES = ['Agenre', 'Androgyne', 'Aromantique', 'Asexuel·le', 'Bigenre', 'Biromantique', 'Bisexuel·le',
    'Demi-boy', 'Demi-girl', 'Demisexuel·le', 'En questionnement', 'Gay', 'Genderfluid', 'Genderqueer',
    'Graysexuel·le', 'Homoromantique', 'Intergenre', 'Intersexe', 'Lesbienne', 'Non-binaire',
    'Omnisexuel·le', 'Pangenre', 'Panromantique', 'Pansexuel·le', 'Polyamorie', 'Polysexuel·le',
    'Skoliosexuel·le', 'Transfem', 'Transmasc', 'Trigenre'];
const DUREE_SESSION = '12 HOUR';
// Empreinte d'un mot de passe qui n'existe pas : vérifiée quand l'identifiant est inconnu (même durée de réponse)
const EMPREINTE_FACTICE = '$2y$12$6IAlPuHyE8ahvSa5cnwQ9uy1ybPNLEGPJE.UcdnMeGDr2OK30EFba';

// ---------- Outils ----------

function repondre(array $donnees, int $statut = 200)
{
    global $emailsDemo, $emailsAEnvoyer, $config;
    if (!empty($emailsDemo) && $statut === 200) {
        $donnees['emails_demo'] = $emailsDemo;
    }
    $corps = json_encode($donnees, JSON_UNESCAPED_UNICODE);
    http_response_code($statut);
    if (empty($emailsAEnvoyer) || $statut !== 200) {
        echo $corps;
        exit;
    }
    // Des e-mails à envoyer : la réponse part d'abord, l'envoi se fait ensuite.
    // Ainsi la réponse met le même temps qu'il y ait un e-mail ou pas (sinon on devinerait qu'un compte existe),
    // et une panne du serveur d'e-mails ne change pas la réponse.
    ignore_user_abort(true);
    header('Connection: close');
    header('Content-Length: ' . strlen($corps));
    echo $corps;
    if (function_exists('fastcgi_finish_request')) {
        fastcgi_finish_request();
    } else {
        while (ob_get_level() > 0) {
            ob_end_flush();
        }
        flush();
    }
    foreach ($emailsAEnvoyer as [$destinataire, $sujet, $html]) {
        try {
            if ($config['mode_email'] === 'smtp') {
                envoyerSmtp($config, $destinataire, $sujet, $html);
            } else {
                $entetes = "MIME-Version: 1.0\r\nContent-Type: text/html; charset=UTF-8\r\nFrom: " . $config['expediteur'];
                if (!mail($destinataire, '=?UTF-8?B?' . base64_encode($sujet) . '?=', $html, $entetes)) {
                    throw new RuntimeException('mail() a échoué');
                }
            }
        } catch (Throwable $e) {
            error_log('Prisme : e-mail non envoyé (' . $e->getMessage() . ')');
        }
    }
    exit;
}

// Pays acceptés en favori : les noms de pays.json (la même liste que la page Voyager)
function paysConnus(): array
{
    $pays = json_decode((string) @file_get_contents(__DIR__ . '/../pays.json'), true);
    return is_array($pays) ? array_column($pays, 'nom') : [];
}

// Identifiants d'agenda acceptés : un par fiche de data.json (s11),
// calculés comme dans app.js : "2026-06-13" + "Lausanne" → "2026-06-13-lausanne"
function manifsConnues(): array
{
    return array_keys(fichesManifs());
}

// Les fiches de data.json, rangées par identifiant d'agenda (utilisé aussi par rappels.php)
function fichesManifs(): array
{
    $fiches = json_decode((string) @file_get_contents(__DIR__ . '/../data.json'), true);
    if (!is_array($fiches)) {
        return [];
    }
    $accents = ['à' => 'a', 'â' => 'a', 'ä' => 'a', 'á' => 'a', 'ç' => 'c', 'é' => 'e', 'è' => 'e',
        'ê' => 'e', 'ë' => 'e', 'î' => 'i', 'ï' => 'i', 'í' => 'i', 'ô' => 'o', 'ö' => 'o', 'ó' => 'o',
        'ù' => 'u', 'û' => 'u', 'ü' => 'u', 'ú' => 'u', 'ñ' => 'n', 'ÿ' => 'y'];
    $ids = [];
    foreach ($fiches as $fiche) {
        if (!is_array($fiche) || !isset($fiche['date'], $fiche['ville'])) {
            continue;
        }
        $ville = strtr(mb_strtolower((string) $fiche['ville']), $accents);
        $ville = preg_replace('/[^a-z0-9]+/', '-', $ville);
        $ids[$fiche['date'] . '-' . $ville] = $fiche;
    }
    return $ids;
}

function erreur(string $message, int $statut = 400)
{
    repondre(['erreur' => $message], $statut);
}

// Mot de passe reçu : seulement une chaîne (un tableau JSON donnerait « Array »)
function motDePasseRecu(array $entree, string $cle = 'mdp'): string
{
    return is_string($entree[$cle] ?? null) ? $entree[$cle] : '';
}

function texte(array $entree, string $cle, int $max): string
{
    $valeur = $entree[$cle] ?? '';
    if (!is_string($valeur)) {
        return '';
    }
    $valeur = trim($valeur);
    return mb_strlen($valeur) > $max ? '' : $valeur;
}

function empreinte(string $valeur): string
{
    return hash('sha256', $valeur);
}

function nouveauJeton(): string
{
    return bin2hex(random_bytes(32));
}

function emailValide(string $email): bool
{
    // Pas de guillemets ni de caractère de contrôle : FILTER_VALIDATE_EMAIL accepte "a\<saut de ligne>b"@x.ch,
    // qui casserait l'envoi SMTP
    return strlen($email) <= 254 && !preg_match('/[\x00-\x1F\x7F"\\\\]/', $email)
        && filter_var($email, FILTER_VALIDATE_EMAIL) !== false;
}

function verifierMotDePasse(string $motDePasse): void
{
    if (mb_strlen($motDePasse) < 8) {
        erreur('Le mot de passe doit contenir au moins 8 caractères.');
    }
    if (strlen($motDePasse) > 72) {
        erreur('Le mot de passe est trop long (72 caractères au maximum, moins avec des accents ou des emojis).');
    }
}

// Pas plus de $max essais en 15 minutes pour une même action depuis la même adresse IP.
// $sujet (facultatif) : compte la limite pour un compte ou un identifiant, quelle que soit l'IP.
function limiter(PDO $bd, string $action, int $max = 10, ?string $sujet = null): void
{
    $cle = empreinte(($sujet === null ? ($_SERVER['REMOTE_ADDR'] ?? '') : 'sujet:' . $sujet) . '|' . $action);
    $bd->prepare('DELETE FROM tentatives WHERE moment < NOW() - INTERVAL 15 MINUTE')->execute();
    $requete = $bd->prepare('SELECT COUNT(*) FROM tentatives WHERE cle = ?');
    $requete->execute([$cle]);
    if ((int) $requete->fetchColumn() >= $max) {
        erreur('Trop de tentatives. Réessaie dans quelques minutes.', 429);
    }
    $bd->prepare('INSERT INTO tentatives (cle) VALUES (?)')->execute([$cle]);
}

// ---------- E-mails (neutres : jamais de détail sensible dedans) ----------
// Un e-mail = ['message' => texte, 'bouton' => [texte, lien], 'code' => '123456',
//              'autre' => [phrase, texte du lien, lien], 'note' => petit texte gris]

$emailsDemo = []; // mode « popup » : e-mails renvoyés au site au lieu d'être envoyés
$emailsAEnvoyer = []; // modes « smtp » et « mail » : envoyés par repondre(), après la réponse

function envoyerEmail(array $config, string $destinataire, string $sujet, array $email): void
{
    global $emailsDemo, $emailsAEnvoyer;
    if ($config['mode_email'] === 'popup') {
        $emailsDemo[] = ['a' => $destinataire, 'sujet' => $sujet] + $email;
        return;
    }
    $emailsAEnvoyer[] = [$destinataire, $sujet, emailEnHtml($email)];
}

function emailEnHtml(array $email): string
{
    $h = function (string $texte): string {
        return htmlspecialchars($texte, ENT_QUOTES, 'UTF-8');
    };
    $html = '<div style="font-family: Arial, sans-serif; font-size: 16px; line-height: 1.5; color: #2a1845; max-width: 480px;">'
        . '<p>Bonjour,</p><p>' . $h($email['message']) . '</p>';
    if (isset($email['code'])) {
        $html .= '<p style="font-size: 26px; font-weight: bold; letter-spacing: 4px;">' . $h($email['code']) . '</p>';
    }
    if (isset($email['bouton'])) {
        $html .= '<p style="margin: 28px 0;"><a href="' . $h($email['bouton'][1]) . '" style="background: #6b3fd4; color: #ffffff; '
            . 'padding: 14px 28px; border-radius: 999px; text-decoration: none; font-weight: bold;">' . $h($email['bouton'][0]) . '</a></p>';
    }
    if (isset($email['autre'])) {
        $html .= '<p>' . $h($email['autre'][0]) . ' <a href="' . $h($email['autre'][2]) . '" style="color: #5a32bd;">'
            . $h($email['autre'][1]) . '</a></p>';
    }
    if (isset($email['note'])) {
        $html .= '<p style="color: #6b5e82; font-size: 14px;">' . $h($email['note']) . '</p>';
    }
    return $html . '</div>';
}

// Envoi par SMTP (boîte mail de l'hébergeur, Gmail…), sans bibliothèque
function envoyerSmtp(array $config, string $destinataire, string $sujet, string $html): void
{
    $prefixe = $config['smtp_securite'] === 'ssl' ? 'ssl://' : '';
    $connexion = @stream_socket_client($prefixe . $config['smtp_hote'] . ':' . $config['smtp_port'], $numero, $message, 15);
    if ($connexion === false) {
        throw new RuntimeException('serveur SMTP injoignable : ' . $message);
    }
    stream_set_timeout($connexion, 15);

    // Lit la réponse (parfois sur plusieurs lignes) et vérifie le code attendu
    $attendre = function (string $code) use ($connexion) {
        $reponse = '';
        while (($ligne = fgets($connexion, 515)) !== false) {
            $reponse .= $ligne;
            if (strlen($ligne) < 4 || $ligne[3] === ' ') {
                break;
            }
        }
        if (strpos($reponse, $code) !== 0) {
            fclose($connexion);
            throw new RuntimeException('réponse SMTP inattendue (attendu ' . $code . ') : ' . trim($reponse));
        }
    };
    $dire = function (string $commande, string $code) use ($connexion, $attendre) {
        fwrite($connexion, $commande . "\r\n");
        $attendre($code);
    };

    preg_match('/<([^>]+)>/', $config['expediteur'], $trouve);
    $adresse = $trouve[1] ?? $config['expediteur'];
    $nom = trim(preg_replace('/<[^>]+>/', '', $config['expediteur']));
    $machine = parse_url($config['site_url'], PHP_URL_HOST) ?: 'localhost';

    $attendre('220');
    $dire('EHLO ' . $machine, '250');
    if ($config['smtp_securite'] === 'tls') {
        $dire('STARTTLS', '220');
        // Si le chiffrement échoue, on s'arrête : sinon le mot de passe SMTP partirait en clair
        if (stream_socket_enable_crypto($connexion, true, STREAM_CRYPTO_METHOD_TLS_CLIENT) !== true) {
            fclose($connexion);
            throw new RuntimeException('STARTTLS a échoué');
        }
        $dire('EHLO ' . $machine, '250');
    }
    if ($config['smtp_utilisateur'] !== '') {
        $dire('AUTH LOGIN', '334');
        $dire(base64_encode($config['smtp_utilisateur']), '334');
        $dire(base64_encode($config['smtp_mot_de_passe']), '235');
    }
    $dire('MAIL FROM:<' . $adresse . '>', '250');
    $dire('RCPT TO:<' . $destinataire . '>', '250');
    $dire('DATA', '354');

    $contenu = 'From: =?UTF-8?B?' . base64_encode($nom) . '?= <' . $adresse . ">\r\n"
        . 'To: <' . $destinataire . ">\r\n"
        . 'Subject: =?UTF-8?B?' . base64_encode($sujet) . "?=\r\n"
        . 'Date: ' . date('r') . "\r\n"
        . 'Message-ID: <' . bin2hex(random_bytes(12)) . '@' . $machine . ">\r\n"
        . "MIME-Version: 1.0\r\n"
        . "Content-Type: text/html; charset=UTF-8\r\n"
        . "Content-Transfer-Encoding: base64\r\n\r\n"
        . chunk_split(base64_encode($html));
    $dire($contenu . "\r\n.", '250');
    fwrite($connexion, "QUIT\r\n");
    fclose($connexion);
}

function lienConfirmation(array $config, string $type, string $jeton, string $extra = ''): string
{
    // Mode démo (seulement sur ton Mac) : le lien reprend l'adresse ouverte dans le navigateur
    // (ex. http://127.0.0.1:8891), pour marcher quel que soit le port. En ligne : site_url.
    $site = $config['site_url'];
    if ($config['mode_email'] === 'popup' && preg_match('/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/', $_SERVER['HTTP_HOST'] ?? '')) {
        $site = 'http://' . $_SERVER['HTTP_HOST'];
    }
    return $site . '/pages/confirmer.html?type=' . $type . '&jeton=' . $jeton . $extra;
}

// Crée un lien (ou un code) à usage unique, valable $duree
function creerJetonEmail(PDO $bd, int $id, string $type, string $duree, ?array $donnees = null, ?string $jeton = null): string
{
    $jeton = $jeton ?? nouveauJeton();
    $bd->prepare('DELETE FROM jetons_email WHERE utilisateur_id = ? AND type = ?')->execute([$id, $type]);
    $bd->prepare("INSERT INTO jetons_email (jeton_hash, utilisateur_id, type, donnees, expire_le)
                  VALUES (?, ?, ?, ?, NOW() + INTERVAL $duree)")
        ->execute([empreinte($type === 'code' ? $id . ':' . $jeton : $jeton), $id, $type,
            $donnees === null ? null : json_encode($donnees, JSON_UNESCAPED_UNICODE)]);
    return $jeton;
}

function lireJetonEmail(PDO $bd, string $hash, string $type): ?array
{
    $requete = $bd->prepare('SELECT * FROM jetons_email WHERE jeton_hash = ? AND type = ? AND expire_le > NOW()');
    $requete->execute([$hash, $type]);
    $ligne = $requete->fetch();
    return $ligne ?: null;
}

function envoyerLienReset(PDO $bd, array $config, array $utilisateur): void
{
    $jeton = creerJetonEmail($bd, (int) $utilisateur['id'], 'reset', '1 HOUR');
    envoyerEmail($config, $utilisateur['email'], 'Choisis un nouveau mot de passe', [
        'message' => 'Pour choisir un nouveau mot de passe, touche le bouton ci-dessous.',
        'bouton' => ['Choisir un nouveau mot de passe', lienConfirmation($config, 'reset', $jeton)],
        'note' => 'Ce lien expire dans 1 heure. Si tu n\'as rien demandé, ignore cet e-mail.',
    ]);
}

// ---------- Session ----------

function utilisateurConnecte(PDO $bd, array $entree): array
{
    $jeton = texte($entree, 'jeton', 64);
    $requete = $bd->prepare('SELECT u.* FROM sessions s JOIN utilisateurs u ON u.id = s.utilisateur_id
                             WHERE s.jeton_hash = ? AND s.expire_le > NOW()');
    $requete->execute([empreinte($jeton)]);
    $utilisateur = $requete->fetch();
    if (!$utilisateur) {
        erreur('Ta session a expiré, reconnecte-toi.', 401);
    }
    return $utilisateur;
}

function donneesCompte(PDO $bd, array $utilisateur): array
{
    $id = (int) $utilisateur['id'];
    $colonne = function (string $sql) use ($bd, $id) {
        $requete = $bd->prepare($sql);
        $requete->execute([$id]);
        return $requete->fetchAll(PDO::FETCH_COLUMN);
    };
    $requete = $bd->prepare('SELECT manif, rappel FROM agenda WHERE utilisateur_id = ?');
    $requete->execute([$id]);
    $agenda = array_map(function ($ligne) {
        return ['manif' => $ligne['manif'], 'rappel' => (bool) $ligne['rappel']];
    }, $requete->fetchAll());

    return [
        'profil' => [
            'pseudo' => $utilisateur['pseudo'],
            'email' => $utilisateur['email'],
            'avatar' => $utilisateur['avatar'],
            'orientation' => $utilisateur['orientation'],
            'ville' => $utilisateur['ville'],
            'region' => $utilisateur['region'],
            'alertes_region' => (bool) $utilisateur['alertes_region'],
        ],
        'favoris' => $colonne('SELECT jour FROM favoris WHERE utilisateur_id = ?'),
        'pays' => $colonne('SELECT pays FROM pays_favoris WHERE utilisateur_id = ?'),
        'agenda' => $agenda,
    ];
}

function trouverParEmail(PDO $bd, string $email): ?array
{
    $requete = $bd->prepare('SELECT * FROM utilisateurs WHERE email = ?');
    $requete->execute([$email]);
    return $requete->fetch() ?: null;
}

// Inclus par rappels.php (tâche planifiée) : on ne garde que les fonctions ci-dessus, pas de demande à lire
if (defined('PRISME_TACHE')) {
    return;
}

// ---------- Lecture de la demande ----------

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    erreur('Méthode non autorisée.', 405);
}
// Seulement du JSON : un autre site ne peut pas envoyer ce type de demande sans l'accord du navigateur
if (stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== 0) {
    erreur('Demande invalide.', 415);
}
$entree = json_decode((string) file_get_contents('php://input'), true);
if (!is_array($entree)) {
    erreur('Demande invalide.');
}

try {
    $bd = new PDO($config['db_dsn'], $config['db_utilisateur'], $config['db_mot_de_passe'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
} catch (PDOException $e) {
    erreur('Le serveur de comptes est indisponible pour le moment.', 503);
}

// Ménage de temps en temps : sessions et liens expirés
if (random_int(1, 50) === 1) {
    $bd->exec('DELETE FROM sessions WHERE expire_le < NOW()');
    $bd->exec('DELETE FROM jetons_email WHERE expire_le < NOW()');
    // Inscriptions jamais confirmées : effacées après 2 jours (elles bloqueraient l'adresse et le pseudo)
    $bd->exec('DELETE FROM utilisateurs WHERE email_confirme = 0 AND cree_le < NOW() - INTERVAL 2 DAY
               AND NOT EXISTS (SELECT 1 FROM jetons_email j WHERE j.utilisateur_id = utilisateurs.id AND j.expire_le > NOW())');
}

// Mode « popup » : les liens s'affichent sur le site. Seulement en local, sinon
// n'importe qui pourrait voir le lien « mot de passe oublié » d'une autre personne.
// Derrière un tunnel ou un proxy (ngrok, Cloudflare…), REMOTE_ADDR vaut aussi 127.0.0.1 : on vérifie donc
// aussi le nom du site demandé et l'absence d'en-têtes de transfert.
$enLocal = in_array($_SERVER['REMOTE_ADDR'] ?? '', ['127.0.0.1', '::1'], true)
    && preg_match('/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/', $_SERVER['HTTP_HOST'] ?? '') === 1
    && empty($_SERVER['HTTP_X_FORWARDED_FOR']) && empty($_SERVER['HTTP_FORWARDED'])
    && empty($_SERVER['HTTP_X_REAL_IP']) && empty($_SERVER['HTTP_CF_CONNECTING_IP']);
if ($config['mode_email'] === 'popup' && !$enLocal) {
    erreur('Mode « popup » interdit en ligne : mets mode_email à « smtp » ou « mail » dans api/config.php.', 500);
}

$action = texte($entree, 'action', 30);

// ---------- Actions ----------

try {
switch ($action) {

    case 'inscription':
        limiter($bd, 'inscription', 5);
        $pseudo = texte($entree, 'pseudo', 30);
        $email = mb_strtolower(texte($entree, 'email', 254));
        $motDePasse = motDePasseRecu($entree);
        if (mb_strlen($pseudo) < 2) {
            erreur('Ton pseudo doit faire entre 2 et 30 caractères.');
        }
        if (str_contains($pseudo, '@')) {
            erreur('Ton pseudo ne peut pas contenir « @ ».');
        }
        if (!emailValide($email)) {
            erreur('Cette adresse e-mail n\'est pas valide.');
        }
        verifierMotDePasse($motDePasse);

        $existant = trouverParEmail($bd, $email);
        $hash = password_hash($motDePasse, PASSWORD_DEFAULT);
        if ($existant === null) {
            $bd->prepare('INSERT INTO utilisateurs (email, mot_de_passe, pseudo) VALUES (?, ?, ?)')
                ->execute([$email, $hash, $pseudo]);
            $existant = ['id' => (int) $bd->lastInsertId(), 'email' => $email, 'email_confirme' => 0];
        }
        if ((int) $existant['email_confirme'] === 0) {
            // Le mot de passe et le pseudo ne sont appliqués qu'au clic sur le lien :
            // seule la personne qui reçoit l'e-mail peut donc fixer le mot de passe
            $jeton = creerJetonEmail($bd, (int) $existant['id'], 'inscription', '24 HOUR', ['mdp' => $hash, 'pseudo' => $pseudo]);
            envoyerEmail($config, $email, 'Confirme ton adresse e-mail', [
                'message' => 'Touche le bouton pour confirmer ton adresse et activer ton compte.',
                'bouton' => ['Confirmer mon adresse', lienConfirmation($config, 'inscription', $jeton)],
                'note' => 'Ce lien expire dans 24 heures. Si tu n\'as rien demandé, ignore cet e-mail.',
            ]);
        } else {
            // Compte déjà actif : on prévient la personne, sans rien révéler sur le site
            envoyerEmail($config, $email, 'Tentative de création de compte', [
                'message' => 'Quelqu\'un a essayé de créer un compte avec ton adresse, alors que tu en as déjà un. '
                    . 'Si c\'est toi, connecte-toi simplement. Si tu as oublié ton mot de passe, utilise « Mot de passe oublié ».',
            ]);
        }
        // Même réponse dans tous les cas : impossible de savoir si une adresse est inscrite
        repondre(['message' => 'Si cette adresse est valide, tu vas recevoir un e-mail pour activer ton compte.']);

    case 'connexion':
        // On peut se connecter avec son adresse e-mail ou son pseudo
        $identifiant = texte($entree, 'email', 254);
        // 30 essais par IP (une classe entière partage parfois la même IP) et 10 par identifiant, toutes IP confondues
        limiter($bd, 'connexion', 30);
        limiter($bd, 'connexion', 10, mb_strtolower($identifiant));
        $motDePasse = motDePasseRecu($entree);
        $utilisateur = null;
        if (str_contains($identifiant, '@')) {
            $candidat = trouverParEmail($bd, mb_strtolower($identifiant));
            $candidats = $candidat === null ? [] : [$candidat];
        } else {
            // Le pseudo n'est pas unique (sinon l'inscription révélerait qu'un pseudo est pris) :
            // on essaie le mot de passe sur chaque compte qui porte ce pseudo
            $requete = $bd->prepare('SELECT * FROM utilisateurs WHERE pseudo = ? AND email_confirme = 1 ORDER BY id LIMIT 20');
            $requete->execute([$identifiant]);
            $candidats = $requete->fetchAll();
        }
        foreach ($candidats as $candidat) {
            if (password_verify($motDePasse, $candidat['mot_de_passe'])) {
                $utilisateur = $candidat;
                break;
            }
        }
        if ($candidats === []) {
            // Même temps de calcul qu'avec un vrai compte : on ne doit pas deviner qu'une adresse est inscrite
            password_verify($motDePasse, EMPREINTE_FACTICE);
        }
        if ($utilisateur === null) {
            erreur('Identifiant ou mot de passe incorrect.', 401);
        }
        if ((int) $utilisateur['email_confirme'] === 0) {
            erreur('Confirme d\'abord ton adresse e-mail : regarde dans ta boîte mail.', 403);
        }
        if (password_needs_rehash($utilisateur['mot_de_passe'], PASSWORD_DEFAULT)) {
            $bd->prepare('UPDATE utilisateurs SET mot_de_passe = ? WHERE id = ?')
                ->execute([password_hash($motDePasse, PASSWORD_DEFAULT), $utilisateur['id']]);
        }
        $jeton = nouveauJeton();
        $bd->prepare('INSERT INTO sessions (jeton_hash, utilisateur_id, expire_le) VALUES (?, ?, NOW() + INTERVAL ' . DUREE_SESSION . ')')
            ->execute([empreinte($jeton), $utilisateur['id']]);
        repondre(['jeton' => $jeton] + donneesCompte($bd, $utilisateur));

    case 'moi':
        repondre(donneesCompte($bd, utilisateurConnecte($bd, $entree)));

    case 'deconnexion':
        $bd->prepare('DELETE FROM sessions WHERE jeton_hash = ?')->execute([empreinte(texte($entree, 'jeton', 64))]);
        repondre(['ok' => true]);

    case 'profil':
        $utilisateur = utilisateurConnecte($bd, $entree);
        limiter($bd, 'profil', 20, (string) $utilisateur['id']); // chaque changement d'orientation ou de ville envoie un e-mail
        $pseudo = texte($entree, 'pseudo', 30);
        $avatar = texte($entree, 'avatar', 20);
        $region = texte($entree, 'region', 20);
        $orientation = texte($entree, 'orientation', 40);
        $ville = texte($entree, 'ville', 80);
        if (mb_strlen($pseudo) < 2) {
            erreur('Ton pseudo doit faire entre 2 et 30 caractères.');
        }
        if (str_contains($pseudo, '@')) {
            erreur('Ton pseudo ne peut pas contenir « @ ».');
        }
        if (!in_array($avatar, AVATARS, true)) {
            erreur('Avatar inconnu.');
        }
        if ($region !== '' && !in_array($region, REGIONS, true)) {
            erreur('Région inconnue.');
        }
        if ($orientation !== '' && !in_array($orientation, TERMES, true)) {
            erreur('Orientation ou identité inconnue.');
        }

        // Paramètres obligatoires : enregistrés tout de suite
        $bd->prepare('UPDATE utilisateurs SET pseudo = ?, avatar = ?, region = ?, alertes_region = ? WHERE id = ?')
            ->execute([$pseudo, $avatar, $region === '' ? null : $region, !empty($entree['alertes_region']) ? 1 : 0, $utilisateur['id']]);

        // Paramètres facultatifs : appliqués seulement après le clic dans l'e-mail
        $attente = $orientation !== (string) $utilisateur['orientation'] || $ville !== (string) $utilisateur['ville'];
        if ($attente) {
            $jeton = creerJetonEmail($bd, (int) $utilisateur['id'], 'modif', '24 HOUR', ['orientation' => $orientation, 'ville' => $ville]);
            envoyerEmail($config, $utilisateur['email'], 'Confirme une modification de ton compte', [
                'message' => 'Tu t\'apprêtes à changer un paramètre non obligatoire de ton profil. Peux-tu confirmer qu\'il s\'agit bien de toi ?',
                'bouton' => ['Accepter', lienConfirmation($config, 'modif', $jeton)],
                'autre' => ['Ce n\'est pas toi ?', 'Annule le changement et réinitialise ton mot de passe',
                    lienConfirmation($config, 'modif', $jeton, '&refus=1')],
                'note' => 'Ce lien expire dans 24 heures.',
            ]);
        }
        $requete = $bd->prepare('SELECT * FROM utilisateurs WHERE id = ?');
        $requete->execute([$utilisateur['id']]);
        repondre(['attente' => $attente] + donneesCompte($bd, $requete->fetch()));

    case 'changer_email':
        $utilisateur = utilisateurConnecte($bd, $entree);
        limiter($bd, 'changer_email', 5);
        // Le mot de passe est demandé : une session volée ne suffit pas pour détourner le compte
        if (!password_verify(motDePasseRecu($entree), $utilisateur['mot_de_passe'])) {
            erreur('Mot de passe incorrect.', 403);
        }
        $email = mb_strtolower(texte($entree, 'email', 254));
        if (!emailValide($email)) {
            erreur('Cette adresse e-mail n\'est pas valide.');
        }
        if ($email === $utilisateur['email']) {
            erreur('C\'est déjà ton adresse actuelle.');
        }
        if (trouverParEmail($bd, $email) === null) {
            $jeton = creerJetonEmail($bd, (int) $utilisateur['id'], 'email', '24 HOUR', ['email' => $email]);
            envoyerEmail($config, $email, 'Confirme ta nouvelle adresse', [
                'message' => 'Touche le bouton pour confirmer ta nouvelle adresse e-mail.',
                'bouton' => ['Confirmer cette adresse', lienConfirmation($config, 'email', $jeton)],
                'note' => 'Ce lien expire dans 24 heures.',
            ]);
        }
        envoyerEmail($config, $utilisateur['email'], 'Changement d\'adresse demandé', [
            'message' => 'Une demande de changement d\'adresse e-mail a été faite sur ton compte. Si ce n\'est pas toi, '
                . 'choisis vite un nouveau mot de passe avec « Mot de passe oublié » sur le site. '
                . 'Si le changement est confirmé, tu recevras ici un lien pour l\'annuler.',
        ]);
        repondre(['message' => 'On a envoyé un lien de confirmation à ta nouvelle adresse. Ton ancienne adresse a été prévenue.']);

    case 'demander_code':
        $utilisateur = utilisateurConnecte($bd, $entree);
        limiter($bd, 'demander_code', 5);
        $code = (string) random_int(100000, 999999);
        creerJetonEmail($bd, (int) $utilisateur['id'], 'code', '15 MINUTE', null, $code);
        envoyerEmail($config, $utilisateur['email'], 'Ton code de sécurité', [
            'message' => 'Voici ton code pour changer de mot de passe :',
            'code' => $code,
            'note' => 'Il expire dans 15 minutes. Si tu n\'as rien demandé, change ton mot de passe.',
        ]);
        repondre(['message' => 'Un code t\'a été envoyé par e-mail.']);

    case 'changer_mdp':
        $utilisateur = utilisateurConnecte($bd, $entree);
        limiter($bd, 'changer_mdp', 5);
        $code = texte($entree, 'code', 6);
        $motDePasse = motDePasseRecu($entree);
        verifierMotDePasse($motDePasse);
        $ligne = lireJetonEmail($bd, empreinte($utilisateur['id'] . ':' . $code), 'code');
        if ($ligne === null) {
            // 5 mauvais codes pour ce compte (toutes IP confondues) : le code est effacé, il faut en redemander un
            $cleEchecs = empreinte('sujet:' . $utilisateur['id'] . '|code-faux');
            $bd->prepare('INSERT INTO tentatives (cle) VALUES (?)')->execute([$cleEchecs]);
            $requete = $bd->prepare('SELECT COUNT(*) FROM tentatives WHERE cle = ?');
            $requete->execute([$cleEchecs]);
            if ((int) $requete->fetchColumn() >= 5) {
                $bd->prepare("DELETE FROM jetons_email WHERE utilisateur_id = ? AND type = 'code'")->execute([$utilisateur['id']]);
                $bd->prepare('DELETE FROM tentatives WHERE cle = ?')->execute([$cleEchecs]);
                erreur('Trop de codes faux : demande un nouveau code.');
            }
            erreur('Le code est incorrect ou a expiré. Demande un nouveau code.');
        }
        $bd->prepare('UPDATE utilisateurs SET mot_de_passe = ? WHERE id = ?')
            ->execute([password_hash($motDePasse, PASSWORD_DEFAULT), $utilisateur['id']]);
        $bd->prepare('DELETE FROM jetons_email WHERE jeton_hash = ?')->execute([$ligne['jeton_hash']]);
        // Déconnecte les autres appareils
        $bd->prepare('DELETE FROM sessions WHERE utilisateur_id = ? AND jeton_hash <> ?')
            ->execute([$utilisateur['id'], empreinte(texte($entree, 'jeton', 64))]);
        repondre(['message' => 'Ton mot de passe a été changé ✓']);

    case 'oubli':
        limiter($bd, 'oubli', 5);
        $utilisateur = trouverParEmail($bd, mb_strtolower(texte($entree, 'email', 254)));
        if ($utilisateur !== null && (int) $utilisateur['email_confirme'] === 1) {
            envoyerLienReset($bd, $config, $utilisateur);
        }
        repondre(['message' => 'Si un compte existe avec cette adresse, tu vas recevoir un lien pour choisir un nouveau mot de passe.']);

    case 'confirmer':
        limiter($bd, 'confirmer', 20);
        $type = texte($entree, 'type', 20);
        if (!in_array($type, ['inscription', 'email', 'modif', 'reset'], true)) {
            erreur('Lien invalide.');
        }
        $ligne = lireJetonEmail($bd, empreinte(texte($entree, 'lien', 64)), $type);
        if ($ligne === null) {
            erreur('Ce lien a déjà servi ou a expiré. Si ton compte est déjà activé, connecte-toi simplement ; '
                . 'sinon, recommence depuis le site.', 410);
        }
        $id = (int) $ligne['utilisateur_id'];
        $donnees = json_decode((string) $ligne['donnees'], true) ?: [];
        $supprimer = $bd->prepare('DELETE FROM jetons_email WHERE jeton_hash = ?');

        if ($type === 'inscription') {
            // Lien déjà utilisé (deuxième clic, page rechargée) : le compte est actif, on le dit simplement
            if (!empty($donnees['fait'])) {
                repondre(['message' => 'Ton compte est déjà activé. Tu peux te connecter.']);
            }
            $bd->prepare('UPDATE utilisateurs SET email_confirme = 1, mot_de_passe = ?, pseudo = ? WHERE id = ?')
                ->execute([$donnees['mdp'], $donnees['pseudo'], $id]);
            // On garde le lien jusqu'à son expiration, sans le mot de passe, pour reconnaître un deuxième clic
            $bd->prepare('UPDATE jetons_email SET donnees = ? WHERE jeton_hash = ?')
                ->execute(['{"fait":true}', $ligne['jeton_hash']]);
            repondre(['message' => 'Ton adresse est confirmée. Tu peux te connecter.']);
        }
        if ($type === 'email') {
            if (trouverParEmail($bd, $donnees['email']) !== null) {
                erreur('Cette adresse est déjà utilisée par un autre compte.');
            }
            $requete = $bd->prepare('SELECT * FROM utilisateurs WHERE id = ?');
            $requete->execute([$id]);
            $avant = $requete->fetch();
            $bd->prepare('UPDATE utilisateurs SET email = ? WHERE id = ?')->execute([$donnees['email'], $id]);
            $supprimer->execute([$ligne['jeton_hash']]);
            // Les liens « nouveau mot de passe » envoyés à l'ancienne adresse ne servent plus
            $bd->prepare("DELETE FROM jetons_email WHERE utilisateur_id = ? AND type = 'reset'")->execute([$id]);
            if (!empty($donnees['annulation'])) {
                // Retour à l'ancienne adresse depuis l'e-mail « Ce n'est pas toi ? » : on coupe tout et on sécurise
                $bd->prepare('DELETE FROM sessions WHERE utilisateur_id = ?')->execute([$id]);
                $avant['email'] = $donnees['email'];
                envoyerLienReset($bd, $config, $avant);
                repondre(['message' => 'Ton adresse e-mail d\'avant est rétablie et tous les appareils ont été déconnectés. '
                    . 'On t\'a envoyé un e-mail pour choisir un nouveau mot de passe.']);
            }
            // L'ancienne adresse reçoit un lien pour annuler, valable 7 jours
            $retour = creerJetonEmail($bd, $id, 'email', '7 DAY', ['email' => $avant['email'], 'annulation' => true]);
            envoyerEmail($config, $avant['email'], 'Ton adresse e-mail a été changée', [
                'message' => 'L\'adresse e-mail de ton compte vient d\'être changée. Si c\'est toi, tu n\'as rien à faire.',
                'autre' => ['Ce n\'est pas toi ?', 'Rétablis ton ancienne adresse', lienConfirmation($config, 'email', $retour, '&annulation=1')],
                'note' => 'Ce lien expire dans 7 jours.',
            ]);
            repondre(['message' => 'Ta nouvelle adresse e-mail est enregistrée.']);
        }
        if ($type === 'modif') {
            $supprimer->execute([$ligne['jeton_hash']]);
            if (!empty($entree['refus'])) {
                // Ce n'est pas la personne : on annule, on déconnecte tout et on envoie un lien de mot de passe
                $bd->prepare('DELETE FROM sessions WHERE utilisateur_id = ?')->execute([$id]);
                $requete = $bd->prepare('SELECT * FROM utilisateurs WHERE id = ?');
                $requete->execute([$id]);
                envoyerLienReset($bd, $config, $requete->fetch());
                repondre(['message' => 'La modification est annulée et tous les appareils ont été déconnectés. '
                    . 'On t\'a envoyé un e-mail pour choisir un nouveau mot de passe.']);
            }
            $bd->prepare('UPDATE utilisateurs SET orientation = ?, ville = ? WHERE id = ?')
                ->execute([($donnees['orientation'] ?? '') ?: null, ($donnees['ville'] ?? '') ?: null, $id]);
            repondre(['message' => 'C\'est confirmé : la modification de ton profil est enregistrée.']);
        }
        // reset : nouveau mot de passe
        $motDePasse = motDePasseRecu($entree);
        verifierMotDePasse($motDePasse);
        $bd->prepare('UPDATE utilisateurs SET mot_de_passe = ?, email_confirme = 1 WHERE id = ?')
            ->execute([password_hash($motDePasse, PASSWORD_DEFAULT), $id]);
        $supprimer->execute([$ligne['jeton_hash']]);
        $bd->prepare('DELETE FROM sessions WHERE utilisateur_id = ?')->execute([$id]);
        repondre(['message' => 'Ton nouveau mot de passe est enregistré. Tu peux te connecter.']);

    case 'basculer':
        $utilisateur = utilisateurConnecte($bd, $entree);
        $table = texte($entree, 'table', 20);
        $valeur = texte($entree, 'valeur', 80);
        $tables = [
            'favoris' => ['favoris', 'jour', preg_match('/^j(0[1-9]|[12][0-9]|30)$/', $valeur) === 1],
            'pays' => ['pays_favoris', 'pays', in_array($valeur, paysConnus(), true)],
            'agenda' => ['agenda', 'manif', in_array($valeur, manifsConnues(), true)],
        ];
        if (!isset($tables[$table]) || !$tables[$table][2]) {
            erreur('Valeur inconnue.');
        }
        [$nomTable, $colonne] = $tables[$table];
        $retrait = $bd->prepare("DELETE FROM $nomTable WHERE utilisateur_id = ? AND $colonne = ?");
        $retrait->execute([$utilisateur['id'], $valeur]);
        $actif = $retrait->rowCount() === 0;
        if ($actif) {
            // INSERT IGNORE : deux clics simultanés ne provoquent pas d'erreur (clé déjà présente)
            $bd->prepare("INSERT IGNORE INTO $nomTable (utilisateur_id, $colonne) VALUES (?, ?)")->execute([$utilisateur['id'], $valeur]);
            if ($nomTable === 'agenda') {
                // Le rappel par e-mail se coche soi-même dans Mon espace (pas d'e-mail non demandé)
                $bd->prepare('UPDATE agenda SET rappel = 0 WHERE utilisateur_id = ? AND manif = ?')->execute([$utilisateur['id'], $valeur]);
            }
        }
        repondre(['actif' => $actif]);

    case 'rappel':
        $utilisateur = utilisateurConnecte($bd, $entree);
        $bd->prepare('UPDATE agenda SET rappel = ? WHERE utilisateur_id = ? AND manif = ?')
            ->execute([!empty($entree['rappel']) ? 1 : 0, $utilisateur['id'], texte($entree, 'manif', 80)]);
        repondre(['ok' => true]);

    case 'supprimer_compte':
        $utilisateur = utilisateurConnecte($bd, $entree);
        limiter($bd, 'supprimer_compte', 5);
        if (!password_verify(motDePasseRecu($entree), $utilisateur['mot_de_passe'])) {
            erreur('Mot de passe incorrect.', 403);
        }
        // ON DELETE CASCADE efface aussi sessions, favoris, pays, agenda et liens
        $bd->prepare('DELETE FROM utilisateurs WHERE id = ?')->execute([$utilisateur['id']]);
        repondre(['message' => 'Ton compte et toutes tes données ont été effacés.']);

    default:
        erreur('Action inconnue.');
}
} catch (PDOException $e) {
    // Erreur de base de données imprévue : une réponse JSON claire plutôt qu'une page vide
    error_log('Prisme : ' . $e->getMessage());
    erreur('Erreur du serveur. Réessaie dans un moment.', 500);
}
