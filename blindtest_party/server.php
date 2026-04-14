<?php
/* =============================================
   BLINDTEST PARTY - server.php
   Serveur PHP : traite toutes les requêtes AJAX
   ============================================= */

// === EN-TÊTES HTTP ===
// On indique que la réponse est en JSON
header('Content-Type: application/json; charset=utf-8');

// Autoriser les requêtes depuis n'importe quelle origine (CORS)
// Important pour les tests en local
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST');
header('Access-Control-Allow-Headers: Content-Type');


// ===== BASE DE DONNÉES DES QUESTIONS =====
// Stockées dans un tableau PHP (pas besoin de base de données)

$questions = [
    [
        "id"            => 0,
        "audio"         => "audio/question1_coupé.mp3",
        "reponses"      => ["stromae", "papaoutai", "papa ou t es"],
        "bonne_reponse" => "Stromae - Papaoutai"
    ],
    [
        "id"            => 1,
        "audio"         => "audio/question2_coupé.mp3",
        "reponses"      => ["werenoi", "chemin d or", "chemin dor"],
        "bonne_reponse" => "Werenoi - Chemin d'or"
    ],
    [
        "id"            => 2,
        "audio"         => "audio/question3_coupé.mp3",
        "reponses"      => ["vegedream", "ramenez la coupe a la maison", "ramenez la coupe", "coupe a la maison"],
        "bonne_reponse" => "Vegedream - Ramenez la coupe à la maison"
    ],
    [
        "id"            => 3,
        "audio"         => "audio/question4_coupé.mp3",
        "reponses"      => ["drake", "gods plan", "god s plan"],
        "bonne_reponse" => "Drake - God's Plan"
    ],
    [
        "id"            => 4,
        "audio"         => "audio/question5_coupé.mp3",
        "reponses"      => ["mohammed allaoua", "allaoua", "tismin"],
        "bonne_reponse" => "Mohammed Allaoua - Tismin"
    ]
];

// ===== CHEMINS DES FICHIERS JSON =====
// Ces fichiers stockent les données persistantes (joueurs, scores, chat)

$fichier_joueurs = __DIR__ . '/data/joueurs.json';
$fichier_scores  = __DIR__ . '/data/scores.json';
$fichier_chat    = __DIR__ . '/data/chat.json';

// On crée le dossier /data s'il n'existe pas
if (!is_dir(__DIR__ . '/data')) {
    mkdir(__DIR__ . '/data', 0755, true);
}


// ===== FONCTIONS UTILITAIRES =====

/**
 * Lire un fichier JSON et retourner un tableau PHP
 * Si le fichier n'existe pas, on retourne un tableau vide
 */
function lireFichierJSON($chemin) {
    if (!file_exists($chemin)) {
        return []; // Fichier inexistant -> tableau vide
    }
    $contenu = file_get_contents($chemin);
    $donnees = json_decode($contenu, true); // true = tableau associatif
    return $donnees ?: []; // Si erreur JSON, on retourne tableau vide
}

/**
 * Écrire un tableau PHP dans un fichier JSON
 * JSON_PRETTY_PRINT = formatage lisible par un humain
 * JSON_UNESCAPED_UNICODE = on garde les accents tels quels
 */
function ecrireFichierJSON($chemin, $donnees) {
    file_put_contents(
        $chemin,
        json_encode($donnees, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE)
    );
}

/**
 * Normaliser une chaîne pour la comparaison de réponses
 * Rend la comparaison insensible à la casse ET aux accents
 *
 * Exemple : "Éric Clapton" -> "eric clapton"
 */
function normaliserReponse($texte) {
    // Passer en minuscules
    $texte = mb_strtolower($texte, 'UTF-8');

    // Remplacer les caractères accentués par leurs équivalents sans accent
    $accents     = ['à','â','ä','é','è','ê','ë','î','ï','ô','ö','ù','û','ü','ç','ñ'];
    $sans_accent = ['a','a','a','e','e','e','e','i','i','o','o','u','u','u','c','n'];
    $texte = str_replace($accents, $sans_accent, $texte);

    // Supprimer les espaces en début/fin
    $texte = trim($texte);

    return $texte;
}

/**
 * Envoyer une réponse JSON au navigateur et arrêter le script
 */
function repondreJSON($donnees) {
    echo json_encode($donnees, JSON_UNESCAPED_UNICODE);
    exit; // On arrête le script PHP
}


