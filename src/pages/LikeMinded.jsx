import {websiteText} from '@/utils/website-translations.mjs';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft, CheckCircle2, ChevronRight, Copy, Globe2, HeartHandshake,
  MessageCircle, Radio, RotateCcw, ShieldCheck, Sparkles,
  Trophy, UserRound, Users
} from 'lucide-react';
import { useLanguage } from './Layout';
import { useAuth } from '@/contexts/AuthContext';
import { createPageUrl } from '@/utils';
import InviteButton from '@/components/invites/InviteButton';
import ReportProblem from '@/components/games/ReportProblem';
import {getMyInvite,logInviteEvent,saveAttribution} from '@/lib/inviteService';
import { isGuestBrowseEnabled } from '@/lib/guestAccessPolicy';


import GameLeaderboard from '@/components/activities/GameLeaderboard';
import { trackFeatureActionEvent } from '@/lib/interactionAnalytics';

const LANGS = ['en','es','fr','it','de'];

const UI = {
  en: {
    eyebrow:'A One2OneLove connection game', title:'Like Minded?', tagline:'Same questions. Deeper connections.',
    intro:'Find out where you naturally align, where you see life differently, and what is worth talking about.',
    solo:'Solo Self-Check', soloBody:'Answer privately and learn more about your own preferences, values and instincts.',
    invite:'Play With Someone', inviteBody:'Invite someone you already know. Both answers stay private until both people lock in.',
    lobby:'Player Lobby', lobbyBody:'See who is available right now and invite someone to a Like Minded game.',
    how:'How it works', choose:'Choose', lock:'Lock', reveal:'Reveal', connect:'Connect',
    how1:'Both players get the same underlying question.', how2:'Each person answers privately and locks the answer.',
    how3:'Nothing is revealed until both answers are locked.', how4:"Pick the same answer as your partner = a match on your running score. Your timed session lasts 2 hours.",
    mature:'Private by design', matureBody:'No answer peeking. No changing an answer after lock. No exact location sharing.',
    multilingual:'Play across languages', multilingualBody:'Each player can use English, Spanish, French, Italian or German while sharing the same question ID.',
    categories:'Choose a starting category', depth:'Choose your question depth', easy:'Easy', real:'Real', deep:'Deep',
    begin:'Begin', question:'Question', set:'Set', locked:'Answer locked', lockAnswer:'Done — Lock My Answer',
    chooseAnswer:'Choose an answer first', nextCategory:'Choose the next category', nextQuestion:'Give Me a Question',
    ease:'Ease Up', turnUp:'Turn It Up', checkpoint:'Set complete', checkpointBody:'You completed 21 questions.',
    keepPlaying:'Keep Playing', finish:'Finish Self-Check', yourAnswer:'Your answer', waiting:'Waiting for the other player…',
    room:'Game Room', roomCode:'Room code', copyInvite:'Copy Invite Link', copied:'Copied', player2:'Waiting for Player 2',
    createRoom:'Create Invitation', joinRoom:'Join a Room', join:'Join', codePlaceholder:'Enter room code',
    signin:'Multiplayer is switched off', signinBody:'One2OneLove is a free platform with no accounts right now, so Like Minded multiplayer is off. The Solo Self-Check is free for everyone — no account needed.',
    available:'Available now', lobbyEmpty:'No other players are available right now.', leaveLobby:'Leave Player Lobby',
    location:'General location', city:'City', state:'State / Region (optional)', country:'Country', enterLobby:'Enter Player Lobby',
    locationNote:'Only your first name and general location are shown. Never your street address or precise location.',
    inviteToPlay:'Invite to Play', block:'Block', report:'Report', score:'Like-Minded Score', matches:'matches',
    talk:'Talk About It', talkPrompt:'What made each of you choose that answer?', difference:'Different answers', match:'You matched', back:'Back to Relationship Games',
    category:'Category', questionDepth:'Depth', reset:'Start Over', unavailable:'Multiplayer service is not available in this preview yet.', buyTokens:'Start a Free Session',startPremium:'Play FREE',
    categoriesList:['Relationship Goals','Communication','Values','Family','Lifestyle','Money & Ambition','Boundaries','Future Priorities','Fun Scenarios','Humor','Activities','Food & Travel','Entertainment','Daily Preferences','Wild Card']
  },
  es: {
    eyebrow:'Un juego de conexión de One2OneLove', title:'¿Piensan Igual?', tagline:'Las mismas preguntas. Conexiones más profundas.',
    intro:'Descubre dónde coinciden naturalmente, dónde ven la vida de forma diferente y qué vale la pena conversar.',
    solo:'Autoevaluación', soloBody:'Responde en privado y conoce mejor tus preferencias, valores e instintos.',
    invite:'Jugar con Alguien', inviteBody:'Invita a alguien que ya conoces. Las respuestas siguen privadas hasta que ambos las bloqueen.',
    lobby:'Sala de Jugadores', lobbyBody:'Mira quién está disponible e invita a alguien a una partida.',
    how:'Cómo funciona', choose:'Elegir', lock:'Bloquear', reveal:'Revelar', connect:'Conectar',
    how1:'Ambos reciben la misma pregunta base.', how2:'Cada persona responde en privado y bloquea su respuesta.',
    how3:'Nada se revela hasta que ambos hayan bloqueado.', how4:"Elegir la misma respuesta que tu pareja = una coincidencia en tu puntuación acumulada. La sesión dura 2 horas.",
    mature:'Privado por diseño', matureBody:'Sin ver respuestas ajenas. Sin cambiar después de bloquear. Sin ubicación exacta.',
    multilingual:'Juega entre idiomas', multilingualBody:'Cada jugador puede usar inglés, español, francés, italiano o alemán con la misma pregunta.',
    categories:'Elige una categoría inicial', depth:'Elige la profundidad', easy:'Fácil', real:'Real', deep:'Profundo',
    begin:'Comenzar', question:'Pregunta', set:'Serie', locked:'Respuesta bloqueada', lockAnswer:'Listo — Bloquear Mi Respuesta',
    chooseAnswer:'Elige una respuesta primero', nextCategory:'Elige la siguiente categoría', nextQuestion:'Dame una Pregunta',
    ease:'Más Suave', turnUp:'Más Profundo', checkpoint:'Serie completada', checkpointBody:'Completaste 21 preguntas.',
    keepPlaying:'Seguir Jugando', finish:'Finalizar', yourAnswer:'Tu respuesta', waiting:'Esperando al otro jugador…',
    room:'Sala de Juego', roomCode:'Código', copyInvite:'Copiar Enlace', copied:'Copiado', player2:'Esperando al Jugador 2',
    createRoom:'Crear Invitación', joinRoom:'Unirse a una Sala', join:'Unirse', codePlaceholder:'Ingresa el código',
    signin:'El multijugador está desactivado', signinBody:'One2OneLove es una plataforma gratuita y sin cuentas por ahora, así que el multijugador de Like Minded está desactivado. La Autoevaluación en solitario es gratis para todos, sin cuenta.',
    available:'Disponibles ahora', lobbyEmpty:'No hay otros jugadores disponibles ahora.', leaveLobby:'Salir de la Sala',
    location:'Ubicación general', city:'Ciudad', state:'Estado / Región (opcional)', country:'País', enterLobby:'Entrar a la Sala',
    locationNote:'Solo se muestra tu nombre y ubicación general. Nunca tu dirección ni ubicación exacta.',
    inviteToPlay:'Invitar a Jugar', block:'Bloquear', report:'Reportar', score:'Puntuación Like-Minded', matches:'coincidencias',
    talk:'Hablar de Esto', talkPrompt:'¿Qué hizo que cada uno eligiera esa respuesta?', difference:'Respuestas diferentes', match:'Coincidieron', back:'Volver a Juegos',
    category:'Categoría', questionDepth:'Profundidad', reset:'Empezar de Nuevo', unavailable:'El servicio multijugador aún no está disponible en esta vista previa.', buyTokens:'Iniciar sesión gratis',startPremium:'Jugar GRATIS',
    categoriesList:['Metas de Relación','Comunicación','Valores','Familia','Estilo de Vida','Dinero y Ambición','Límites','Prioridades Futuras','Escenarios Divertidos','Humor','Actividades','Comida y Viajes','Entretenimiento','Preferencias Diarias','Comodín']
  },
  fr: {
    eyebrow:'Un jeu de connexion One2OneLove', title:'Même Longueur d’Onde ?', tagline:'Les mêmes questions. Des liens plus profonds.',
    intro:'Découvrez où vous vous accordez naturellement, où vos points de vue diffèrent et ce qui mérite une conversation.',
    solo:'Auto-évaluation', soloBody:'Répondez en privé pour mieux comprendre vos préférences, valeurs et instincts.',
    invite:'Jouer avec Quelqu’un', inviteBody:'Invitez une personne que vous connaissez. Les réponses restent privées jusqu’au verrouillage des deux joueurs.',
    lobby:'Salon des Joueurs', lobbyBody:'Voyez qui est disponible et invitez quelqu’un à jouer.',
    how:'Comment ça marche', choose:'Choisir', lock:'Verrouiller', reveal:'Révéler', connect:'Échanger',
    how1:'Les deux joueurs reçoivent la même question de base.', how2:'Chacun répond en privé puis verrouille sa réponse.',
    how3:'Rien n’est révélé avant les deux verrouillages.', how4:"Choisir la même réponse que votre partenaire = une correspondance dans votre score cumulé. La session dure 2 heures.",
    mature:'Privé par conception', matureBody:'Pas d’aperçu des réponses. Aucun changement après verrouillage. Aucune localisation précise.',
    multilingual:'Jouez entre langues', multilingualBody:'Chaque joueur peut utiliser anglais, espagnol, français, italien ou allemand avec le même identifiant de question.',
    categories:'Choisissez une catégorie de départ', depth:'Choisissez la profondeur', easy:'Léger', real:'Vrai', deep:'Profond',
    begin:'Commencer', question:'Question', set:'Série', locked:'Réponse verrouillée', lockAnswer:'Terminé — Verrouiller Ma Réponse',
    chooseAnswer:'Choisissez d’abord une réponse', nextCategory:'Choisissez la prochaine catégorie', nextQuestion:'Donnez-moi une Question',
    ease:'Alléger', turnUp:'Approfondir', checkpoint:'Série terminée', checkpointBody:'Vous avez répondu à 21 questions.',
    keepPlaying:'Continuer', finish:'Terminer', yourAnswer:'Votre réponse', waiting:'En attente de l’autre joueur…',
    room:'Salle de Jeu', roomCode:'Code', copyInvite:'Copier le Lien', copied:'Copié', player2:'En attente du Joueur 2',
    createRoom:'Créer une Invitation', joinRoom:'Rejoindre une Salle', join:'Rejoindre', codePlaceholder:'Entrez le code',
    signin:'Le multijoueur est désactivé', signinBody:'One2OneLove est une plateforme gratuite et sans comptes pour le moment, le multijoueur de Like Minded est donc désactivé. L’auto-évaluation en solo est gratuite pour tout le monde, sans compte.',
    available:'Disponibles maintenant', lobbyEmpty:'Aucun autre joueur n’est disponible.', leaveLobby:'Quitter le Salon',
    location:'Localisation générale', city:'Ville', state:'État / Région (facultatif)', country:'Pays', enterLobby:'Entrer dans le Salon',
    locationNote:'Seuls votre prénom et votre localisation générale sont visibles. Jamais votre adresse précise.',
    inviteToPlay:'Inviter à Jouer', block:'Bloquer', report:'Signaler', score:'Score Like-Minded', matches:'accords',
    talk:'En Parler', talkPrompt:'Pourquoi chacun de vous a-t-il choisi cette réponse ?', difference:'Réponses différentes', match:'Vous êtes d’accord', back:'Retour aux Jeux',
    category:'Catégorie', questionDepth:'Profondeur', reset:'Recommencer', unavailable:'Le service multijoueur n’est pas encore disponible dans cet aperçu.', buyTokens:'Démarrer gratuitement',startPremium:'Jouer GRATUITEMENT',
    categoriesList:['Objectifs Relationnels','Communication','Valeurs','Famille','Style de Vie','Argent & Ambition','Limites','Priorités Futures','Scénarios Amusants','Humour','Activités','Cuisine & Voyage','Divertissement','Préférences Quotidiennes','Joker']
  },
  it: {
    eyebrow:'Un gioco di connessione One2OneLove', title:'Sulla Stessa Lunghezza d’Onda?', tagline:'Le stesse domande. Connessioni più profonde.',
    intro:'Scopri dove siete naturalmente allineati, dove vedete la vita diversamente e cosa vale la pena discutere.',
    solo:'Auto-valutazione', soloBody:'Rispondi in privato e scopri di più sulle tue preferenze, valori e istinti.',
    invite:'Gioca con Qualcuno', inviteBody:'Invita qualcuno che conosci. Le risposte restano private finché entrambi non le bloccano.',
    lobby:'Sala Giocatori', lobbyBody:'Vedi chi è disponibile e invita qualcuno a giocare.',
    how:'Come funziona', choose:'Scegli', lock:'Blocca', reveal:'Rivela', connect:'Confronta',
    how1:'Entrambi ricevono la stessa domanda di base.', how2:'Ognuno risponde in privato e blocca la risposta.',
    how3:'Nulla viene rivelato finché entrambi non hanno bloccato.', how4:"Scegliere la stessa risposta del partner = una corrispondenza nel punteggio progressivo. La sessione dura 2 ore.",
    mature:'Privato per design', matureBody:'Nessuna anteprima. Nessuna modifica dopo il blocco. Nessuna posizione precisa.',
    multilingual:'Gioca tra lingue', multilingualBody:'Ogni giocatore può usare inglese, spagnolo, francese, italiano o tedesco con lo stesso ID domanda.',
    categories:'Scegli una categoria iniziale', depth:'Scegli la profondità', easy:'Facile', real:'Reale', deep:'Profondo',
    begin:'Inizia', question:'Domanda', set:'Serie', locked:'Risposta bloccata', lockAnswer:'Fatto — Blocca la Mia Risposta',
    chooseAnswer:'Scegli prima una risposta', nextCategory:'Scegli la prossima categoria', nextQuestion:'Dammi una Domanda',
    ease:'Più Leggero', turnUp:'Più Profondo', checkpoint:'Serie completata', checkpointBody:'Hai completato 21 domande.',
    keepPlaying:'Continua', finish:'Termina', yourAnswer:'La tua risposta', waiting:'In attesa dell’altro giocatore…',
    room:'Stanza di Gioco', roomCode:'Codice', copyInvite:'Copia Link', copied:'Copiato', player2:'In attesa del Giocatore 2',
    createRoom:'Crea Invito', joinRoom:'Entra in una Stanza', join:'Entra', codePlaceholder:'Inserisci il codice',
    signin:'Il multigiocatore è disattivato', signinBody:'One2OneLove è una piattaforma gratuita e senza account per ora, quindi il multigiocatore di Like Minded è disattivato. L’auto-valutazione in solitaria è gratuita per tutti, senza account.',
    available:'Disponibili ora', lobbyEmpty:'Nessun altro giocatore è disponibile.', leaveLobby:'Esci dalla Lobby',
    location:'Posizione generale', city:'Città', state:'Stato / Regione (opzionale)', country:'Paese', enterLobby:'Entra nella Lobby',
    locationNote:'Vengono mostrati solo nome e posizione generale. Mai indirizzo o posizione precisa.',
    inviteToPlay:'Invita a Giocare', block:'Blocca', report:'Segnala', score:'Punteggio Like-Minded', matches:'corrispondenze',
    talk:'Parlatene', talkPrompt:'Cosa ha portato ciascuno di voi a scegliere quella risposta?', difference:'Risposte diverse', match:'Corrispondenza', back:'Torna ai Giochi',
    category:'Categoria', questionDepth:'Profondità', reset:'Ricomincia', unavailable:'Il servizio multigiocatore non è ancora disponibile in questa anteprima.', buyTokens:'Inizia sessione gratis',startPremium:'Gioca GRATIS',
    categoriesList:['Obiettivi di Coppia','Comunicazione','Valori','Famiglia','Stile di Vita','Denaro & Ambizione','Confini','Priorità Future','Scenari Divertenti','Umorismo','Attività','Cibo & Viaggi','Intrattenimento','Preferenze Quotidiane','Jolly']
  },
  de: {
    eyebrow:'Ein One2OneLove Verbindungsspiel', title:'Gleich Gesinnt?', tagline:'Die gleichen Fragen. Tiefere Verbindungen.',
    intro:'Findet heraus, wo ihr natürlich übereinstimmt, wo ihr anders denkt und worüber sich ein Gespräch lohnt.',
    solo:'Selbst-Check', soloBody:'Antworte privat und lerne deine Vorlieben, Werte und Instinkte besser kennen.',
    invite:'Mit Jemandem Spielen', inviteBody:'Lade jemanden ein, den du kennst. Beide Antworten bleiben privat, bis beide gesperrt sind.',
    lobby:'Spieler-Lobby', lobbyBody:'Sieh, wer verfügbar ist, und lade jemanden zum Spiel ein.',
    how:'So funktioniert es', choose:'Wählen', lock:'Sperren', reveal:'Aufdecken', connect:'Austauschen',
    how1:'Beide erhalten dieselbe zugrunde liegende Frage.', how2:'Jeder antwortet privat und sperrt die Antwort.',
    how3:'Nichts wird gezeigt, bevor beide gesperrt haben.', how4:"Die gleiche Antwort wie dein Partner wählen = ein Treffer in deinem laufenden Punktestand. Die Sitzung dauert 2 Stunden.",
    mature:'Privat entwickelt', matureBody:'Kein Spicken. Keine Änderung nach dem Sperren. Keine genaue Standortfreigabe.',
    multilingual:'Sprachübergreifend spielen', multilingualBody:'Jeder kann Englisch, Spanisch, Französisch, Italienisch oder Deutsch nutzen – mit derselben Frage-ID.',
    categories:'Startkategorie wählen', depth:'Fragetiefe wählen', easy:'Leicht', real:'Echt', deep:'Tief',
    begin:'Starten', question:'Frage', set:'Runde', locked:'Antwort gesperrt', lockAnswer:'Fertig — Meine Antwort Sperren',
    chooseAnswer:'Wähle zuerst eine Antwort', nextCategory:'Nächste Kategorie wählen', nextQuestion:'Gib Mir Eine Frage',
    ease:'Leichter', turnUp:'Tiefer', checkpoint:'Runde abgeschlossen', checkpointBody:'Du hast 21 Fragen beantwortet.',
    keepPlaying:'Weiterspielen', finish:'Selbst-Check Beenden', yourAnswer:'Deine Antwort', waiting:'Warte auf die andere Person…',
    room:'Spielraum', roomCode:'Raumcode', copyInvite:'Einladungslink Kopieren', copied:'Kopiert', player2:'Warte auf Spieler 2',
    createRoom:'Einladung Erstellen', joinRoom:'Raum Beitreten', join:'Beitreten', codePlaceholder:'Raumcode eingeben',
    signin:'Mehrspieler ist deaktiviert', signinBody:'One2OneLove ist derzeit eine kostenlose Plattform ohne Konten, daher ist der Like-Minded-Mehrspieler deaktiviert. Der Solo-Selbst-Check ist für alle kostenlos — ganz ohne Konto.',
    available:'Jetzt verfügbar', lobbyEmpty:'Zurzeit sind keine anderen Spieler verfügbar.', leaveLobby:'Lobby Verlassen',
    location:'Allgemeiner Standort', city:'Stadt', state:'Bundesland / Region (optional)', country:'Land', enterLobby:'Lobby Betreten',
    locationNote:'Nur Vorname und allgemeiner Standort werden gezeigt. Niemals Straße oder genauer Standort.',
    inviteToPlay:'Zum Spielen Einladen', block:'Blockieren', report:'Melden', score:'Like-Minded Score', matches:'Treffer',
    talk:'Darüber Reden', talkPrompt:'Was hat euch jeweils zu dieser Antwort gebracht?', difference:'Unterschiedliche Antworten', match:'Ihr stimmt überein', back:'Zurück zu Spielen',
    category:'Kategorie', questionDepth:'Tiefe', reset:'Neu Starten', unavailable:'Der Mehrspieler-Dienst ist in dieser Vorschau noch nicht verfügbar.', buyTokens:'Gratis-Sitzung starten',startPremium:'GRATIS spielen',
    categoriesList:['Beziehungsziele','Kommunikation','Werte','Familie','Lebensstil','Geld & Ehrgeiz','Grenzen','Zukunftsprioritäten','Spaßszenarien','Humor','Aktivitäten','Essen & Reisen','Unterhaltung','Alltagsvorlieben','Wildcard']
  }
};

