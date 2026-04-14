/* =============================================
   BLINDTEST PARTY — script.js
   Logique JavaScript côté navigateur
   =============================================
   Cours L3 Programmation Web — Université Sorbonne Paris Nord

   Ce fichier est chargé sur les DEUX pages (index.html et game.html).
   Il détecte sur quelle page il se trouve et exécute le code approprié.

   Concepts JavaScript utilisés (cours JS partie 4) :
   - Variables (let, const)
   - Fonctions et fonctions anonymes (arrow functions =>)
   - Manipulation du DOM (document.getElementById, querySelector, innerHTML)
   - Événements (addEventListener)
   - Requêtes AJAX avec fetch() et les Promises (.then / .catch)
   - Structures de contrôle (if, for, setInterval, setTimeout)
   - Stockage local (localStorage)
   - Manipulation des classes CSS (classList.add, classList.remove)

   Concepts jQuery utilisés (cours jQuery partie 5) :
   - $(document).ready()
   - Sélecteurs jQuery : $('#id'), $('.classe')
   - Événements : .on('click', ...), .on('keypress', ...)
   - Manipulation DOM : .val(), .html(), .text(), .prop()
   - $.ajax() pour les requêtes AJAX
============================================= */


/* =============================================
   VARIABLES GLOBALES DU JEU
   =============================================
   Ces variables sont accessibles depuis toutes les fonctions
   de ce fichier (portée globale — cours JS partie 4).

   On utilise "let" pour les variables qui changent,
   "const" pour les valeurs constantes.
============================================= */

let pseudo         = "";    // Pseudo du joueur courant (lu depuis localStorage)
let questionActuelle = 0;   // Index de la question en cours (de 0 à totalQuestions-1)
let scoreJoueur    = 0;     // Score du joueur courant
let timerInterval  = null;  // Référence au setInterval du timer (pour pouvoir l'arrêter)
let tempsRestant   = 30;    // Secondes restantes pour répondre
let reponseEnvoyee = false; // Booléen : a-t-on déjà envoyé une réponse pour cette question ?
let partieTerminee = false; // Booléen : est-ce que la partie est terminée ?
const totalQuestionsMax = 5;// Nombre de questions dans la partie (peut être mis à jour par le serveur)
let totalQuestions  = totalQuestionsMax;


/* =============================================
   INITIALISATION — au chargement du DOM
   =============================================
   $(document).ready() de jQuery = équivalent de
   window.addEventListener('load', () => { ... });

   On détecte sur quelle page on se trouve grâce à un
   élément HTML spécifique à la page de jeu (#affichage-pseudo).
   (Cours JS partie 4 — événements, DOM)
============================================= */
$(document).ready(function() {

    /*
     * On vérifie si l'élément #affichage-pseudo existe dans la page.
     * S'il existe → on est sur game.html.
     * S'il n'existe pas → on est sur index.html, rien à faire ici.
     *
     * .length renvoie 0 si le sélecteur ne trouve rien (comme en JS pur avec null).
     */
    let surPageJeu = $('#affichage-pseudo').length > 0;

    if (!surPageJeu) {
        // On est sur index.html — l'initialisation est gérée dans le <script> de index.html
        return;
    }

    // ===== À partir d'ici, on est sur game.html =====

    /*
     * Lecture du pseudo depuis le localStorage.
     * localStorage est un stockage clé/valeur persistant côté client.
     * Le pseudo a été stocké lors de la connexion sur index.html.
     * (Cours JS partie 4)
     */
    pseudo = localStorage.getItem('pseudo');

    // Si aucun pseudo → le joueur n'est pas passé par l'accueil → on redirige
    if (!pseudo) {
        window.location.href = 'index.html';
        return;
    }

    // On affiche le pseudo dans la barre haute (jQuery : .text() = textContent)
    $('#affichage-pseudo').text(pseudo);

    // Chargement de la première question
    chargerQuestion();

    /*
     * Polling : interrogation répétée du serveur toutes les N millisecondes.
     * setInterval(fonction, delai_ms) — appelle la fonction indéfiniment.
     * C'est une technique simple (mais pas la plus efficace) pour simuler
     * du temps réel sans WebSockets.
     */
    setInterval(chargerClassement, 3000); // Classement mis à jour toutes les 3s
    setInterval(chargerMessages, 2000);   // Chat mis à jour toutes les 2s

    // Chargement immédiat du chat (sans attendre 2s)
    chargerMessages();

    /*
     * Événements clavier sur le champ de réponse et le champ de chat.
     * On écoute 'keypress' pour détecter la touche Entrée.
     * e.key === 'Enter' est la syntaxe ES6 (ancienne syntaxe : e.keyCode === 13)
     * (Cours JS partie 4 — événements, objet Event)
     */
    $('#champ-reponse').on('keypress', function(e) {
        if (e.key === 'Enter') {
            envoyerReponse();
        }
    });

    $('#champ-message').on('keypress', function(e) {
        if (e.key === 'Enter') {
            envoyerMessage();
        }
    });

    /*
     * Événement clic sur le bouton valider (jQuery : .on('click', ...))
     * On n'utilise PAS onclick= dans le HTML (mauvaise pratique — cours JS partie 4, slide 109)
     */
    $('#btn-valider').on('click', function() {
        envoyerReponse();
    });

    /*
     * Événement clic sur le bouton chat
     */
    $('#btn-chat').on('click', function() {
        envoyerMessage();
    });

    /*
     * Événement clic sur le bouton "Rejouer" dans l'écran de fin
     */
    $('#btn-rejouer').on('click', function() {
        window.location.href = 'index.html';
    });

});


