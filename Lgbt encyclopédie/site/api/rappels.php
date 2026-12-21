<?php
// Prisme — tâche planifiée (cron), à lancer une fois par jour, par exemple à 18 h :
//   php /chemin/vers/site/api/rappels.php
// 1. Rappel la veille : un e-mail neutre à chaque personne qui a coché « Rappel la veille »
//    pour une manif de demain (un seul e-mail même s'il y a plusieurs manifs).
// 2. Ménage : sessions et liens expirés, inscriptions jamais confirmées, vieux essais.
// Test sur ton Mac (mode « popup ») : les e-mails s'affichent au lieu de partir, et --date fait
// comme si on était un autre jour :  php site/api/rappels.php --date=2027-01-15
// Pas accessible depuis le navigateur : .htaccess le bloque, et le script refuse de tourner hors ligne de commande.

declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit;
}

define('PRISME_TACHE', true);
require __DIR__ . '/compte.php'; // réglages ($config), fiches des manifs et envoi des e-mails
ini_set('display_errors', '1');
date_default_timezone_set('Europe/Zurich');

// Le jour « aujourd'hui » : vrai jour, ou celui donné avec --date=AAAA-MM-JJ (pour tester)
$options = getopt('', ['date:']);
$aujourdhui = isset($options['date']) ? DateTimeImmutable::createFromFormat('!Y-m-d', $options['date']) : new DateTimeImmutable('today');
if ($aujourdhui === false) {
    fwrite(STDERR, "Date invalide : écris --date=AAAA-MM-JJ\n");
    exit(1);
}
$demain = $aujourdhui->modify('+1 day')->format('Y-m-d');

try {
    $bd = new PDO($config['db_dsn'], $config['db_utilisateur'], $config['db_mot_de_passe'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
} catch (PDOException $e) {
    fwrite(STDERR, 'Base de données injoignable : ' . $e->getMessage() . "\n");
    exit(1);
}

// Rappels déjà envoyés : le script peut tourner plusieurs fois par jour sans envoyer deux fois.
// (Créée ici si elle n'existe pas encore : rien à importer dans phpMyAdmin.)
$bd->exec('CREATE TABLE IF NOT EXISTS rappels_envoyes (
  utilisateur_id INT UNSIGNED NOT NULL,
  manif VARCHAR(80) NOT NULL,
  jour DATE NOT NULL,
  PRIMARY KEY (utilisateur_id, manif),
  FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs (id) ON DELETE CASCADE
) ENGINE=InnoDB');

// ---------- 1. Rappels de demain ----------

$manifsDeDemain = array_keys(array_filter(fichesManifs(), function (array $fiche) use ($demain) {
    return $fiche['date'] === $demain;
}));

$envoyes = 0;
$echecs = 0;
if ($manifsDeDemain !== []) {
    $marques = implode(', ', array_fill(0, count($manifsDeDemain), '?'));
    $requete = $bd->prepare("SELECT u.id, u.email, a.manif FROM agenda a JOIN utilisateurs u ON u.id = a.utilisateur_id
                             WHERE a.rappel = 1 AND u.email_confirme = 1 AND a.manif IN ($marques)");
    $requete->execute($manifsDeDemain);

    $parPersonne = [];
    foreach ($requete->fetchAll() as $ligne) {
        $parPersonne[$ligne['id']]['email'] = $ligne['email'];
        $parPersonne[$ligne['id']]['manifs'][] = $ligne['manif'];
    }

    $marquer = $bd->prepare('INSERT IGNORE INTO rappels_envoyes (utilisateur_id, manif, jour) VALUES (?, ?, ?)');
    $demarquer = $bd->prepare('DELETE FROM rappels_envoyes WHERE utilisateur_id = ? AND manif = ?');
    foreach ($parPersonne as $id => $personne) {
        // On garde seulement les manifs pas encore rappelées (INSERT IGNORE : 1 ligne = nouvelle)
        $nouvelles = [];
        foreach ($personne['manifs'] as $manif) {
            $marquer->execute([$id, $manif, $demain]);
            if ($marquer->rowCount() === 1) {
                $nouvelles[] = $manif;
            }
        }
        if ($nouvelles === []) {
            continue;
        }
        // E-mail neutre : ni le nom de la manif, ni la ville (quelqu'un pourrait lire la boîte mail)
        $email = [
            'message' => count($nouvelles) === 1
                ? 'Tu as noté un événement pour demain dans ton agenda.'
                : 'Tu as noté ' . count($nouvelles) . ' événements pour demain dans ton agenda.',
            'bouton' => ['Voir mon agenda', rtrim($config['site_url'], '/') . '/pages/mon-espace.html#agenda'],
            'note' => 'Tu reçois ce rappel parce que tu l\'as demandé. Pour ne plus le recevoir, décoche « Rappel la veille » dans ton agenda.',
        ];
        try {
            envoyerTout($config, $personne['email'], 'Rappel pour demain', $email);
            $envoyes++;
        } catch (Throwable $e) {
            // Pas envoyé : on enlève la marque, le prochain passage réessaiera
            foreach ($nouvelles as $manif) {
                $demarquer->execute([$id, $manif]);
            }
            $echecs++;
            fwrite(STDERR, 'E-mail non envoyé (compte ' . $id . ') : ' . $e->getMessage() . "\n");
        }
    }
}

// Envoie tout de suite (ici, pas de réponse à faire passer avant comme dans compte.php)
function envoyerTout(array $config, string $destinataire, string $sujet, array $email): void
{
    if ($config['mode_email'] === 'popup') {
        // Démo sur ton Mac : l'e-mail est affiché dans le terminal
        echo "--- E-mail (démo) à {$destinataire} : {$sujet}\n    {$email['message']}\n    [{$email['bouton'][0]}] {$email['bouton'][1]}\n";
        return;
    }
    $html = emailEnHtml($email);
    if ($config['mode_email'] === 'smtp') {
        envoyerSmtp($config, $destinataire, $sujet, $html);
        return;
    }
    $entetes = "MIME-Version: 1.0\r\nContent-Type: text/html; charset=UTF-8\r\nFrom: " . $config['expediteur'];
    if (!mail($destinataire, '=?UTF-8?B?' . base64_encode($sujet) . '?=', $html, $entetes)) {
        throw new RuntimeException('mail() a échoué');
    }
}

// ---------- 2. Ménage ----------

$bd->exec('DELETE FROM sessions WHERE expire_le < NOW()');
$bd->exec('DELETE FROM jetons_email WHERE expire_le < NOW()');
$bd->exec('DELETE FROM tentatives WHERE moment < NOW() - INTERVAL 15 MINUTE');
$bd->exec('DELETE FROM rappels_envoyes WHERE jour < CURDATE() - INTERVAL 1 DAY');
$inscriptions = $bd->exec('DELETE FROM utilisateurs WHERE email_confirme = 0 AND cree_le < NOW() - INTERVAL 2 DAY
    AND NOT EXISTS (SELECT 1 FROM jetons_email j WHERE j.utilisateur_id = utilisateurs.id AND j.expire_le > NOW())');

echo 'Prisme, ' . $aujourdhui->format('Y-m-d') . ' : ' . count($manifsDeDemain) . ' manif(s) demain, '
    . $envoyes . ' rappel(s) envoyé(s), ' . $echecs . ' échec(s), '
    . $inscriptions . " inscription(s) non confirmée(s) effacée(s).\n";
exit($echecs > 0 ? 1 : 0);