const CANONICAL_CATEGORIES = [
  'Relationship Goals','Communication','Values','Family','Lifestyle','Money & Ambition','Boundaries',
  'Future Priorities','Fun Scenarios','Humor','Activities','Food & Travel','Entertainment','Daily Preferences','Wild Card'
];

const QUESTIONS = {
  'Relationship Goals': {
    easy:{en:'What sounds like the best kind of relationship weekend?',es:'¿Qué suena como el mejor fin de semana en pareja?',fr:'Quel serait le meilleur week-end en couple ?',it:'Quale sarebbe il miglior weekend di coppia?',de:'Wie sieht das beste Beziehungswochenende aus?'},
    real:{en:'How important is it that partners share the same long-term relationship goals?',es:'¿Qué tan importante es compartir las mismas metas de relación a largo plazo?',fr:'Est-il important de partager les mêmes objectifs relationnels à long terme ?',it:'Quanto è importante condividere gli stessi obiettivi di coppia a lungo termine?',de:'Wie wichtig sind gemeinsame langfristige Beziehungsziele?'},
    deep:{en:'If love is strong but your future plans conflict, what should carry more weight?',es:'Si el amor es fuerte pero los planes de futuro chocan, ¿qué debería pesar más?',fr:'Si l’amour est fort mais que vos projets d’avenir s’opposent, qu’est-ce qui compte le plus ?',it:'Se l’amore è forte ma i progetti futuri sono in conflitto, cosa dovrebbe pesare di più?',de:'Wenn die Liebe stark ist, aber Zukunftspläne kollidieren, was sollte mehr zählen?'}
  },
  'Communication': {
    easy:{en:'When something bothers you, when do you prefer to talk about it?',es:'Cuando algo te molesta, ¿cuándo prefieres hablarlo?',fr:'Quand quelque chose vous dérange, quand préférez-vous en parler ?',it:'Quando qualcosa ti disturba, quando preferisci parlarne?',de:'Wenn dich etwas stört, wann sprichst du am liebsten darüber?'},
    real:{en:'What matters more during a disagreement?',es:'¿Qué importa más durante un desacuerdo?',fr:'Qu’est-ce qui compte le plus pendant un désaccord ?',it:'Cosa conta di più durante un disaccordo?',de:'Was zählt bei einer Meinungsverschiedenheit mehr?'},
    deep:{en:'If your partner feels unheard but you believe you explained yourself clearly, what comes next?',es:'Si tu pareja se siente ignorada pero crees que te explicaste bien, ¿qué sigue?',fr:'Si votre partenaire ne se sent pas entendu mais que vous pensez avoir été clair, que faites-vous ?',it:'Se il partner non si sente ascoltato ma pensi di esserti spiegato bene, cosa fai?',de:'Wenn dein Partner sich nicht gehört fühlt, du dich aber klar erklärt hast – was dann?'}
  },
  'Values': {
    easy:{en:'Which quality do you admire most in a partner?',es:'¿Qué cualidad admiras más en una pareja?',fr:'Quelle qualité admirez-vous le plus chez un partenaire ?',it:'Quale qualità ammiri di più in un partner?',de:'Welche Eigenschaft bewunderst du bei einem Partner am meisten?'},
    real:{en:'How much should shared values matter compared with shared interests?',es:'¿Cuánto deberían importar los valores compartidos frente a los intereses compartidos?',fr:'Quelle importance donner aux valeurs communes par rapport aux intérêts communs ?',it:'Quanto contano i valori condivisi rispetto agli interessi comuni?',de:'Wie wichtig sind gemeinsame Werte im Vergleich zu gemeinsamen Interessen?'},
    deep:{en:'Could you build a lasting relationship with someone whose core values differ from yours?',es:'¿Podrías construir una relación duradera con alguien cuyos valores centrales difieren?',fr:'Pourriez-vous construire une relation durable avec quelqu’un dont les valeurs fondamentales diffèrent ?',it:'Potresti costruire una relazione duratura con valori fondamentali diversi?',de:'Könntest du eine dauerhafte Beziehung mit deutlich anderen Grundwerten führen?'}
  },
  'Family': {
    easy:{en:'How do you feel about frequent family gatherings?',es:'¿Qué opinas de las reuniones familiares frecuentes?',fr:'Que pensez-vous des réunions de famille fréquentes ?',it:'Cosa pensi delle riunioni familiari frequenti?',de:'Wie findest du häufige Familientreffen?'},
    real:{en:'How much influence should extended family have on a couple’s decisions?',es:'¿Cuánta influencia debería tener la familia extendida en las decisiones de pareja?',fr:'Quelle influence la famille élargie devrait-elle avoir sur les décisions du couple ?',it:'Quanta influenza dovrebbe avere la famiglia allargata sulle decisioni di coppia?',de:'Wie viel Einfluss sollte die Großfamilie auf Paarentscheidungen haben?'},
    deep:{en:'If your family strongly disapproved of your partner, what would matter most?',es:'Si tu familia desaprobara fuertemente a tu pareja, ¿qué importaría más?',fr:'Si votre famille désapprouvait fortement votre partenaire, qu’est-ce qui compterait le plus ?',it:'Se la tua famiglia disapprovasse fortemente il partner, cosa conterebbe di più?',de:'Wenn deine Familie deinen Partner stark ablehnt, was wäre am wichtigsten?'}
  },
  'Lifestyle': {
    easy:{en:'Which pace of life feels best to you?',es:'¿Qué ritmo de vida te sienta mejor?',fr:'Quel rythme de vie vous convient le mieux ?',it:'Quale ritmo di vita ti fa stare meglio?',de:'Welches Lebenstempo passt am besten zu dir?'},
    real:{en:'How important is it for partners to have similar daily routines?',es:'¿Qué tan importante es tener rutinas diarias similares?',fr:'Est-il important que les partenaires aient des routines quotidiennes similaires ?',it:'Quanto è importante avere routine quotidiane simili?',de:'Wie wichtig sind ähnliche Tagesabläufe?'},
    deep:{en:'Could you be happy long-term with someone whose ideal lifestyle is very different from yours?',es:'¿Podrías ser feliz a largo plazo con alguien cuyo estilo de vida ideal es muy diferente?',fr:'Pourriez-vous être heureux à long terme avec quelqu’un au mode de vie idéal très différent ?',it:'Potresti essere felice a lungo con uno stile di vita ideale molto diverso?',de:'Könntest du langfristig mit einem sehr anderen idealen Lebensstil glücklich sein?'}
  },
  'Money & Ambition': {
    easy:{en:'What sounds better after receiving an unexpected $1,000?',es:'¿Qué suena mejor después de recibir $1,000 inesperados?',fr:'Que feriez-vous avec 1 000 $ inattendus ?',it:'Cosa faresti con 1.000 dollari inattesi?',de:'Was klingt nach unerwarteten 1.000 $ besser?'},
    real:{en:'How should couples handle money when one person earns much more?',es:'¿Cómo debería manejarse el dinero cuando uno gana mucho más?',fr:'Comment gérer l’argent quand l’un gagne beaucoup plus ?',it:'Come gestire il denaro quando uno guadagna molto di più?',de:'Wie sollte Geld gehandhabt werden, wenn einer deutlich mehr verdient?'},
    deep:{en:'Would you support a partner taking a major financial risk for a dream?',es:'¿Apoyarías a tu pareja al asumir un gran riesgo financiero por un sueño?',fr:'Soutiendriez-vous un partenaire prenant un grand risque financier pour un rêve ?',it:'Sosterresti un partner che prende un grande rischio finanziario per un sogno?',de:'Würdest du einen großen finanziellen Risikoschritt für den Traum deines Partners unterstützen?'}
  },
  'Boundaries': {
    easy:{en:'How much alone time feels healthy in a relationship?',es:'¿Cuánto tiempo a solas parece saludable en una relación?',fr:'Combien de temps seul semble sain dans une relation ?',it:'Quanto tempo da soli è sano in una relazione?',de:'Wie viel Alleinzeit ist in einer Beziehung gesund?'},
    real:{en:'Should partners ever read each other’s private messages?',es:'¿Deberían las parejas leer alguna vez los mensajes privados del otro?',fr:'Les partenaires devraient-ils lire les messages privés de l’autre ?',it:'I partner dovrebbero mai leggere i messaggi privati dell’altro?',de:'Sollten Partner jemals private Nachrichten des anderen lesen?'},
    deep:{en:'What should happen when a boundary feels unreasonable to one partner but essential to the other?',es:'¿Qué debería pasar cuando un límite parece irrazonable para uno pero esencial para el otro?',fr:'Que faire lorsqu’une limite semble déraisonnable à l’un mais essentielle à l’autre ?',it:'Cosa fare quando un confine sembra irragionevole a uno ma essenziale all’altro?',de:'Was sollte passieren, wenn eine Grenze für einen unvernünftig, für den anderen aber wesentlich ist?'}
  },
  'Future Priorities': {
    easy:{en:'Which future goal sounds most exciting?',es:'¿Qué meta futura suena más emocionante?',fr:'Quel objectif futur vous enthousiasme le plus ?',it:'Quale obiettivo futuro ti entusiasma di più?',de:'Welches Zukunftsziel klingt am spannendsten?'},
    real:{en:'How far ahead should couples actively plan together?',es:'¿Con cuánta anticipación deberían planificar juntos?',fr:'Jusqu’où un couple devrait-il planifier ensemble ?',it:'Quanto avanti dovrebbe pianificare insieme una coppia?',de:'Wie weit im Voraus sollten Paare gemeinsam planen?'},
    deep:{en:'If only one major life dream could happen, how should a couple decide whose dream leads?',es:'Si solo pudiera cumplirse un gran sueño, ¿cómo decidir cuál priorizar?',fr:'Si un seul grand rêve pouvait se réaliser, comment décider lequel prioriser ?',it:'Se potesse realizzarsi un solo grande sogno, come decidere quale?',de:'Wenn nur ein großer Lebenstraum möglich wäre, wie sollte ein Paar entscheiden?'}
  },
  'Fun Scenarios': {
    easy:{en:'You get a free weekend trip. What do you choose?',es:'Ganas un viaje gratis de fin de semana. ¿Qué eliges?',fr:'Vous gagnez un week-end gratuit. Que choisissez-vous ?',it:'Vinci un weekend gratis. Cosa scegli?',de:'Ihr gewinnt ein kostenloses Wochenende. Was wählst du?'},
    real:{en:'A surprise plan goes completely wrong. What is your instinct?',es:'Un plan sorpresa sale totalmente mal. ¿Cuál es tu instinto?',fr:'Un plan surprise tourne mal. Quel est votre réflexe ?',it:'Un piano a sorpresa va completamente storto. Qual è il tuo istinto?',de:'Ein Überraschungsplan geht völlig schief. Was ist dein erster Impuls?'},
    deep:{en:'If a once-in-a-lifetime opportunity appeared tomorrow, how spontaneous could you be?',es:'Si mañana apareciera una oportunidad única, ¿qué tan espontáneo podrías ser?',fr:'Si une occasion unique se présentait demain, à quel point pourriez-vous être spontané ?',it:'Se domani arrivasse un’occasione unica, quanto saresti spontaneo?',de:'Wenn morgen eine einmalige Chance käme, wie spontan könntest du sein?'}
  },
  'Humor': {
    easy:{en:'What kind of humor makes you laugh most?',es:'¿Qué tipo de humor te hace reír más?',fr:'Quel type d’humour vous fait le plus rire ?',it:'Che tipo di umorismo ti fa ridere di più?',de:'Welche Art Humor bringt dich am meisten zum Lachen?'},
    real:{en:'How important is it that a partner shares your sense of humor?',es:'¿Qué tan importante es compartir el mismo sentido del humor?',fr:'Est-il important de partager le même sens de l’humour ?',it:'Quanto è importante condividere lo stesso senso dell’umorismo?',de:'Wie wichtig ist ein ähnlicher Humor?'},
    deep:{en:'Can joking during tension help a relationship, or does it usually make things worse?',es:'¿Bromear durante la tensión ayuda o suele empeorar las cosas?',fr:'L’humour pendant une tension aide-t-il ou aggrave-t-il les choses ?',it:'Scherzare durante la tensione aiuta o peggiora le cose?',de:'Hilft Humor in angespannten Momenten oder macht er es eher schlimmer?'}
  },
  'Activities': {
    easy:{en:'What sounds like the best shared activity?',es:'¿Cuál suena como la mejor actividad compartida?',fr:'Quelle activité partagée vous tente le plus ?',it:'Quale attività condivisa ti sembra migliore?',de:'Welche gemeinsame Aktivität klingt am besten?'},
    real:{en:'Should couples regularly make time for hobbies together?',es:'¿Deberían las parejas reservar tiempo regularmente para hobbies juntos?',fr:'Les couples devraient-ils prévoir régulièrement des loisirs ensemble ?',it:'Le coppie dovrebbero dedicare regolarmente tempo a hobby comuni?',de:'Sollten Paare regelmäßig Zeit für gemeinsame Hobbys einplanen?'},
    deep:{en:'If your partner dislikes the activity you love most, how much compromise feels fair?',es:'Si a tu pareja no le gusta tu actividad favorita, ¿cuánto compromiso es justo?',fr:'Si votre partenaire déteste votre activité préférée, quel compromis est juste ?',it:'Se al partner non piace la tua attività preferita, quanto compromesso è giusto?',de:'Wenn dein Partner deine Lieblingsaktivität nicht mag, wie viel Kompromiss ist fair?'}
  },
  'Food & Travel': {
    easy:{en:'Choose your ideal trip style.',es:'Elige tu estilo ideal de viaje.',fr:'Choisissez votre style de voyage idéal.',it:'Scegli il tuo stile di viaggio ideale.',de:'Wähle deinen idealen Reisestil.'},
    real:{en:'When traveling together, what matters most?',es:'Al viajar juntos, ¿qué importa más?',fr:'En voyage à deux, qu’est-ce qui compte le plus ?',it:'Quando si viaggia insieme, cosa conta di più?',de:'Was ist beim gemeinsamen Reisen am wichtigsten?'},
    deep:{en:'Would you relocate far from family for the right shared opportunity?',es:'¿Te mudarías lejos de la familia por la oportunidad correcta?',fr:'Déménageriez-vous loin de votre famille pour une bonne opportunité commune ?',it:'Ti trasferiresti lontano dalla famiglia per una giusta opportunità comune?',de:'Würdest du für eine gute gemeinsame Chance weit weg von der Familie ziehen?'}
  },
  'Entertainment': {
    easy:{en:'Pick the best date-night entertainment.',es:'Elige el mejor entretenimiento para una cita.',fr:'Choisissez le meilleur divertissement pour une soirée à deux.',it:'Scegli il miglior intrattenimento per una serata insieme.',de:'Wähle die beste Unterhaltung für einen Date-Abend.'},
    real:{en:'How much should couples try each other’s entertainment interests?',es:'¿Cuánto deberían probar los intereses de entretenimiento del otro?',fr:'Dans quelle mesure faut-il essayer les loisirs de l’autre ?',it:'Quanto dovrebbero provare gli interessi di intrattenimento dell’altro?',de:'Wie sehr sollten Paare die Unterhaltungsinteressen des anderen ausprobieren?'},
    deep:{en:'If your tastes almost never overlap, can shared quality time still feel easy?',es:'Si sus gustos casi nunca coinciden, ¿puede seguir siendo fácil pasar tiempo de calidad?',fr:'Si vos goûts se croisent rarement, le temps de qualité peut-il rester naturel ?',it:'Se i gusti quasi non coincidono, il tempo di qualità può essere comunque naturale?',de:'Wenn sich eure Geschmäcker kaum überschneiden, kann gemeinsame Qualitätszeit trotzdem leicht sein?'}
  },
  'Daily Preferences': {
    easy:{en:'Which morning style sounds more like you?',es:'¿Qué estilo de mañana se parece más a ti?',fr:'Quel style de matin vous ressemble le plus ?',it:'Quale stile mattutino ti assomiglia di più?',de:'Welcher Morgenstil passt eher zu dir?'},
    real:{en:'How much do small daily habits affect relationship compatibility?',es:'¿Cuánto afectan los pequeños hábitos diarios a la compatibilidad?',fr:'À quel point les petites habitudes quotidiennes influencent-elles la compatibilité ?',it:'Quanto incidono le piccole abitudini quotidiane sulla compatibilità?',de:'Wie stark beeinflussen kleine Alltagsgewohnheiten die Kompatibilität?'},
    deep:{en:'If everyday habits create constant friction, how much should each person change?',es:'Si los hábitos diarios causan fricción constante, ¿cuánto debería cambiar cada uno?',fr:'Si les habitudes quotidiennes créent des frictions constantes, jusqu’où chacun devrait-il changer ?',it:'Se le abitudini quotidiane creano attrito costante, quanto dovrebbe cambiare ciascuno?',de:'Wenn Alltagsgewohnheiten ständig Reibung erzeugen, wie viel sollte jeder ändern?'}
  },
  'Wild Card': {
    easy:{en:'You suddenly get an extra free hour today. What do you do?',es:'De repente tienes una hora libre extra hoy. ¿Qué haces?',fr:'Vous avez soudain une heure libre aujourd’hui. Que faites-vous ?',it:'Hai improvvisamente un’ora libera oggi. Cosa fai?',de:'Du hast heute plötzlich eine freie Stunde. Was machst du?'},
    real:{en:'Which matters more in a strong relationship: predictability or surprise?',es:'¿Qué importa más en una relación fuerte: previsibilidad o sorpresa?',fr:'Dans une relation solide, qu’est-ce qui compte le plus : la prévisibilité ou la surprise ?',it:'In una relazione forte conta di più la prevedibilità o la sorpresa?',de:'Was ist in einer starken Beziehung wichtiger: Verlässlichkeit oder Überraschung?'},
    deep:{en:'What truth about yourself would you most want a partner to understand without judgment?',es:'¿Qué verdad sobre ti quisieras que una pareja entendiera sin juzgar?',fr:'Quelle vérité sur vous aimeriez-vous qu’un partenaire comprenne sans jugement ?',it:'Quale verità su di te vorresti che un partner capisse senza giudicare?',de:'Welche Wahrheit über dich sollte ein Partner ohne Urteil verstehen?'}
  }
};