/* =============================================
   CHARGEMENT D'UNE QUESTION
   =============================================
   Requête GET vers server.php pour obtenir les données
   de la question numéro "questionActuelle".

   Le serveur retourne : { numero, total, audio }
   (Il NE retourne PAS la réponse correcte — pour éviter la triche)

   fetch() — requête HTTP asynchrone (AJAX)
   .then() — s'exécute quand le serveur répond
   (Cours JS partie 4 — fonctions, Promises)
============================================= */
function chargerQuestion() {

    // Requête GET avec l'index de la question en paramètre d'URL
    fetch('server.php?action=question&numero=' + questionActuelle)
    .then(function(response) {
        /*
         * response.json() convertit le corps de la réponse HTTP
         * (une chaîne de texte JSON) en objet JavaScript.
         * Cela retourne aussi une Promise.
         */
        return response.json();
    })
    .then(function(data) {

        // Le serveur signale la fin de partie (plus de questions disponibles)
        if (data.erreur) {
            afficherEcranFin();
            return;
        }

        // Mise à jour du nombre total de questions si le serveur le précise
        if (data.total) {
            totalQuestions = data.total;
        }

        // Mise à jour du numéro affiché : "Question 2 / 5"
        $('#numero-question').text('Question ' + (questionActuelle + 1) + ' / ' + totalQuestions);

        /*
         * Changement de la source audio.
         * On doit d'abord changer le src de la balise <source>,
         * puis appeler .load() sur l'élément <audio> pour recharger le lecteur.
         * (Cours HTML partie 2 — élément <audio>)
         */
        let lecteur = document.getElementById('lecteur-audio');
        document.getElementById('source-audio').src = data.audio;
        lecteur.load(); // Recharge le lecteur avec le nouveau fichier

        // Réinitialisation de l'état de la question
        reponseEnvoyee = false;

        // Réactivation du champ de saisie et du bouton (désactivés après la réponse précédente)
        // jQuery : .prop('disabled', valeur) — modifie la propriété HTML "disabled"
        $('#champ-reponse').val('').prop('disabled', false);
        $('#btn-valider').prop('disabled', false);

        // Masquage du feedback et des points de la manche précédente
        $('#feedback').hide();
        $('#points-manche').hide();

        // Démarrage du timer pour cette question
        demarrerTimer();

    })
    .catch(function(err) {
        console.error('Erreur lors du chargement de la question :', err);
    });
}