// ===== LECTURE DES DONNÉES EN ENTRÉE =====

// L'action est passée dans l'URL : server.php?action=XXX
$action = isset($_GET['action']) ? $_GET['action'] : '';

// Pour les requêtes POST, on lit le corps JSON
$corps = file_get_contents('php://input');
$donnees_post = json_decode($corps, true);


// ===== ROUTEUR : selon l'action, on exécute le bon code =====

switch ($action) {

    // ----- ACTION : Rejoindre la partie -----
    case 'rejoindre':
        $pseudo = isset($donnees_post['pseudo']) ? trim($donnees_post['pseudo']) : '';

        // Validation du pseudo
        if (strlen($pseudo) < 2 || strlen($pseudo) > 20) {
            repondreJSON(['succes' => false, 'message' => 'Pseudo invalide']);
        }

        // On charge la liste des joueurs existants
        $joueurs = lireFichierJSON($fichier_joueurs);

        // On vérifie si le pseudo est déjà pris
        foreach ($joueurs as $j) {
            if (normaliserReponse($j['pseudo']) === normaliserReponse($pseudo)) {
                // Pseudo déjà utilisé : on autorise quand même (multiples onglets)
                break;
            }
        }

        // On ajoute le joueur avec l'heure de connexion
        $joueurs[] = [
            'pseudo'    => $pseudo,
            'connecte'  => time() // Timestamp Unix (secondes depuis 1970)
        ];

        // On sauvegarde
        ecrireFichierJSON($fichier_joueurs, $joueurs);

        // On initialise le score du joueur à 0
        $scores = lireFichierJSON($fichier_scores);
        // Vérifier si ce joueur a déjà un score
        $existeDeja = false;
        foreach ($scores as &$s) {
            if ($s['pseudo'] === $pseudo) {
                $existeDeja = true;
                break;
            }
        }
        unset($s); // Libérer la référence

        if (!$existeDeja) {
            $scores[] = ['pseudo' => $pseudo, 'score' => 0];
            ecrireFichierJSON($fichier_scores, $scores);
        }

        // On ajoute un message système dans le chat
        $chat = lireFichierJSON($fichier_chat);
        $chat[] = [
            'pseudo' => 'SYSTÈME',
            'texte'  => '🎮 ' . $pseudo . ' a rejoint la partie !',
            'heure'  => date('H:i')
        ];
        ecrireFichierJSON($fichier_chat, $chat);

        repondreJSON(['succes' => true, 'pseudo' => $pseudo]);
        break;


    // ----- ACTION : Obtenir la liste des joueurs -----
    case 'joueurs':
        $joueurs = lireFichierJSON($fichier_joueurs);

        // On filtre les joueurs actifs (connectés dans les 10 dernières minutes)
        $maintenant = time();
        $joueurs_actifs = [];

        foreach ($joueurs as $j) {
            // 600 secondes = 10 minutes
            if (($maintenant - $j['connecte']) < 600) {
                $joueurs_actifs[] = $j;
            }
        }

        // On déduplique (même pseudo plusieurs fois)
        $pseudos_vus = [];
        $joueurs_uniques = [];
        foreach ($joueurs_actifs as $j) {
            if (!in_array($j['pseudo'], $pseudos_vus)) {
                $pseudos_vus[] = $j['pseudo'];
                $joueurs_uniques[] = $j;
            }
        }

        repondreJSON(['joueurs' => $joueurs_uniques]);
        break;


    // ----- ACTION : Obtenir une question -----
    case 'question':
        global $questions;

        $numero = isset($_GET['numero']) ? (int)$_GET['numero'] : 0;

        // Vérifier que le numéro est valide
        if ($numero >= count($questions)) {
            repondreJSON(['erreur' => 'Partie terminée', 'fin' => true]);
        }

        $q = $questions[$numero];

        // On renvoie la question SANS les réponses (pour ne pas tricher !)
        repondreJSON([
            'numero'  => $numero,
            'total'   => count($questions),
            'audio'   => $q['audio']
            // On N'ENVOIE PAS la réponse au navigateur
        ]);
        break;


    // ----- ACTION : Valider une réponse -----
    case 'repondre':
        global $questions;

        $pseudo   = isset($donnees_post['pseudo'])   ? $donnees_post['pseudo']   : '';
        $reponse  = isset($donnees_post['reponse'])  ? $donnees_post['reponse']  : '';
        $numero   = isset($donnees_post['question']) ? (int)$donnees_post['question'] : 0;
        $temps    = isset($donnees_post['temps'])    ? (int)$donnees_post['temps']    : 0;

        // Validation
        if (empty($pseudo) || empty($reponse) || $numero >= count($questions)) {
            repondreJSON(['correct' => false, 'points' => 0, 'bonne_reponse' => '?']);
        }

        $question = $questions[$numero];

        // Normalisation de la réponse du joueur
        $reponse_normalisee = normaliserReponse($reponse);

        // On vérifie si la réponse correspond à une des réponses acceptées
        $est_correct = false;
        foreach ($question['reponses'] as $bonne) {
            if ($reponse_normalisee === normaliserReponse($bonne)) {
                $est_correct = true;
                break;
            }
            // Vérification partielle : la réponse contient-elle le mot-clé ?
            if (strpos($reponse_normalisee, normaliserReponse($bonne)) !== false) {
                $est_correct = true;
                break;
            }
        }

        // Calcul des points
        // Points de base : 100
        // Bonus de rapidité : jusqu'à 50 points selon le temps restant
        $points = 0;
        if ($est_correct) {
            $points_base  = 100;
            $bonus_temps  = (int)($temps * (50 / 30)); // Proportionnel au temps restant
            $points = $points_base + $bonus_temps;
        }

        // Mise à jour du score dans le fichier JSON
        if ($est_correct) {
            $scores = lireFichierJSON($fichier_scores);

            foreach ($scores as &$s) {
                if ($s['pseudo'] === $pseudo) {
                    $s['score'] += $points;
                    break;
                }
            }
            unset($s); // Libérer la référence

            ecrireFichierJSON($fichier_scores, $scores);
        }

        // Réponse au navigateur
        repondreJSON([
            'correct'       => $est_correct,
            'points'        => $points,
            'bonne_reponse' => $question['bonne_reponse']
        ]);
        break;


    // ----- ACTION : Obtenir le classement -----
    case 'classement':
        $scores = lireFichierJSON($fichier_scores);

        // Tri décroissant par score (le plus haut en premier)
        usort($scores, function($a, $b) {
            return $b['score'] - $a['score'];
        });

        repondreJSON(['scores' => $scores]);
        break;


    // ----- ACTION : Lire les messages du chat -----
    case 'chat':
        $messages = lireFichierJSON($fichier_chat);

        // On envoie seulement les 30 derniers messages
        $derniers = array_slice($messages, -30);

        repondreJSON(['messages' => $derniers]);
        break;


    // ----- ACTION : Envoyer un message de chat -----
    case 'envoyerMessage':
        $pseudo = isset($donnees_post['pseudo']) ? trim($donnees_post['pseudo']) : '';
        $texte  = isset($donnees_post['texte'])  ? trim($donnees_post['texte'])  : '';

        // Validation
        if (empty($pseudo) || empty($texte)) {
            repondreJSON(['succes' => false]);
        }

        // Sécurité basique : on échappe le HTML pour éviter les injections
        $texte = htmlspecialchars($texte, ENT_QUOTES, 'UTF-8');

        // Limite de longueur
        if (strlen($texte) > 200) {
            $texte = substr($texte, 0, 200) . '...';
        }

        // Chargement et mise à jour du fichier chat
        $messages = lireFichierJSON($fichier_chat);
        $messages[] = [
            'pseudo' => $pseudo,
            'texte'  => $texte,
            'heure'  => date('H:i')
        ];

        // On garde max 100 messages pour éviter un fichier trop grand
        if (count($messages) > 100) {
            $messages = array_slice($messages, -100);
        }

        ecrireFichierJSON($fichier_chat, $messages);

        repondreJSON(['succes' => true]);
        break;


    // ----- ACTION : Remettre à zéro la partie (utile pour les tests) -----
    case 'reset':
        // On vide tous les fichiers JSON
        ecrireFichierJSON($fichier_joueurs, []);
        ecrireFichierJSON($fichier_scores,  []);
        ecrireFichierJSON($fichier_chat,    [
            ['pseudo' => 'SYSTÈME', 'texte' => '🎮 Nouvelle partie commencée !', 'heure' => date('H:i')]
        ]);

        repondreJSON(['succes' => true, 'message' => 'Partie réinitialisée !']);
        break;


    // ----- Action inconnue -----
    default:
        repondreJSON(['erreur' => 'Action inconnue : ' . $action]);
        break;
}
?>