// Q/A matching fix (owner order 2026-12-30): every question now gets the
// answer set that actually answers its own question type. The old single
// "Strongly me / Mostly me / It depends / Not really me" scale was served
// for all 45 questions, so importance questions, either/or questions and
// scenario questions all carried labels that did not answer them. Answer
// positions 0-3 are unchanged for every question, so match scoring and
// saved answer IDs keep their meaning; only the labels are corrected.
const ANSWER_SCALES = {
  importance:{
    en:['Very important','Somewhat important','Not very important','Not important at all'],
    es:['Muy importante','Algo importante','Poco importante','Nada importante'],
    fr:['Très important','Assez important','Peu important','Pas important du tout'],
    it:['Molto importante','Abbastanza importante','Poco importante','Per niente importante'],
    de:['Sehr wichtig','Ziemlich wichtig','Nicht sehr wichtig','Überhaupt nicht wichtig']
  },
  yesNo:{
    en:['Definitely yes','Probably yes','Probably not','Definitely not'],
    es:['Definitivamente sí','Probablemente sí','Probablemente no','Definitivamente no'],
    fr:['Oui, sans hésiter','Probablement oui','Probablement non','Non, pas du tout'],
    it:['Sicuramente sì','Probabilmente sì','Probabilmente no','Sicuramente no'],
    de:['Auf jeden Fall','Wahrscheinlich ja','Wahrscheinlich nicht','Auf keinen Fall']
  },
  amount:{
    en:['A lot','Some','A little','Not at all'],
    es:['Mucho','Algo','Un poco','Nada'],
    fr:['Beaucoup','Assez','Un peu','Pas du tout'],
    it:['Molto','Abbastanza','Poco','Per niente'],
    de:['Sehr viel','Ziemlich viel','Ein wenig','Gar nicht']
  },
  weekend:{
    en:['A cozy weekend at home','A romantic getaway','An adventure trip','Time with family and friends'],
    es:['Un fin de semana acogedor en casa','Una escapada romántica','Un viaje de aventura','Tiempo con familia y amigos'],
    fr:['Un week-end douillet à la maison','Une escapade romantique','Un voyage d’aventure','Du temps en famille et entre amis'],
    it:['Un weekend accogliente a casa','Una fuga romantica','Un viaggio d’avventura','Tempo con famiglia e amici'],
    de:['Ein gemütliches Wochenende zu Hause','Ein romantischer Kurztrip','Eine Abenteuerreise','Zeit mit Familie und Freunden']
  },
  loveVsPlans:{
    en:['Love','Mostly love','Mostly our future plans','Our future plans'],
    es:['El amor','Más el amor','Más nuestros planes de futuro','Nuestros planes de futuro'],
    fr:['L’amour','Plutôt l’amour','Plutôt nos projets d’avenir','Nos projets d’avenir'],
    it:['L’amore','Più l’amore','Più i nostri progetti futuri','I nostri progetti futuri'],
    de:['Die Liebe','Eher die Liebe','Eher unsere Zukunftspläne','Unsere Zukunftspläne']
  },
  talkWhen:{
    en:['Right away','After a short cool-down','When the moment feels right','I’d rather let it go'],
    es:['Enseguida','Después de calmarme un poco','Cuando el momento se sienta adecuado','Prefiero dejarlo pasar'],
    fr:['Tout de suite','Après un petit temps pour me calmer','Quand le moment semble juste','Je préfère laisser passer'],
    it:['Subito','Dopo essermi calmato un po’','Quando il momento sembra giusto','Preferisco lasciar perdere'],
    de:['Sofort','Nach einer kurzen Abkühlung','Wenn der Moment sich richtig anfühlt','Ich lasse es lieber gut sein']
  },
  disagreement:{
    en:['Being heard','Staying calm','Solving the problem','Protecting the relationship'],
    es:['Ser escuchado','Mantener la calma','Resolver el problema','Proteger la relación'],
    fr:['Être entendu','Rester calme','Résoudre le problème','Protéger la relation'],
    it:['Essere ascoltati','Restare calmi','Risolvere il problema','Proteggere la relazione'],
    de:['Gehört zu werden','Ruhig zu bleiben','Das Problem zu lösen','Die Beziehung zu schützen']
  },
  unheard:{
    en:['Listen more, even if I disagree','Ask what they need to hear','Take a break and revisit it','Stand by my explanation'],
    es:['Escuchar más, aunque no esté de acuerdo','Preguntar qué necesitan escuchar','Tomar un descanso y retomarlo después','Mantener mi explicación'],
    fr:['Écouter davantage, même si je ne suis pas d’accord','Demander ce qu’ils ont besoin d’entendre','Faire une pause et y revenir','Maintenir mon explication'],
    it:['Ascoltare di più, anche se non sono d’accordo','Chiedere cosa hanno bisogno di sentirsi dire','Fare una pausa e riprenderlo dopo','Restare sulla mia spiegazione'],
    de:['Mehr zuhören, auch wenn ich anderer Meinung bin','Fragen, was sie hören müssen','Eine Pause machen und es später wieder aufgreifen','Bei meiner Erklärung bleiben']
  },
  quality:{
    en:['Honesty','Kindness','Loyalty','A sense of humor'],
    es:['La honestidad','La amabilidad','La lealtad','El sentido del humor'],
    fr:['L’honnêteté','La gentillesse','La loyauté','Le sens de l’humour'],
    it:['L’onestà','La gentilezza','La lealtà','Il senso dell’umorismo'],
    de:['Ehrlichkeit','Freundlichkeit','Loyalität','Sinn für Humor']
  },
  valuesVsInterests:{
    en:['Values, much more','Values, a bit more','Both about the same','Interests matter more'],
    es:['Los valores, mucho más','Los valores, un poco más','Ambos por igual','Los intereses importan más'],
    fr:['Les valeurs, beaucoup plus','Les valeurs, un peu plus','Les deux à égalité','Les intérêts comptent plus'],
    it:['I valori, molto di più','I valori, un po’ di più','Entrambi allo stesso modo','Gli interessi contano di più'],
    de:['Werte, viel mehr','Werte, etwas mehr','Beides ungefähr gleich','Interessen sind wichtiger']
  },
  familyGatherings:{
    en:['I love them','I enjoy them','Once in a while is enough','I’d rather skip them'],
    es:['Me encantan','Los disfruto','De vez en cuando es suficiente','Prefiero saltármelos'],
    fr:['Je les adore','Je les apprécie','De temps en temps suffit','Je préfère les éviter'],
    it:['Li adoro','Mi piacciono','Ogni tanto è abbastanza','Preferisco evitarli'],
    de:['Ich liebe sie','Ich genieße sie','Ab und zu reicht','Ich lasse sie lieber aus']
  },
  familyDisapproval:{
    en:['Standing by my partner','Listening to my family','Finding a middle ground','My own judgment'],
    es:['Apoyar a mi pareja','Escuchar a mi familia','Buscar un punto medio','Mi propio criterio'],
    fr:['Soutenir mon partenaire','Écouter ma famille','Trouver un terrain d’entente','Mon propre jugement'],
    it:['Stare accanto al mio partner','Ascoltare la mia famiglia','Trovare una via di mezzo','Il mio giudizio'],
    de:['Zu meinem Partner stehen','Auf meine Familie hören','Einen Mittelweg finden','Mein eigenes Urteil']
  },
  pace:{
    en:['Fast and full','Busy but balanced','Slow and relaxed','A mix of everything'],
    es:['Rápido y lleno','Activo pero equilibrado','Lento y relajado','Una mezcla de todo'],
    fr:['Rapide et bien rempli','Actif mais équilibré','Lent et détendu','Un mélange de tout'],
    it:['Veloce e pieno','Attivo ma equilibrato','Lento e rilassato','Un mix di tutto'],
    de:['Schnell und voll','Aktiv, aber ausgewogen','Langsam und entspannt','Eine Mischung aus allem']
  },
  thousand:{
    en:['Save it','Spend it on something fun','Share an experience together','Pay off a bill'],
    es:['Ahorrarlo','Gastarlo en algo divertido','Compartir una experiencia juntos','Pagar una cuenta'],
    fr:['L’épargner','Le dépenser pour quelque chose d’amusant','Partager une expérience ensemble','Payer une facture'],
    it:['Risparmiarlo','Spenderlo per qualcosa di divertente','Condividere un’esperienza insieme','Pagare una bolletta'],
    de:['Es sparen','Es für etwas Schönes ausgeben','Gemeinsam etwas erleben','Eine Rechnung bezahlen']
  },
  moneyHandling:{
    en:['Combine everything','Split costs by income','One shared account, plus personal accounts','Keep money fully separate'],
    es:['Combinarlo todo','Dividir los gastos según los ingresos','Una cuenta compartida y cuentas personales','Mantener el dinero totalmente separado'],
    fr:['Tout mettre en commun','Partager les frais selon les revenus','Un compte commun, plus des comptes personnels','Garder l’argent totalement séparé'],
    it:['Mettere tutto in comune','Dividere le spese in base al reddito','Un conto comune, più conti personali','Tenere i soldi del tutto separati'],
    de:['Alles zusammenlegen','Kosten nach Einkommen aufteilen','Ein gemeinsames Konto plus eigene Konten','Geld völlig getrennt halten']
  },
  riskSupport:{
    en:['Without hesitation','Yes, with a solid plan','Only if the risk is small','No, I couldn’t'],
    es:['Sin dudarlo','Sí, con un plan sólido','Solo si el riesgo es pequeño','No, no podría'],
    fr:['Sans hésiter','Oui, avec un plan solide','Seulement si le risque est faible','Non, je ne pourrais pas'],
    it:['Senza esitazione','Sì, con un piano solido','Solo se il rischio è piccolo','No, non potrei'],
    de:['Ohne zu zögern','Ja, mit einem soliden Plan','Nur wenn das Risiko klein ist','Nein, das könnte ich nicht']
  },
  messages:{
    en:['Never','Only with permission','Only in a real emergency','Anytime — no secrets'],
    es:['Nunca','Solo con permiso','Solo en una emergencia real','Cuando sea — sin secretos'],
    fr:['Jamais','Seulement avec permission','Seulement en cas d’urgence réelle','N’importe quand — pas de secrets'],
    it:['Mai','Solo con il permesso','Solo in una vera emergenza','In qualsiasi momento — niente segreti'],
    de:['Niemals','Nur mit Erlaubnis','Nur in einem echten Notfall','Jederzeit — keine Geheimnisse']
  },
  boundaryConflict:{
    en:['Find a compromise','Respect it, even if it feels unfair','Bring in a counselor','It depends on the boundary'],
    es:['Buscar un compromiso','Respetarlo, aunque parezca injusto','Acudir a un consejero','Depende del límite'],
    fr:['Trouver un compromis','Le respecter, même si cela semble injuste','Faire appel à un conseiller','Cela dépend de la limite'],
    it:['Trovare un compromesso','Rispettarlo, anche se sembra ingiusto','Rivolgersi a un consulente','Dipende dal confine'],
    de:['Einen Kompromiss finden','Sie respektieren, auch wenn es sich unfair anfühlt','Eine Beratung hinzuziehen','Es hängt von der Grenze ab']
  },
  futureGoal:{
    en:['Travel the world','Build a home','Start a family','Build a business or career'],
    es:['Viajar por el mundo','Construir un hogar','Formar una familia','Crear un negocio o una carrera'],
    fr:['Voyager dans le monde entier','Construire un foyer','Fonder une famille','Bâtir une entreprise ou une carrière'],
    it:['Viaggiare per il mondo','Costruire una casa','Creare una famiglia','Costruire un’attività o una carriera'],
    de:['Die Welt bereisen','Ein Zuhause aufbauen','Eine Familie gründen','Ein Unternehmen oder eine Karriere aufbauen']
  },
  planAhead:{
    en:['Years ahead','About a year','A few months','Take life as it comes'],
    es:['Con años de anticipación','Como un año','Unos pocos meses','Vivir el momento'],
    fr:['Des années à l’avance','Environ un an','Quelques mois','Vivre au jour le jour'],
    it:['Con anni di anticipo','Circa un anno','Qualche mese','Vivere alla giornata'],
    de:['Jahre im Voraus','Etwa ein Jahr','Ein paar Monate','Das Leben auf sich zukommen lassen']
  },
  dreamDecide:{
    en:['Whoever feels it most leads','Take turns','Find a way to combine both','Choose the more practical dream'],
    es:['Que lidere quien lo sienta más','Turnarse','Buscar una forma de combinarlos','Elegir el sueño más práctico'],
    fr:['Que celui qui le désire le plus mène','Chacun son tour','Trouver un moyen de combiner les deux','Choisir le rêve le plus pratique'],
    it:['Guida chi lo desidera di più','Fare a turno','Trovare un modo per combinarli','Scegliere il sogno più pratico'],
    de:['Wer es sich am meisten wünscht, geht voran','Sich abwechseln','Einen Weg finden, beide zu verbinden','Den praktischeren Traum wählen']
  },
  weekendTrip:{
    en:['The beach','The mountains','A new city','A cozy staycation'],
    es:['La playa','Las montañas','Una ciudad nueva','Un descanso en casa'],
    fr:['La plage','La montagne','Une nouvelle ville','Un week-end douillet à la maison'],
    it:['La spiaggia','La montagna','Una nuova città','Un weekend rilassante a casa'],
    de:['Der Strand','Die Berge','Eine neue Stadt','Ein gemütliches Wochenende zu Hause']
  },
  planWrong:{
    en:['Laugh it off','Fix it quickly','Go with the flow','Take a moment to regroup'],
    es:['Reírme de ello','Arreglarlo rápidamente','Dejarme llevar','Tomarme un momento para recuperarme'],
    fr:['En rire','Le réparer vite','Suivre le courant','Prendre un moment pour me ressaisir'],
    it:['Riderci sopra','Sistemarlo in fretta','Seguire la corrente','Prendermi un momento per riprendermi'],
    de:['Darüber lachen','Es schnell in Ordnung bringen','Mich treiben lassen','Mich kurz sammeln']
  },
  spontaneity:{
    en:['I’d drop everything','Very spontaneous','Somewhat spontaneous','Not spontaneous at all'],
    es:['Lo dejaría todo','Muy espontáneo','Algo espontáneo','Nada espontáneo'],
    fr:['Je laisserais tout tomber','Très spontané','Assez spontané','Pas spontané du tout'],
    it:['Lascerei tutto','Molto spontaneo','Abbastanza spontaneo','Per niente spontaneo'],
    de:['Ich würde alles stehen und liegen lassen','Sehr spontan','Ziemlich spontan','Überhaupt nicht spontan']
  },
  humorKind:{
    en:['Silly and playful','Witty and clever','Dry and sarcastic','Slapstick and physical'],
    es:['Tonto y juguetón','Ingenioso y agudo','Seco y sarcástico','Físico y exagerado'],
    fr:['Bête et joueur','Spirituel et malin','Sec et sarcastique','Burlesque et physique'],
    it:['Sciocco e giocoso','Arguto e intelligente','Secco e sarcastico','Comico e fisico'],
    de:['Albern und verspielt','Geistreich und clever','Trocken und sarkastisch','Slapstick und körperlich']
  },
  jokingTension:{
    en:['It usually helps','It can help','It can make it worse','It usually makes it worse'],
    es:['Suele ayudar','Puede ayudar','Puede empeorarlo','Suele empeorarlo'],
    fr:['Cela aide en général','Cela peut aider','Cela peut aggraver les choses','Cela aggrave en général les choses'],
    it:['Di solito aiuta','Può aiutare','Può peggiorare le cose','Di solito peggiora le cose'],
    de:['Es hilft meistens','Es kann helfen','Es kann es schlimmer machen','Es macht es meistens schlimmer']
  },
  activity:{
    en:['Something outdoors','Games at home','Cooking together','Relaxing and recharging'],
    es:['Algo al aire libre','Juegos en casa','Cocinar juntos','Descansar y recargar energías'],
    fr:['Quelque chose en plein air','Des jeux à la maison','Cuisiner ensemble','Se détendre et se ressourcer'],
    it:['Qualcosa all’aria aperta','Giochi a casa','Cucinare insieme','Rilassarsi e ricaricarsi'],
    de:['Etwas draußen','Spiele zu Hause','Gemeinsam kochen','Entspannen und Auftanken']
  },
  hobbies:{
    en:['Definitely yes','Probably','Not necessary','No — separate hobbies are fine'],
    es:['Definitivamente sí','Probablemente','No es necesario','No — los pasatiempos separados están bien'],
    fr:['Oui, absolument','Probablement','Pas nécessaire','Non — les loisirs séparés sont très bien'],
    it:['Sicuramente sì','Probabilmente','Non è necessario','No — gli hobby separati vanno bene'],
    de:['Auf jeden Fall','Wahrscheinlich','Nicht nötig','Nein — getrennte Hobbys sind in Ordnung']
  },
  tripStyle:{
    en:['Adventure','Relaxation','Culture and sights','Food and flavors'],
    es:['Aventura','Relajación','Cultura y lugares de interés','Comida y sabores'],
    fr:['Aventure','Détente','Culture et visites','Cuisine et saveurs'],
    it:['Avventura','Relax','Cultura e visite','Cibo e sapori'],
    de:['Abenteuer','Entspannung','Kultur und Sehenswürdigkeiten','Essen und Genuss']
  },
  travelMatters:{
    en:['Seeing new places','The food','Rest and relaxation','Time together'],
    es:['Conocer lugares nuevos','La comida','El descanso y la relajación','El tiempo juntos'],
    fr:['Découvrir de nouveaux endroits','La cuisine','Le repos et la détente','Le temps passé ensemble'],
    it:['Vedere posti nuovi','Il cibo','Riposo e relax','Il tempo insieme'],
    de:['Neue Orte sehen','Das Essen','Ruhe und Entspannung','Die gemeinsame Zeit']
  },
  dateNight:{
    en:['A movie','Live music','A game night','Dinner out'],
    es:['Una película','Música en vivo','Una noche de juegos','Una cena fuera'],
    fr:['Un film','De la musique en direct','Une soirée jeux','Un dîner au restaurant'],
    it:['Un film','Musica dal vivo','Una serata di giochi','Una cena fuori'],
    de:['Ein Film','Livemusik','Ein Spieleabend','Ein Abendessen auswärts']
  },
  tastesOverlap:{
    en:['Definitely','Mostly, yes','Only with effort','Probably not'],
    es:['Definitivamente','En su mayoría, sí','Solo con esfuerzo','Probablemente no'],
    fr:['Certainement','En grande partie, oui','Seulement avec des efforts','Probablement pas'],
    it:['Sicuramente','Per lo più sì','Solo con impegno','Probabilmente no'],
    de:['Auf jeden Fall','Größtenteils ja','Nur mit Mühe','Wahrscheinlich nicht']
  },
  morning:{
    en:['Up early, full of energy','Slow and quiet','Coffee before conversation','Snooze as long as possible'],
    es:['Levantarme temprano, con energía','Despacio y en silencio','Café antes de conversar','Dormir todo lo posible'],
    fr:['Debout tôt, plein d’énergie','Lentement et en silence','Le café avant la conversation','Dormir le plus longtemps possible'],
    it:['Alzarmi presto, pieno di energia','Con calma e in silenzio','Il caffè prima di parlare','Dormire il più possibile'],
    de:['Früh auf, voller Energie','Langsam und ruhig','Kaffee vor Gesprächen','So lange wie möglich weiterschlafen']
  },
  freeHour:{
    en:['Rest and recharge','Get something done','Call someone I love','Do something fun'],
    es:['Descansar y recargar energías','Adelantar algo pendiente','Llamar a alguien que quiero','Hacer algo divertido'],
    fr:['Me reposer et me ressourcer','Avancer quelque chose','Appeler quelqu’un que j’aime','Faire quelque chose d’amusant'],
    it:['Riposare e ricaricarmi','Portare a termine qualcosa','Chiamare qualcuno che amo','Fare qualcosa di divertente'],
    de:['Ausruhen und Auftanken','Etwas erledigen','Jemanden anrufen, den ich liebe','Etwas Schönes unternehmen']
  },
  predictability:{
    en:['Predictability','Mostly predictability','Mostly surprise','Surprise'],
    es:['La previsibilidad','Más previsibilidad','Más sorpresa','La sorpresa'],
    fr:['La prévisibilité','Plutôt la prévisibilité','Plutôt la surprise','La surprise'],
    it:['La prevedibilità','Più prevedibilità','Più sorpresa','La sorpresa'],
    de:['Verlässlichkeit','Eher Verlässlichkeit','Eher Überraschung','Überraschung']
  },
  truth:{
    en:['My past','My fears','My imperfections','My dreams'],
    es:['Mi pasado','Mis miedos','Mis imperfecciones','Mis sueños'],
    fr:['Mon passé','Mes peurs','Mes imperfections','Mes rêves'],
    it:['Il mio passato','Le mie paure','Le mie imperfezioni','I miei sogni'],
    de:['Meine Vergangenheit','Meine Ängste','Meine Unvollkommenheiten','Meine Träume']
  },
  identity:{
    en:['Strongly me','Mostly me','It depends','Not really me'],
    es:['Totalmente yo','Bastante yo','Depende','No mucho'],
    fr:['Tout à fait moi','Plutôt moi','Ça dépend','Pas vraiment moi'],
    it:['Proprio io','Abbastanza io','Dipende','Non proprio io'],
    de:['Ganz ich','Eher ich','Kommt darauf an','Eher nicht ich']
  }
};