/* =============================================
   TIMER
   =============================================
   Le timer décompte de 30 à 0.
   À chaque seconde, on met à jour :
   - le texte (#timer-texte)
   - la largeur de la barre (#timer-fill)
   - la couleur si < 10s (classe CSS "urgent")

   setInterval() — cours JS partie 4
   Manipulation du style inline via JavaScript — cours JS partie 4
============================================= */

function demarrerTimer() {

    // Réinitialisation du temps
    tempsRestant = 30;
    mettreAJourAffichageTimer();

    // On arrête l'éventuel timer précédent (important : évite plusieurs timers en parallèle)
    if (timerInterval) {
        clearInterval(timerInterval);
    }

    /*
     * setInterval() appelle la fonction passée en argument toutes les 1000ms (1 seconde).
     * Il retourne un identifiant (timerInterval) qu'on pourra passer à clearInterval()
     * pour l'arrêter.
     */
    timerInterval = setInterval(function() {
        tempsRestant--;                 // Décrémentation
        mettreAJourAffichageTimer();    // Mise à jour de l'interface

        if (tempsRestant <= 0) {
            clearInterval(timerInterval); // On stoppe le timer arrivé à 0
            tempsEcoule();               // On gère la fin du temps
        }
    }, 1000); // 1000 millisecondes = 1 seconde
}

/*
 * FONCTION : mettreAJourAffichageTimer()
 * Synchronise l'affichage (texte + barre) avec la variable tempsRestant.
 */
function mettreAJourAffichageTimer() {

    // Mise à jour du texte numérique
    $('#timer-texte').text(tempsRestant);

    /*
     * Calcul du pourcentage de temps restant.
     * 30s → 100%, 15s → 50%, 0s → 0%.
     * On applique ce pourcentage comme largeur de la barre CSS.
     */
    let pourcentage = (tempsRestant / 30) * 100;
    $('#timer-fill').css('width', pourcentage + '%');

    // Gestion de l'urgence (< 10 secondes)
    if (tempsRestant <= 10) {
        /*
         * jQuery : .addClass() ajoute une classe CSS à l'élément.
         * La classe "urgent" change la couleur de la barre en rouge (voir style.css).
         * (Cours jQuery partie 5 — manipulation CSS)
         */
        $('#timer-fill').addClass('urgent');
        $('#timer-texte').css('color', '#e83a5a');
    } else {
        $('#timer-fill').removeClass('urgent');
        $('#timer-texte').css('color', ''); // Réinitialise la couleur inline
    }
}

/*
 * FONCTION : tempsEcoule()
 * Appelée quand le timer atteint 0 sans réponse.
 */
function tempsEcoule() {

    // Si le joueur avait déjà répondu, on ne fait rien
    if (reponseEnvoyee) return;

    reponseEnvoyee = true;

    // On désactive l'interface
    $('#champ-reponse').prop('disabled', true);
    $('#btn-valider').prop('disabled', true);

    // On informe le joueur
    afficherFeedback(false, 'Temps écoulé ! Passe à la question suivante.');

    /*
     * setTimeout() attend 2000ms (2s) puis exécute la fonction passée en argument.
     * Contrairement à setInterval(), setTimeout() ne répète pas : il s'exécute une seule fois.
     * (Cours JS partie 4)
     */
    setTimeout(questionSuivante, 2000);
}


/* =============================================
   ENVOI DE LA RÉPONSE
   =============================================
   Collecte la réponse du joueur, la valide localement,
   puis l'envoie au serveur en POST (requête AJAX / fetch).

   Le serveur PHP compare la réponse (normalisée) aux réponses
   acceptées et retourne { correct, points, bonne_reponse }.
   (Cours PHP partie 6 — formulaires POST, JSON)
============================================= */
function envoyerReponse() {

    // Sécurité : on ne traite pas si une réponse a déjà été envoyée
    if (reponseEnvoyee) return;

    // Lecture de la valeur du champ (jQuery : .val() = .value en JS pur)
    let reponse = $('#champ-reponse').val().trim();

    // Validation locale : la réponse ne doit pas être vide
    if (reponse === '') {
        alert('Tape une réponse avant de valider !');
        return;
    }

    // On marque la réponse comme envoyée pour éviter le double envoi
    reponseEnvoyee = true;

    // On arrête le timer (on a la réponse, plus besoin de décompter)
    clearInterval(timerInterval);

    // On désactive l'interface de saisie
    $('#champ-reponse').prop('disabled', true);
    $('#btn-valider').prop('disabled', true);

    /*
     * Construction de l'objet de données à envoyer au serveur.
     * On inclut le temps restant pour calculer le bonus de rapidité côté PHP.
     */
    let donnees = {
        pseudo:   pseudo,
        reponse:  reponse,
        question: questionActuelle,
        temps:    tempsRestant
    };

    /*
     * Requête POST avec fetch().
     * Le corps de la requête est la conversion JSON de notre objet.
     * JSON.stringify() convertit un objet JS en chaîne JSON :
     *   { pseudo: "Alice", reponse: "Drake" } → '{"pseudo":"Alice","reponse":"Drake"}'
     *
     * Le serveur PHP lit ce JSON avec : json_decode(file_get_contents('php://input'), true)
     * (Cours PHP partie 6 — méthode POST, $_POST vs json_decode)
     */
    fetch('server.php?action=repondre', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(donnees)
    })
    .then(function(response) {
        return response.json();
    })
    .then(function(data) {

        if (data.correct) {
            // Bonne réponse — mise à jour du score
            scoreJoueur += data.points;

            /*
             * jQuery : .text() met à jour le texte d'un élément.
             * (Cours jQuery partie 5 — manipulation HTML)
             */
            $('#mon-score').text(scoreJoueur);

            // Affichage du feedback positif
            afficherFeedback(true, 'Correct ! +' + data.points + ' points. La réponse : ' + data.bonne_reponse);

            // Affichage de la carte "points gagnés"
            $('#message-points').text('+' + data.points + ' points gagnés !');
            $('#points-manche').show(); // jQuery : .show() = style.display = 'block'

        } else {
            // Mauvaise réponse — on révèle la bonne réponse
            afficherFeedback(false, 'Raté. La bonne réponse était : ' + data.bonne_reponse);
        }

        // On passe à la question suivante dans 3 secondes
        setTimeout(questionSuivante, 3000);
    })
    .catch(function(err) {
        console.error('Erreur lors de l\'envoi de la réponse :', err);

        // En cas d'erreur réseau, on réactive l'interface pour permettre un nouvel essai
        reponseEnvoyee = false;
        $('#champ-reponse').prop('disabled', false);
        $('#btn-valider').prop('disabled', false);
    });
}


/* =============================================
   NAVIGATION ENTRE QUESTIONS
============================================= */
function questionSuivante() {

    questionActuelle++; // On passe à l'index suivant

    // Si on dépasse le nombre total de questions → fin de partie
    if (questionActuelle >= totalQuestions) {
        afficherEcranFin();
    } else {
        chargerQuestion(); // On charge la question suivante
    }
}


/* =============================================
   FEEDBACK (BONNE / MAUVAISE RÉPONSE)
   =============================================
   Affiche un message coloré sous le champ de réponse.
   La couleur est gérée par les classes CSS :
   - .bonne-reponse (vert) — définie dans style.css
   - .mauvaise-reponse (rouge)
   (Cours JS partie 4 — classList, cours CSS partie 3)
============================================= */
function afficherFeedback(correct, message) {

    let div = $('#feedback');

    // .show() = style.display = 'block' (jQuery)
    div.show();

    // .text() injecte du texte brut (pas de HTML — évite les injections XSS)
    div.text(message);

    /*
     * On applique la bonne classe CSS selon le résultat.
     * .attr('class', ...) remplace TOUTES les classes de l'élément.
     * On conserve "feedback" (la classe de base) + on ajoute la classe conditionnelle.
     */
    if (correct) {
        div.attr('class', 'feedback bonne-reponse');
    } else {
        div.attr('class', 'feedback mauvaise-reponse');
    }
}