const QUESTION_ANSWER_SETS = {
  'Relationship Goals': { easy:'weekend', real:'importance', deep:'loveVsPlans' },
  'Communication': { easy:'talkWhen', real:'disagreement', deep:'unheard' },
  'Values': { easy:'quality', real:'valuesVsInterests', deep:'yesNo' },
  'Family': { easy:'familyGatherings', real:'amount', deep:'familyDisapproval' },
  'Lifestyle': { easy:'pace', real:'importance', deep:'yesNo' },
  'Money & Ambition': { easy:'thousand', real:'moneyHandling', deep:'riskSupport' },
  'Boundaries': { easy:'amount', real:'messages', deep:'boundaryConflict' },
  'Future Priorities': { easy:'futureGoal', real:'planAhead', deep:'dreamDecide' },
  'Fun Scenarios': { easy:'weekendTrip', real:'planWrong', deep:'spontaneity' },
  'Humor': { easy:'humorKind', real:'importance', deep:'jokingTension' },
  'Activities': { easy:'activity', real:'hobbies', deep:'amount' },
  'Food & Travel': { easy:'tripStyle', real:'travelMatters', deep:'yesNo' },
  'Entertainment': { easy:'dateNight', real:'amount', deep:'tastesOverlap' },
  'Daily Preferences': { easy:'morning', real:'amount', deep:'amount' },
  'Wild Card': { easy:'freeHour', real:'predictability', deep:'truth' }
};