/* =============================================
   CLASSEMENT EN TEMPS RÉEL
   =============================================
   Requête GET vers server.php?action=classement.
   Le serveur PHP lit scores.json, trie les scores
   et retourne { scores: [ {pseudo, score}, ... ] }.

   On reconstruit le tableau HTML côté JavaScript.
   (Cours JS partie 4 — manipulation du DOM)
============================================= */
function chargerClassement() {

    /*
     * $.ajax() de jQuery — alternative à fetch().
     * Ici on l'utilise pour montrer les deux approches.
     * (Cours jQuery partie 5)
     */
    $.ajax({
        url: 'server.php?action=classement',
        method: 'GET',
        dataType: 'json',
        success: function(data) {

            let div = $('#tableau-classement');

            if (!data.scores || data.scores.length === 0) {
                div.html('<p class="chargement">Aucun score pour le moment.</p>');
                return;
            }

            /*
             * Construction d'un tableau HTML (<table>) avec les scores.
             * On construit une chaîne HTML, puis on l'injecte avec .html().
             * (Cours HTML partie 2 — tableaux)
             */
            let html = '<table class="tableau-scores">';
            html += '<tr><th>Joueur</th><th>Score</th></tr>';

            /*
             * $.each() — itération jQuery sur un tableau.
             * Équivalent de : data.scores.forEach(function(joueur, index) { ... })
             * (Cours jQuery partie 5 — méthodes utilitaires)
             */
            $.each(data.scores, function(index, joueur) {

                /*
                 * On met la ligne en surbrillance si c'est le joueur courant.
                 * Comparaison de chaînes : on vérifie que le pseudo correspond.
                 */
                let classeMoi = (joueur.pseudo === pseudo) ? 'moi' : '';

                html += '<tr class="' + classeMoi + '">';
                html += '<td>' + joueur.pseudo + '</td>';
                html += '<td>' + joueur.score + ' pts</td>';
                html += '</tr>';
            });

            html += '</table>';
            div.html(html); // Injection du HTML construit dans le DOM
        },
        error: function() {
            // Erreur silencieuse — le classement se rechargera dans 3 secondes
            console.log('Impossible de charger le classement (normale si le serveur charge).');
        }
    });
}


/* =============================================
   CHAT EN TEMPS RÉEL
   =============================================
   Lecture : GET vers server.php?action=chat
   Envoi : POST vers server.php?action=envoyerMessage

   Optimisation : on ne reconstruit pas le DOM si le
   nombre de messages n'a pas changé depuis la dernière lecture.
============================================= */

// On mémorise le dernier nombre de messages pour éviter de reconstruire le DOM inutilement
let dernierNombreMessages = 0;

function chargerMessages() {

    fetch('server.php?action=chat')
    .then(function(response) {
        return response.json();
    })
    .then(function(data) {

        let zone = $('#zone-messages');

        if (!data.messages || data.messages.length === 0) {
            zone.html('<p class="chargement">Aucun message pour le moment.</p>');
            return;
        }

        // Si le nombre de messages n'a pas changé, on ne retouche pas le DOM
        if (data.messages.length === dernierNombreMessages) return;
        dernierNombreMessages = data.messages.length;

        // Construction des bulles de messages
        let html = '';

        data.messages.forEach(function(msg) {

            /*
             * Les messages du système (jointures, notifications) ont un style différent.
             * On utilise une classe CSS conditionnelle.
             * (Cours CSS — sélecteurs de classe)
             */
            let classeMessage = (msg.pseudo === 'SYSTÈME') ? 'message-chat systeme' : 'message-chat';

            html += '<div class="' + classeMessage + '">';

            if (msg.pseudo !== 'SYSTÈME') {
                // On affiche l'auteur uniquement pour les vrais messages
                html += '<span class="auteur">' + msg.pseudo + ' : </span>';
            }

            html += '<span class="texte">' + msg.texte + '</span>';
            html += '</div>';
        });

        zone.html(html);

        /*
         * Défilement automatique vers le bas pour voir les derniers messages.
         * scrollTop = scrollHeight force le scroll au bas de la zone.
         * [0] permet d'accéder à l'élément DOM natif depuis l'objet jQuery.
         */
        let zoneNative = zone[0];
        zoneNative.scrollTop = zoneNative.scrollHeight;
    })
    .catch(function(err) {
        console.log('Erreur lors du chargement du chat :', err);
    });
}