function depthKey(depth) {
  return depth === 'Easy' ? 'easy' : depth === 'Deep' ? 'deep' : 'real';
}

function api(path, options={}) {
  return fetch(path, {
    credentials:'include',
    headers:{ 'content-type':'application/json', ...(options.headers||{}) },
    ...options,
  }).then(async (res) => {
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const error=new Error(data?.error?.message || data?.message || 'Request failed');
      error.status=res.status; error.payload=data;
      throw error;
    }
    return data;
  });
}

function ModeCard({ icon:Icon, title, body, onClick, accent, surface }) {
  return (
    <button
      onClick={onClick}
      className={"group relative flex min-h-[210px] flex-col items-center overflow-hidden rounded-[24px] border p-4 text-center shadow-xl transition hover:-translate-y-1 hover:shadow-2xl focus:outline-none focus:ring-2 focus:ring-white/80 sm:min-h-[230px] sm:p-5 " + surface}
    >
      <div className="absolute inset-0 bg-gradient-to-b from-white/12 via-transparent to-black/12" />
      <div className={"relative z-10 inline-flex h-14 w-14 items-center justify-center rounded-full border border-white/35 shadow-lg " + accent}>
        <Icon className="h-7 w-7 text-white" />
      </div>
      <h3 className="relative z-10 mt-4 text-[17px] font-black leading-[1.08] text-white sm:text-xl">{title}</h3>
      <p className="relative z-10 mt-3 text-[12px] font-medium leading-[1.35] text-white/90 sm:text-sm">{body}</p>
      <span className="relative z-10 mt-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-white text-slate-900 shadow-lg transition group-hover:translate-x-1">
        <ChevronRight className="h-5 w-5" />
      </span>
    </button>
  );
}

export default function LikeMinded() {
  const { currentLanguage } = useLanguage();
  const { isAuthenticated, user } = useAuth();
  const lang = LANGS.includes(currentLanguage) ? currentLanguage : 'en';
  const t = UI[lang] || UI.en;

  const [screen,setScreen] = useState('home');
  const [category,setCategory] = useState('Relationship Goals');
  const [depth,setDepth] = useState('Real');
  const [questionNo,setQuestionNo] = useState(1);
  const [setNo,setSetNo] = useState(1);
  const [selected,setSelected] = useState(null);
  const [locked,setLocked] = useState(false);
  const [checkpoint,setCheckpoint] = useState(false);
  const [nextCategory,setNextCategory] = useState('Communication');
  const [room,setRoom] = useState(null);
  const [roomCode,setRoomCode] = useState('');
  const [roomState,setRoomState] = useState(null);
  const [copied,setCopied] = useState(false);
  const [apiError,setApiError] = useState('');
  const [city,setCity] = useState('');
  const [stateRegion,setStateRegion] = useState('');
  const [country,setCountry] = useState('');
  const [lobbyUsers,setLobbyUsers] = useState([]);
  const [lobbyInvites,setLobbyInvites] = useState([]);
  const [inLobby,setInLobby] = useState(false);
  const [available,setAvailable] = useState(false);
  const [showTalk,setShowTalk] = useState(false);
  const [gamePass,setGamePass]=useState(null);
  const [gamePromotion,setGamePromotion]=useState(null);
  const [tokenBalance,setTokenBalance]=useState(0);
  const [walletError,setWalletError]=useState(false);
  const [gameCreditBalance,setGameCreditBalance]=useState(0);
  const [tokenCost,setTokenCost]=useState(0);
  const [tokenPrompt,setTokenPrompt]=useState(false);
  const [accessLoading,setAccessLoading]=useState(false);
  const premiumResolveRef=useRef(null);
  const scoreSubmittedRef=useRef(new Set());

  const categoryIndex = Math.max(0, CANONICAL_CATEGORIES.indexOf(category));
  const activeCanonicalCategory = CANONICAL_CATEGORIES[(categoryIndex + questionNo - 1) % CANONICAL_CATEGORIES.length];
  const questionText = QUESTIONS[activeCanonicalCategory]?.[depthKey(depth)]?.[lang] || QUESTIONS[activeCanonicalCategory]?.real?.en;
  const answerScale = ANSWER_SCALES[QUESTION_ANSWER_SETS[activeCanonicalCategory]?.[depthKey(depth)]] || ANSWER_SCALES.identity;
  const answers = answerScale[lang] || answerScale.en;
  const displayCategory = t.categoriesList[CANONICAL_CATEGORIES.indexOf(activeCanonicalCategory)] || activeCanonicalCategory;

  const refreshTokenState=async()=>{
    if(!isAuthenticated){setGamePass(null);return null;}
    try{
      const access=await api('/api/games/like-minded/access',{method:'GET',headers:{}});
      setGamePromotion(access?.promotion||null);
      let pass=access?.pass||null;
      if(!pass){
        const requestId=globalThis.crypto?.randomUUID?.()||`like-minded-free-${Date.now()}`;
        const started=await api('/api/games/like-minded/access',{method:'POST',body:JSON.stringify({requestId})});
        pass=started?.pass||null;
        setGamePromotion(started?.promotion||access?.promotion||null);
      }
      setGamePass(pass);
      setWalletError(false);
      return pass;
    }catch(error){
      setApiError(error?.message||t.unavailable);
      setWalletError(true);
      return null;
    }
  };
  const handlePremiumError=(error)=>{
    setApiError(error?.message||t.unavailable);
    return false;
  };
  // Free session passes still bind leaderboard scoring and the 2-hour timer.
  // Renew them at no charge; never display a purchase or Credit dialog.
  const ensurePremiumAccess=async()=>{
    if(!isAuthenticated){
      // Member system disabled (2026-11-25): there are no accounts, so
      // Like Minded MULTIPLAYER is switched off for everyone (matches
      // pair two member accounts; rooms, blocks and reports are keyed
      // to accounts). Guests keep the browse/solo paths and see this
      // notice. The multiplayer code stays for future re-activation.
      setApiError(t.signinBody);
      return false;
    }
    if(gamePass&&new Date(gamePass.expires_at).getTime()>Date.now())return true;
    if(accessLoading)return false;
    setAccessLoading(true);setApiError('');
    try{
      const requestId=globalThis.crypto?.randomUUID?.()||`like-minded-${Date.now()}`;
      const data=await api('/api/games/like-minded/access',{method:'POST',body:JSON.stringify({requestId})});
      if(!data?.pass)throw new Error(t.unavailable);
      setGamePass(data.pass);
      setGamePromotion(data.promotion||null);
      return true;
    }catch(error){
      handlePremiumError(error);
      return false;
    }finally{setAccessLoading(false);}
  };
  const confirmPremiumAccess=ensurePremiumAccess;
  const closePremiumPrompt=()=>{setTokenPrompt(false);setApiError('');};
  const withPremiumDialog=(content)=>content;

  useEffect(() => {
    const query=new URLSearchParams(window.location.search);
    const ref=query.get('ref');
    if(ref)saveAttribution({code:ref,game:'like_minded',source:'like_minded_room'});
    const pending=query.get('room');
    if(!pending)return;
    const normalized=pending.toUpperCase();
    setRoomCode(normalized);
    if(!isAuthenticated){setScreen('invite');return;}
    let active=true;
    (async()=>{
      const pass=await refreshTokenState();
      if(!active)return;
      // Opening an invite never spends tokens automatically.
      if(!pass){setApiError(t.unavailable);setScreen('invite');return;}
      try{
        const data=await api('/api/like-minded/rooms/join',{method:'POST',body:JSON.stringify({code:normalized,language:lang})});
        if(!active)return;
        setRoom(data.room);setRoomState(data.room);setRoomUrl(data.room?.code);
        if(data.room?.category)setCategory(data.room.category);
        if(data.room?.depth)setDepth(data.room.depth);
        if(data.room?.current_question_no)setQuestionNo(data.room.current_question_no);
        setLocked(Boolean(data.room?.my_locked));setScreen('room');
      }catch(error){if(active){handlePremiumError(error);setScreen('invite');}}
    })();
    return()=>{active=false};
  },[isAuthenticated]);

  useEffect(() => {
    if(!isAuthenticated)return;
    let active=true;
    const timeZone=Intl.DateTimeFormat().resolvedOptions().timeZone;
    if(timeZone)api('/api/games/timezone',{method:'POST',body:JSON.stringify({timeZone})}).catch(()=>{});
    refreshTokenState().then(pass=>{
      if(!active||!pass)return;
      api('/api/like-minded/settings',{method:'GET',headers:{}})
        .then(data=>{if(active)setAvailable(Boolean(data.settings?.available));})
        .catch(()=>{});
    });
    return()=>{active=false};
  },[isAuthenticated]);

  useEffect(() => {
    if (!room?.code) return;
    let active = true;
    const load = async () => {
      // Skip polls from a hidden tab (query-burn fix, Oct 7).
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      try {
        const data = await api('/api/like-minded/rooms/' + encodeURIComponent(room.code), { method:'GET', headers:{} });
        if (active) {
          setRoomState(data.room);
          if (data.room?.category) setCategory(data.room.category);
          if (data.room?.depth) setDepth(data.room.depth);
          if (data.room?.current_question_no) setQuestionNo(data.room.current_question_no);
        }
      } catch (err) {
        if (active) setApiError(err.message);
      }
    };
    load();
    const id = setInterval(load, 1800);
    return () => { active = false; clearInterval(id); };
  }, [room?.code]);

  useEffect(() => {
    if (screen !== 'lobby' || !inLobby) return;
    let active = true;
    const load = async () => {
      // Skip polls from a hidden tab (query-burn fix, Oct 7).
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      try {
        const data = await api('/api/like-minded/lobby', { method:'GET', headers:{} });
        if (active) {
          setLobbyUsers(data.players || []);
          setLobbyInvites(data.invites || []);
        }
      } catch (err) {
        if (active) setApiError(err.message);
      }
    };
    load();
    const id = setInterval(load, 4000);
    return () => { active=false; clearInterval(id); };
  }, [screen,inLobby]);

  const selectDepth = (value) => setDepth(value);

  const setRoomUrl = (code) => {
    if (!code) return;
    const target=createPageUrl('LikeMinded')+'?room='+encodeURIComponent(code);
    window.history.replaceState({},'',target);
  };

  const goHome = () => {
    window.history.replaceState({},'',createPageUrl('LikeMinded'));
    setRoom(null); setRoomState(null); setRoomCode(''); setSelected(null); setLocked(false); setShowTalk(false); setScreen('home');
  };

  const startSolo = async () => {
    // Solo self-check is a free during our launch period game; keep multiplayer
    // verification and pre-chat Credit entitlements unchanged.
    if(!(isGuestBrowseEnabled() && !isAuthenticated) && !(await ensurePremiumAccess()))return;
    setScreen('solo'); setQuestionNo(1); setSetNo(1); setSelected(null); setLocked(false); setCheckpoint(false);
  };

  const lockSolo = () => {
    if (selected == null) return;
    setLocked(true);
  };

  const advanceSolo = () => {
    if (questionNo >= 21) { setCheckpoint(true); return; }
    setCategory(nextCategory || category);
    setQuestionNo((n) => n + 1);
    setSelected(null); setLocked(false);
  };

  const createRoom = async () => {
    if(!(await ensurePremiumAccess()))return;
    setApiError('');
    try {
      const data = await api('/api/like-minded/rooms', {
        method:'POST',
        body:JSON.stringify({ category, depth, language:lang }),
      });
      setRoom(data.room); setRoomState(data.room); setRoomUrl(data.room?.code);
      if (data.room?.category) setCategory(data.room.category);
      if (data.room?.depth) setDepth(data.room.depth);
      if (data.room?.current_question_no) setQuestionNo(data.room.current_question_no);
      setScreen('room');
    } catch (err) { handlePremiumError(err); }
  };

  const joinRoom = async () => {
    if(!(await ensurePremiumAccess()))return;
    setApiError('');
    try {
      const data = await api('/api/like-minded/rooms/join', {
        method:'POST',
        body:JSON.stringify({ code:roomCode.trim().toUpperCase(), language:lang }),
      });
      setRoom(data.room); setRoomState(data.room); setRoomUrl(data.room?.code);
      if (data.room?.category) setCategory(data.room.category);
      if (data.room?.depth) setDepth(data.room.depth);
      if (data.room?.current_question_no) setQuestionNo(data.room.current_question_no);
      setScreen('room');
    } catch (err) { handlePremiumError(err); }
  };

  const lockRoomAnswer = async () => {
    if (selected == null || !room?.code) return;
    setApiError('');
    try {
      const data = await api('/api/like-minded/rooms/' + encodeURIComponent(room.code) + '/answer', {
        method:'POST',
        body:JSON.stringify({ answerId:selected, questionId:activeCanonicalCategory + ':' + depthKey(depth) }),
      });
      setLocked(true);
      setRoomState(data.room || roomState);
    } catch (err) { handlePremiumError(err); }
  };

  const nextRoomQuestion = async () => {
    if (!room?.code) return;
    setApiError('');
    try {
      const data = await api('/api/like-minded/rooms/' + encodeURIComponent(room.code) + '/next', { method:'POST', body:'{}' });
      setRoomState(data.room); setQuestionNo(data.room?.current_question_no || questionNo + 1);
      setSelected(null); setLocked(false); setShowTalk(false);
    } catch (err) { handlePremiumError(err); }
  };

  const copyInvite = async () => {
    let personalCode=null;
    try{personalCode=(await getMyInvite()).code}catch(_){/* no code available */}
    const link = window.location.origin + createPageUrl('LikeMinded') + '?room=' + encodeURIComponent(room?.code || '')+(personalCode?'&ref='+encodeURIComponent(personalCode):'');
    await navigator.clipboard?.writeText(link);
    if(personalCode)logInviteEvent({code:personalCode,game:'like_minded',surface:'like_minded_room',event:'share_channel',channel:'copy'}).catch(()=>{});
    setCopied(true); setTimeout(() => setCopied(false), 1500);
  };

  const toggleAvailability = async () => {
    if (!isAuthenticated || inLobby) return;
    if(!(await ensurePremiumAccess()))return;
    setApiError('');
    try {
      const next=!available;
      const data=await api('/api/like-minded/settings',{method:'POST',body:JSON.stringify({available:next,language:lang})});
      setAvailable(Boolean(data.available));
    } catch (err) { handlePremiumError(err); }
  };

  const enterLobby = async () => {
    if(!(await ensurePremiumAccess()))return;
    setApiError('');
    try {
      await api('/api/like-minded/lobby', {
        method:'POST',
        body:JSON.stringify({ available:true, inLobby:true, city, stateRegion, country }),
      });
      setInLobby(true); setAvailable(true);
    } catch (err) { handlePremiumError(err); }
  };

  const leaveLobby = async () => {
    try {
      await api('/api/like-minded/lobby', { method:'POST', body:JSON.stringify({ inLobby:false }) });
    } catch {}
    setInLobby(false); setScreen('home');
  };

  const joinInvite = async (code) => {
    if(!(await ensurePremiumAccess()))return;
    setRoomCode(code);
    setApiError('');
    try {
      const data = await api('/api/like-minded/rooms/join', {
        method:'POST',
        body:JSON.stringify({ code, language:lang }),
      });
      setRoom(data.room); setRoomState(data.room);
      if (data.room?.category) setCategory(data.room.category);
      if (data.room?.depth) setDepth(data.room.depth);
      if (data.room?.current_question_no) setQuestionNo(data.room.current_question_no);
      setScreen('room');
    } catch (err) { handlePremiumError(err); }
  };

  const blockPlayer = async (playerId) => {
    try {
      await api('/api/like-minded/blocks', { method:'POST', body:JSON.stringify({ userId:playerId }) });
      setLobbyUsers(list => list.filter(p => p.user_id !== playerId));
    } catch (err) { handlePremiumError(err); }
  };

  const reportPlayer = async (playerId) => {
    try {
      await api('/api/like-minded/reports', { method:'POST', body:JSON.stringify({ userId:playerId, context:'Reported from Like Minded Player Lobby' }) });
      setLobbyUsers(list => list.filter(p => p.user_id !== playerId));
    } catch (err) { handlePremiumError(err); }
  };

  const invitePlayer = async (playerId) => {
    if(!(await ensurePremiumAccess()))return;
    setApiError('');
    try {
      const data = await api('/api/like-minded/rooms', {
        method:'POST',
        body:JSON.stringify({ category, depth, language:lang, invitedUserId:playerId }),
      });
      setRoom(data.room); setRoomState(data.room); setRoomUrl(data.room?.code); setScreen('room');
    } catch (err) { handlePremiumError(err); }
  };

  // like-minded-score-submit: native final multiplayer score = matches.
  useEffect(()=>{
    const current=roomState||room;
    if(!gamePass?.id||!current?.code||!current?.both_locked||Number(current?.current_question_no||0)<21)return;
    const sessionRef=gamePass.id+':'+current.code;
    if(scoreSubmittedRef.current.has(sessionRef))return;
    scoreSubmittedRef.current.add(sessionRef);
    api('/api/games/scores',{method:'POST',body:JSON.stringify({game:'like_minded',score:Number(current.matches||0),sessionRef})})
      .then(()=>trackFeatureActionEvent('Relationship Games','game:score_saved:like_minded'))
      .catch(()=>scoreSubmittedRef.current.delete(sessionRef));
  },[roomState,room,gamePass?.id]);

  const modeHeader = (
    <>
      <ReportProblem game="like-minded" gameLabel="Like Minded?" />
      <div className="mx-auto mb-4 max-w-[1400px] px-3 sm:px-5">
        <div className="flex items-center justify-between gap-4">
          <button onClick={goHome} className="inline-flex items-center gap-2 text-sm font-bold text-slate-600 hover:text-slate-950"><ArrowLeft className="h-4 w-4" /> {t.back}</button>
        </div>
        <h1 className="mt-3 text-center text-4xl font-black uppercase leading-none tracking-tight text-slate-950 sm:text-5xl">{t.title}</h1>
      </div>
      <div className="mx-auto mb-6 max-w-[1400px] px-3 sm:px-5"><GameLeaderboard game="like_minded"/></div>
    </>
  );

  if (screen === 'solo') {
    return withPremiumDialog(
      <div className="min-h-screen bg-[#f8f5ff] py-8">
        {modeHeader}
        <div className="mx-auto max-w-[1400px] px-3 sm:px-5">
          <div className="rounded-[32px] border border-slate-200 bg-white p-5 shadow-xl sm:p-8">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-black uppercase tracking-[0.2em] text-fuchsia-600">{t.set} {setNo} · {t.question} {questionNo}/21</div>
                <h1 className="mt-2 text-2xl font-black text-slate-950 sm:text-3xl">{displayCategory}</h1>
              </div>
              <div className="flex gap-2">
                <button onClick={() => selectDepth(depth === 'Deep' ? 'Real' : 'Easy')} className="rounded-full border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700">{t.ease}</button>
                <button onClick={() => selectDepth(depth === 'Easy' ? 'Real' : 'Deep')} className="rounded-full bg-slate-900 px-3 py-2 text-xs font-bold text-white">{t.turnUp}</button>
              </div>
            </div>

            <div className="mb-7 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-fuchsia-500 via-violet-500 to-cyan-500 transition-all" style={{width:(questionNo/21*100)+'%'}} /></div>

            <div className="rounded-[28px] bg-gradient-to-br from-slate-950 via-indigo-950 to-fuchsia-950 p-6 text-white sm:p-9">
              <div className="mb-4 flex items-center justify-between gap-3 text-xs font-bold text-white/65">
                <span>{t.category}: {displayCategory}</span><span>{t.questionDepth}: {depth}</span>
              </div>
              <h2 className="text-2xl font-black leading-tight sm:text-4xl">{questionText}</h2>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3">
              {answers.map((answer,index) => (
                <button key={answer} disabled={locked} onClick={() => setSelected(index)} className={"flex items-center justify-self-start rounded-2xl border-2 p-4 text-left text-sm font-bold transition " + (selected===index ? 'border-fuchsia-500 bg-fuchsia-50 text-fuchsia-950 shadow-md' : 'border-slate-200 bg-white text-slate-800 hover:border-violet-300')}>
                  <span className="mr-3 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs">{String.fromCharCode(65+index)}</span>{answer}
                </button>
              ))}
            </div>

            {!locked ? (
              <button onClick={lockSolo} disabled={selected==null} className="mt-6 w-full rounded-2xl bg-gradient-to-r from-fuchsia-600 to-violet-600 px-5 py-4 text-base font-black text-white shadow-lg disabled:cursor-not-allowed disabled:opacity-40">
                <CheckCircle2 className="mr-2 inline h-5 w-5" />{selected==null ? t.chooseAnswer : t.lockAnswer}
              </button>
            ) : (
              <div className="mt-6 space-y-5">
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900"><CheckCircle2 className="mr-2 inline h-5 w-5" /><strong>{t.locked}</strong> · {t.yourAnswer}: {answers[selected]}</div>
                <div>
                  <div className="mb-2 text-sm font-black text-slate-900">{t.nextCategory}</div>
                  <div className="flex flex-wrap gap-2">
                    {CANONICAL_CATEGORIES.map((c,i) => <button key={c} onClick={() => setNextCategory(c)} className={"rounded-full px-3 py-2 text-xs font-bold " + (nextCategory===c ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700')}>{t.categoriesList[i]}</button>)}
                  </div>
                </div>
                <button onClick={advanceSolo} className="w-full rounded-2xl bg-slate-950 px-5 py-4 font-black text-white">{t.nextQuestion} <ChevronRight className="ml-2 inline h-5 w-5" /></button>
              </div>
            )}
          </div>
        </div>

        {checkpoint && (
          <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/75 p-4 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-[32px] bg-white p-8 text-center shadow-2xl">
              <Trophy className="mx-auto h-12 w-12 text-amber-500" /><h2 className="mt-4 text-3xl font-black">{t.checkpoint}</h2><p className="mt-2 text-slate-600">{t.checkpointBody}</p>
              <div className="mt-6 grid gap-3">
                <button onClick={() => {setSetNo(n=>n+1);setQuestionNo(1);setSelected(null);setLocked(false);setCheckpoint(false);}} className="rounded-2xl bg-slate-950 px-5 py-4 font-black text-white">{t.keepPlaying}</button>
                <button onClick={() => {setCheckpoint(false);setScreen('home');}} className="rounded-2xl border border-slate-200 px-5 py-4 font-black text-slate-800">{t.finish}</button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (screen === 'invite') {
    return withPremiumDialog(
      <div className="min-h-screen bg-[#f7f4ff] py-8">
        {modeHeader}
        <div className="mx-auto max-w-[1400px] px-3 sm:px-5">
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-[30px] bg-gradient-to-br from-slate-950 via-violet-950 to-fuchsia-950 p-7 text-white shadow-2xl">
              <Users className="h-10 w-10 text-fuchsia-300" /><h1 className="mt-5 text-3xl font-black">{t.invite}</h1><p className="mt-3 leading-7 text-slate-200">{t.inviteBody}</p>
              <div className="mt-6 rounded-2xl border border-white/15 bg-white/10 p-4 text-sm text-slate-100"><ShieldCheck className="mr-2 inline h-4 w-4" />{t.matureBody}</div>
            </div>
            <div className="rounded-[30px] border border-slate-200 bg-white p-7 shadow-xl">
              {!isAuthenticated ? (
                <>
                  <h2 className="text-2xl font-black text-slate-950">{t.signin}</h2><p className="mt-2 text-sm leading-6 text-slate-600">{t.signinBody}</p>
                  <button onClick={startSolo} className="mt-6 inline-flex w-full items-center justify-center rounded-2xl bg-slate-950 px-5 py-4 font-black text-white">{t.solo}</button>
                </>
              ) : (
                <>
                  <h2 className="text-xl font-black text-slate-950">{t.createRoom}</h2>
                  <div className="mt-5 text-sm font-black text-slate-800">{t.categories}</div>
                  <select value={category} onChange={e=>setCategory(e.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 bg-white p-3">
                    {CANONICAL_CATEGORIES.map((c,i)=><option key={c} value={c}>{t.categoriesList[i]}</option>)}
                  </select>
                  <div className="mt-5 text-sm font-black text-slate-800">{t.depth}</div>
                  <div className="mt-2 grid grid-cols-3 gap-2">{['Easy','Real','Deep'].map(d=><button key={d} onClick={()=>setDepth(d)} className={"rounded-xl px-3 py-3 text-sm font-black " + (depth===d?'bg-violet-600 text-white':'bg-slate-100 text-slate-700')}>{d==='Easy'?t.easy:d==='Real'?t.real:t.deep}</button>)}</div>
                  <button onClick={createRoom} className="mt-6 w-full rounded-2xl bg-gradient-to-r from-fuchsia-600 to-violet-600 px-5 py-4 font-black text-white">{t.createRoom}</button>
                  <div className="my-6 flex items-center gap-3"><div className="h-px flex-1 bg-slate-200"/><span className="text-xs font-bold text-slate-400">OR</span><div className="h-px flex-1 bg-slate-200"/></div>
                  <h2 className="text-xl font-black text-slate-950">{t.joinRoom}</h2>
                  <div className="mt-3 flex gap-2"><input value={roomCode} onChange={e=>setRoomCode(e.target.value.toUpperCase())} placeholder={t.codePlaceholder} className="min-w-0 flex-1 rounded-2xl border border-slate-200 px-4 py-3 font-black uppercase tracking-widest"/><button onClick={joinRoom} className="rounded-2xl bg-slate-950 px-5 py-3 font-black text-white">{t.join}</button></div>
                </>
              )}
              {apiError && <div className="mt-4 rounded-xl bg-rose-50 p-3 text-sm font-bold text-rose-700">{apiError}</div>}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (screen === 'room') {
    const current = roomState || room || {};
    const bothLocked = Boolean(current.both_locked);
    const match = current.current_match;
    const myLocked = Boolean(current.my_locked) || locked;
    return withPremiumDialog(
      <div className="min-h-screen bg-[#f7f4ff] py-8">
        {modeHeader}
        <div className="mx-auto max-w-[1400px] px-3 sm:px-5">
          <div className="rounded-[32px] border border-slate-200 bg-white p-5 shadow-xl sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><div className="text-xs font-black uppercase tracking-[0.2em] text-fuchsia-600">{t.room}</div><h1 className="mt-1 text-2xl font-black">{t.question} {current.current_question_no || questionNo}/21</h1></div>
              <div className="text-right"><div className="text-xs font-bold text-slate-500">{t.roomCode}</div><div className="font-mono text-xl font-black tracking-[0.2em]">{current.code || room?.code}</div></div>
            </div>

            {!current.guest_user_id && (
              <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                <div className="font-black text-amber-900">{t.player2}</div>
                <InviteButton game="like_minded" surface="like_minded_room"/>
                <button data-analytics-id="invite-room-copy" onClick={copyInvite} className="mt-3 inline-flex items-center gap-2 rounded-xl bg-amber-950 px-4 py-2 text-sm font-black text-white"><Copy className="h-4 w-4"/>{copied?t.copied:t.copyInvite}</button>
              </div>
            )}

            <div className="mt-6 rounded-[28px] bg-gradient-to-br from-slate-950 via-indigo-950 to-fuchsia-950 p-6 text-white sm:p-9">
              <div className="mb-3 text-xs font-bold text-white/60">{displayCategory} · {depth}</div>
              <h2 className="text-2xl font-black leading-tight sm:text-4xl">{questionText}</h2>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3">
              {answers.map((answer,index)=><button key={answer} disabled={myLocked} onClick={()=>setSelected(index)} className={"justify-self-start rounded-2xl border-2 p-4 text-left font-bold " + (selected===index?'border-fuchsia-500 bg-fuchsia-50':'border-slate-200')}>{String.fromCharCode(65+index)}. {answer}</button>)}
            </div>

            {!myLocked ? <button onClick={lockRoomAnswer} disabled={selected==null || !current.guest_user_id} className="mt-6 w-full rounded-2xl bg-gradient-to-r from-fuchsia-600 to-violet-600 px-5 py-4 font-black text-white disabled:opacity-40"><CheckCircle2 className="mr-2 inline h-5 w-5"/>{selected==null?t.chooseAnswer:t.lockAnswer}</button>
            : !bothLocked ? <div className="mt-6 rounded-2xl bg-indigo-50 p-4 font-bold text-indigo-900"><Radio className="mr-2 inline h-5 w-5 animate-pulse"/>{t.waiting}</div>
            : <div className="mt-6 space-y-4">
                <div className={"rounded-2xl p-5 " + (match ? 'bg-emerald-50 text-emerald-900' : 'bg-amber-50 text-amber-900')}>
                  <div className="text-lg font-black">{match ? t.match : t.difference}</div>
                  <div className="mt-1 text-sm">{t.score}: {current.matches || 0}/{current.total_answered || 0}</div>
                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    <div className="rounded-xl bg-white/70 p-3"><div className="text-[11px] font-black uppercase opacity-60">{t.yourAnswer}</div><div className="mt-1 font-black">{answers[current.my_answer_id] || '—'}</div></div>
                    <div className="rounded-xl bg-white/70 p-3"><div className="text-[11px] font-black uppercase opacity-60">Player 2</div><div className="mt-1 font-black">{answers[current.other_answer_id] || '—'}</div></div>
                  </div>
                  {current.category_scores?.[activeCanonicalCategory] && <div className="mt-3 text-xs font-bold opacity-75">{displayCategory}: {current.category_scores[activeCanonicalCategory].matches}/{current.category_scores[activeCanonicalCategory].total} {t.matches}</div>}
                </div>
                {showTalk && <div className="rounded-2xl border border-violet-200 bg-violet-50 p-4 text-center font-bold text-violet-950">{t.talkPrompt}</div>}
                <div className="grid gap-3 sm:grid-cols-2"><button onClick={()=>setShowTalk(v=>!v)} className="rounded-2xl border border-slate-200 px-5 py-4 font-black text-slate-800"><MessageCircle className="mr-2 inline h-5 w-5"/>{t.talk}</button><button onClick={nextRoomQuestion} className="rounded-2xl bg-slate-950 px-5 py-4 font-black text-white">{t.nextQuestion}<ChevronRight className="ml-2 inline h-5 w-5"/></button></div>
              </div>}
            {apiError && <div className="mt-4 rounded-xl bg-rose-50 p-3 text-sm font-bold text-rose-700">{apiError}</div>}
          </div>
        </div>
      </div>
    );
  }

  if (screen === 'lobby') {
    return withPremiumDialog(
      <div className="min-h-screen bg-[#f7f4ff] py-8">
        {modeHeader}
        <div className="mx-auto max-w-[1400px] px-3 sm:px-5">
          {!isAuthenticated ? (
            <div className="mx-auto max-w-[1400px] px-3 sm:px-5 rounded-[30px] bg-white p-8 text-center shadow-xl"><UserRound className="mx-auto h-12 w-12 text-violet-600"/><h1 className="mt-4 text-2xl font-black">{t.signin}</h1><p className="mt-2 text-slate-600">{t.signinBody}</p><button onClick={startSolo} className="mt-6 inline-flex rounded-2xl bg-slate-950 px-6 py-4 font-black text-white">{t.solo}</button></div>
          ) : !inLobby ? (
            <div className="mx-auto max-w-[1400px] rounded-[30px] bg-white p-8 shadow-xl">
              <Users className="h-10 w-10 text-violet-600"/><h1 className="mt-4 text-3xl font-black">{t.lobby}</h1><p className="mt-2 text-slate-600">{t.locationNote}</p>
              <div className="mt-6 grid gap-4"><label className="text-sm font-black">{t.city}<input value={city} onChange={e=>setCity(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 p-3 font-normal"/></label><label className="text-sm font-black">{t.state}<input value={stateRegion} onChange={e=>setStateRegion(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 p-3 font-normal"/></label><label className="text-sm font-black">{t.country}<input value={country} onChange={e=>setCountry(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 p-3 font-normal"/></label></div>
              <button onClick={enterLobby} disabled={!city.trim() || !country.trim()} className="mt-6 w-full rounded-2xl bg-gradient-to-r from-fuchsia-600 to-violet-600 px-5 py-4 font-black text-white disabled:opacity-40">{t.enterLobby}</button>
              {apiError && <div className="mt-4 rounded-xl bg-rose-50 p-3 text-sm font-bold text-rose-700">{apiError}</div>}
            </div>
          ) : (
            <>
              <div className="mb-5 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><h1 className="break-words text-2xl font-black text-slate-950 sm:text-3xl">{t.available}</h1><p className="text-sm text-slate-500">{lobbyUsers.length} online</p></div><button onClick={leaveLobby} className="min-h-11 w-full shrink-0 rounded-xl border border-slate-200 bg-white px-4 py-3 text-center text-sm font-black sm:w-auto">{t.leaveLobby}</button></div>
              {lobbyInvites.length > 0 && <div className="mb-5 rounded-[28px] border border-fuchsia-200 bg-fuchsia-50 p-5 text-slate-950">
                <div className="text-sm font-black uppercase tracking-[.16em] text-fuchsia-700">Game invitations</div>
                <div className="mt-3 grid gap-2">{lobbyInvites.map(inv => <button key={inv.code} onClick={()=>joinInvite(inv.code)} className="flex min-h-12 min-w-0 flex-col items-stretch gap-2 rounded-2xl bg-white px-4 py-3 text-left shadow-sm sm:flex-row sm:items-center sm:justify-between"><span className="min-w-0 break-words"><strong className="block break-words">{inv.host_first_name}</strong><span className="mt-1 block text-sm text-slate-500">{inv.category} · {inv.depth}</span></span><span className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl bg-slate-950 px-4 py-2 text-xs font-black text-white">{t.join}</span></button>)}</div>
              </div>}
              <div className="grid gap-4 md:grid-cols-2">
                {lobbyUsers.length===0 ? <div className="rounded-[28px] bg-white p-8 text-center text-slate-500 shadow">{t.lobbyEmpty}</div> : lobbyUsers.map((p)=>(
                  <div key={p.user_id} className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-lg">
                    <div className="flex min-w-0 items-start gap-3 sm:gap-4"><div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-xl font-black text-white">{(p.first_name||'?').slice(0,1).toUpperCase()}</div><div className="min-w-0 flex-1 break-words"><div className="break-words font-black text-slate-950">{p.first_name}</div><div className="mt-1 break-words text-sm text-slate-500">{[p.city,p.state_region,p.country].filter(Boolean).join(', ')}</div></div></div>
                    <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4"><button onClick={()=>invitePlayer(p.user_id)} className="col-span-2 min-h-11 min-w-0 break-words rounded-xl bg-slate-950 px-3 py-3 text-sm font-black text-white">{t.inviteToPlay}</button><button onClick={()=>blockPlayer(p.user_id)} className="min-h-11 min-w-0 break-words rounded-xl border border-slate-200 px-3 py-3 text-xs font-black">{t.block}</button><button onClick={()=>reportPlayer(p.user_id)} className="min-h-11 min-w-0 break-words rounded-xl border border-slate-200 px-3 py-3 text-xs font-black">{t.report}</button></div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  return withPremiumDialog(
    <div className="min-h-screen bg-[#07112f] text-white">
      <ReportProblem game="like-minded" gameLabel="Like Minded?" />
      <section className="relative flex flex-col overflow-hidden bg-[#07112f]">
        <div className="relative px-4 pb-2 pt-16">
          <Link
            to={createPageUrl('CooperativeGames')}
            aria-label={t.back}
            className="absolute left-4 top-4 z-20 inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-white/20 bg-black/30 px-4 py-2 text-sm font-bold text-white backdrop-blur-md transition hover:bg-black/50"
          >
            <ArrowLeft className="h-5 w-5" /> {t.back}
          </Link>
          <img src="/game-cards/card-like-minded.jpg" alt="Like Minded?" className="mx-auto block w-full max-w-3xl rounded-[24px] shadow-2xl ring-1 ring-white/15" />
        </div>
        <div className="flex flex-1 flex-col px-3 pb-5 pt-6 sm:px-5 sm:pb-7">
          <div className="mx-auto mb-6 w-full max-w-[1400px]"><GameLeaderboard game="like_minded"/></div>
          <div className="mx-auto w-full max-w-[1400px] text-center">
            <h1 className="text-[31px] font-black leading-[1.08] tracking-tight text-white sm:text-4xl">
              {t.tagline.split('. ').map((part,i,arr) => (
                <React.Fragment key={part}>
                  <span className={i===1 ? 'text-yellow-300' : 'text-white'}>{part}{i < arr.length-1 ? '.' : ''}</span>
                  {i < arr.length-1 && <br />}
                </React.Fragment>
              ))}
            </h1>
            <p className="mx-auto mt-3 hidden max-w-[1400px] text-sm leading-6 text-slate-300 sm:block">{t.intro}</p>
          </div>

          {isAuthenticated && (
            <div className="mx-auto mt-3 flex max-w-[1400px] items-center justify-center gap-2 text-xs text-slate-300">
              <button
                onClick={toggleAvailability}
                disabled={inLobby}
                aria-label={available ? 'Set unavailable' : 'Set available'}
                className={"relative h-6 w-11 rounded-full transition " + (available ? 'bg-emerald-500' : 'bg-slate-600') + (inLobby ? ' cursor-not-allowed opacity-70' : '')}
              >
                <span className={"absolute top-1 h-4 w-4 rounded-full bg-white transition " + (available ? 'left-6' : 'left-1')} />
              </button>
              <span className="font-bold">{available ? t.available : 'Unavailable'}</span>
            </div>
          )}

          <div className="mx-auto mt-4 grid w-full max-w-[1400px] grid-cols-1 gap-3 min-[560px]:grid-cols-3 sm:mt-6 sm:gap-4">
            <ModeCard
              icon={UserRound}
              title={t.solo}
              body={t.soloBody}
              onClick={startSolo}
              accent="bg-blue-500/95"
              surface="border-cyan-300/55 bg-gradient-to-b from-sky-500 via-blue-600 to-blue-800"
            />
            <ModeCard
              icon={HeartHandshake}
              title={t.invite}
              body={t.inviteBody}
              onClick={()=>setScreen('invite')}
              accent="bg-pink-500/95"
              surface="border-pink-300/55 bg-gradient-to-b from-pink-500 via-fuchsia-600 to-pink-800"
            />
            <ModeCard
              icon={Users}
              title={t.lobby}
              body={t.lobbyBody}
              onClick={()=>setScreen('lobby')}
              accent="bg-amber-400/95"
              surface="border-amber-200/60 bg-gradient-to-b from-amber-400 via-orange-500 to-amber-700"
            />
          </div>
        </div>
      </section>

      <section className="border-t border-white/10 bg-white text-slate-950">
        <div className="mx-auto max-w-[1400px] px-3 sm:px-5 py-8 sm:py-10">
          <div className="text-center">
            <h2 className="text-4xl font-black tracking-tight sm:text-5xl">{t.how}</h2>
            <p className="mx-auto mt-3 max-w-[1400px] text-base text-slate-600">{t.intro}</p>
          </div>
          <div className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-4">
            {[[Sparkles,t.choose,t.how1],[ShieldCheck,t.lock,t.how2],[CheckCircle2,t.reveal,t.how3],[HeartHandshake,t.connect,t.how4]].map(([Icon,title,body],i)=>(
              <div key={title} className="rounded-[26px] border border-slate-200 bg-slate-50 p-5 text-center shadow-sm">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#07112f] text-white shadow-md">
                  <Icon className="h-7 w-7" />
                </div>
                <div className="mt-4 text-xs font-black uppercase tracking-[.18em] text-violet-600">0{i+1}</div>
                <h3 className="mt-1 text-xl font-black">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[#07112f]">
        <div className="mx-auto grid max-w-[1400px] gap-5 px-3 sm:px-5 py-14 md:grid-cols-2">
          <div className="rounded-[28px] border border-white/10 bg-white/[0.06] p-7">
            <ShieldCheck className="h-9 w-9 text-pink-300"/>
            <h3 className="mt-4 text-2xl font-black">{t.mature}</h3>
            <p className="mt-3 leading-7 text-slate-300">{t.matureBody}</p>
          </div>
          <div className="rounded-[28px] border border-white/10 bg-white/[0.06] p-7">
            <Globe2 className="h-9 w-9 text-cyan-300"/>
            <h3 className="mt-4 text-2xl font-black">{t.multilingual}</h3>
            <p className="mt-3 leading-7 text-slate-300">{t.multilingualBody}</p>
          </div>
        </div>
      </section>
      <p className="pb-8 text-center text-xs text-slate-400">{websiteText("Copyright © 2026 EPS Venture Group. All rights reserved.",currentLanguage)}</p>
    </div>
  );
}