function envoyerMessage() {

    // jQuery : .val() récupère la valeur du champ texte
    let champ = $('#champ-message');
    let texte = champ.val().trim();

    // On ne fait rien si le champ est vide
    if (texte === '') return;

    // On prépare les données
    let donnees = {
        pseudo: pseudo,
        texte:  texte
    };

    // On vide le champ immédiatement (meilleure expérience utilisateur)
    champ.val('');

    // Envoi en POST
    fetch('server.php?action=envoyerMessage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(donnees)
    })
    .then(function(response) {
        return response.json();
    })
    .then(function(data) {
        // On recharge le chat immédiatement pour voir le message apparaître
        chargerMessages();
    })
    .catch(function(err) {
        console.error('Erreur lors de l\'envoi du message :', err);
    });
}


/* =============================================
   ÉCRAN DE FIN DE PARTIE
   =============================================
   Affiche un overlay plein écran avec le classement final
   et un message personnalisé selon le score du joueur.
   (Cours JS — manipulation du DOM, conditions, fetch)
============================================= */
function afficherEcranFin() {

    partieTerminee = true;

    // On arrête le timer s'il tourne encore
    if (timerInterval) {
        clearInterval(timerInterval);
    }

    // On récupère le classement final depuis le serveur
    fetch('server.php?action=classement')
    .then(function(response) {
        return response.json();
    })
    .then(function(data) {

        // Construction du tableau de classement final
        let htmlClassement = '<h3>Résultats finaux</h3>';

        if (data.scores && data.scores.length > 0) {
            htmlClassement += '<table class="tableau-scores">';
            htmlClassement += '<tr><th>Rang</th><th>Joueur</th><th>Score</th></tr>';

            data.scores.forEach(function(joueur, index) {
                /*
                 * Ternaire (x ? a : b) : si index === 0, on affiche une couronne,
                 * sinon on affiche le numéro de rang.
                 * (Cours JS partie 4)
                 */
                let rang = (index === 0) ? '👑' : (index + 1) + '.';
                htmlClassement += '<tr>';
                htmlClassement += '<td>' + rang + '</td>';
                htmlClassement += '<td>' + joueur.pseudo + '</td>';
                htmlClassement += '<td>' + joueur.score + ' pts</td>';
                htmlClassement += '</tr>';
            });

            htmlClassement += '</table>';
        }

        $('#classement-final').html(htmlClassement);

        // Message personnalisé selon le score du joueur
        let msg = 'Tu as terminé avec ' + scoreJoueur + ' point' + (scoreJoueur > 1 ? 's' : '') + '.';

        /*
         * Conditions imbriquées pour personnaliser le message.
         * (Cours JS partie 4 — structures de contrôle)
         */
        if (scoreJoueur === 0) {
            msg += ' Mieux vaut la prochaine fois !';
        } else if (scoreJoueur >= 400) {
            msg += ' Excellent score !';
        } else {
            msg += ' Pas mal !';
        }

        $('#message-fin').text(msg);

        /*
         * Affichage de l'écran de fin.
         * jQuery : .css('display', 'flex') applique un style inline.
         * (L'écran de fin utilise display:flex pour centrer son contenu — voir style.css)
         */
        $('#ecran-fin').css('display', 'flex');
    })
    .catch(function(err) {
        console.error('Erreur lors du chargement du classement final :', err);
        // On affiche quand même l'écran de fin même sans classement
        $('#ecran-fin').css('display', 'flex');
    });
}
