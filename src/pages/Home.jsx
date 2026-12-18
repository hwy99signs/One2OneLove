import StudioVideo from '@/components/StudioVideo.jsx';
import { WWSY_COPY } from '@/components/games/WorldWhatSayYouPlay';
import { apiRequest } from '@/lib/apiClient';
import { Check, X } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { useLanguage } from './Layout';
import { useAuth } from '@/contexts/AuthContext';
import { isO2OLPromoFreeFeature } from '@/lib/o2olFreePromo2026';
import { isGuestBrowseEnabled } from '@/lib/guestAccessPolicy';

const LOGO = '/assets/o2ol-approved-logo.png';
const HERO = import.meta.env.VITE_O2OL_OPTIMIZED_IMAGES === '1' ? '/assets/o2ol-hero-display.webp' : '/assets/o2ol-hero.png';
const STUDIO_VIDEO = '/studio-media/season-1-episode-1.mp4';
// Site intro (owner, 2026-12-17): his logo animation — chrome
// heart-tree over the beach, resolving to the One2OneLove wordmark
// ("Love. Grow. Evolve Together."). Master filed byte-identical in
// the brand-asset record (HEVC, 1920x1080, 8s, no audio); these are
// web transcodes of that master plus its settled final frame as the
// poster, so the band shows the clean wordmark before, during
// load, and after the single play.
//
// No-black fix (owner, 2026-12-17): the animation's baked-in black
// background is keyed OUT — the WebM carries a real alpha channel
// (luma-keyed from the master; the master itself is untouched) and
// the poster is the same keyed final frame, so the animation plays
// directly on the blue header gradient with no black box, band, or
// backdrop. Browsers that cannot decode VP9 alpha (Safari) are
// detected by the probe below and fall back to the MP4 with a CSS
// screen blend, which drops the black the same way.
const INTRO_VIDEO_WEBM = '/assets/o2ol-logo-animation-v1-alpha.webm';
const INTRO_VIDEO_MP4 = '/assets/o2ol-logo-animation-v1.mp4';
const INTRO_VIDEO_POSTER = '/assets/o2ol-logo-animation-v1-poster.webp';
// Tiny VP9-alpha probe clip (8x8, left half fully transparent):
// drawn to a canvas to learn whether this browser composites WebM
// alpha or would render the transparent half opaque.
const INTRO_ALPHA_PROBE = 'data:video/webm;base64,GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAAAJaEU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHYTbuMU6uEElTDZ1OsggEpTbuMU6uEHFO7a1OsggJE7AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsirXsYMPQkBNgI1MYXZmNjIuMTIuMTAyV0GNTGF2ZjYyLjEyLjEwMkSJiECPQAAAAAAAFlSua8yuAQAAAAAAAEPXgQFzxYiQjoW21DY595yBACK1nIN1bmSIgQCGhVZfVlA5g4EBI+ODhB3NZQDglLCBCLqBCJqBAlPAgQFVsIRVuYEBElTDZ0CAc3OgY8CAZ8iaRaOHRU5DT0RFUkSHjUxhdmY2Mi4xMi4xMDJzc9pjwItjxYiQjoW21DY592fIpUWjh0VOQ09ERVJEh5hMYXZjNjIuMTIuMTAyIGxpYnZweC12cDlnyKFFo4hEVVJBVElPTkSHkzAwOjAwOjAxLjAwMDAwMDAwMAAfQ7Z1QI/ngQCg1qGhgQAAAIJJg0IAAHAAdgA4JBwYCgAAMGAAABG////ldoAAdaGwpq7ugQGlqYJJg0IAAHAAdgA4JBwYCgAAMGAAAG1p///+ni7////VRWFP//+mXAAAoLKhk4EB9ACGAECSnABFAAADYAAAS0B1oZamlO6BAaWPhgBAkpwARQAAA2AAAEtA+4L+DBxTu2uRu4+zgQC3iveBAfGCAa/wgQM=';
// Games label copy — used by the hero's compact Games button, which
// takes people to the site's Games page (/CooperativeGames). The
// Games showcase card that used to sit under the hero (tiles + this
// copy's line) was removed on the owner's order of 2026-12-16.
const GAMES_SHOWCASE_COPY = {
  en:{heading:'Games', line:'Our game apps — tap any game to see them all and download.'},
  es:{heading:'Juegos', line:'Nuestros juegos — toca un juego para verlos todos y descargarlos.'},
  fr:{heading:'Jeux', line:'Nos jeux — touchez un jeu pour tous les voir et les télécharger.'},
  it:{heading:'Giochi', line:'I nostri giochi — tocca un gioco per vederli e scaricarli tutti.'},
  de:{heading:'Spiele', line:'Unsere Spiele — tippe auf ein Spiel, um alle zu sehen und herunterzuladen.'},
};

// World What Say You TEASER card copy (owner refinement, 2026-12-16):
// his card stays on Home showing the current question, but nobody
// plays on the home screen — the small YES/NO tabs are links INTO
// the game page, where the vote happens. The YES/NO labels and the
// "choose one" line come from the game's own copy (WWSY_COPY); this
// map carries only the teaser's hint line.
const WWSY_TEASER_COPY = {
  en:{hint:'Tap an answer to go into the game and vote.'},
  es:{hint:'Toca una respuesta para entrar al juego y votar.'},
  fr:{hint:'Touchez une réponse pour entrer dans le jeu et voter.'},
  it:{hint:'Tocca una risposta per entrare nel gioco e votare.'},
  de:{hint:'Tippe auf eine Antwort, um ins Spiel zu gehen und abzustimmen.'},
};

const AMORA_COPY = {
  en:{eyebrow:'MEET AMORA',title:'Your One2OneLove Relationship Coach',body:'Amora\'s AI chat has been retired — it cost money on every message. Everything else on One2OneLove is open to everyone: tools, games, Studio, podcasts and chat rooms, with no signup, no card and no Credit.',cta:'See what\'s included',token:'AI CHAT RETIRED — EVERYTHING ELSE IS OPEN TO EVERYONE'},
  es:{eyebrow:'CONOCE A AMORA',title:'Tu Coach de Relaciones One2OneLove',body:'El chat con IA de Amora se retiró: costaba dinero en cada mensaje. Todo lo demás en One2OneLove está abierto a todos: herramientas, juegos, Studio, podcasts y salas de chat, sin registro, sin tarjeta y sin Crédito.',cta:'Ver todo lo que está incluido',token:'CHAT CON IA RETIRADO — TODO LO DEMÁS ESTÁ ABIERTO A TODOS'},
  fr:{eyebrow:'DÉCOUVREZ AMORA',title:'Votre Coach Relationnelle One2OneLove',body:'Le chat IA d\'Amora a été retiré — il coûtait de l\'argent à chaque message. Tout le reste sur One2OneLove est ouvert à tous : outils, jeux, Studio, podcasts et salons de discussion, sans inscription, sans carte et sans Crédit.',cta:'Voir tout ce qui est inclus',token:'CHAT IA RETIRÉ — TOUT LE RESTE EST OUVERT À TOUS'},
  it:{eyebrow:'CONOSCI AMORA',title:'La Tua Coach Relazionale One2OneLove',body:'La chat IA di Amora è stata ritirata: costava denaro a ogni messaggio. Tutto il resto su One2OneLove è aperto a tutti: strumenti, giochi, Studio, podcast e sale chat, senza registrazione, senza carta e senza Credito.',cta:'Vedi tutto ciò che è incluso',token:'CHAT IA RITIRATA — TUTTO IL RESTO È APERTO A TUTTI'},
  de:{eyebrow:'LERNE AMORA KENNEN',title:'Deine One2OneLove Beziehungscoachin',body:'Amoras KI-Chat wurde eingestellt — er kostete bei jeder Nachricht Geld. Alles andere auf One2OneLove ist für alle offen: Tools, Spiele, Studio, Podcasts und Chaträume — ohne Anmeldung, ohne Karte und ohne Credit.',cta:'Sieh dir an, was alles enthalten ist',token:'KI-CHAT EINGESTELLT — ALLES ANDERE IST FÜR ALLE OFFEN'}
};

const STUDIO_COPY = {
  en:{eyebrow:'O2OL STUDIO SHOW',season:'Season 1 • Episode 1',title:'Who Should Apologize First?',body:'Watch Episode 1 — the O2OL Studio conversation that opened the season — and explore a real relationship question from more than one point of view.',watch:'Watch Episode 1'},
  es:{eyebrow:'O2OL STUDIO SHOW',season:'Temporada 1 • Episodio 1',title:'¿Quién debería disculparse primero?',body:'Mira el Episodio 1 — la conversación de O2OL Studio que abrió la temporada — y explora una pregunta real de relación desde más de un punto de vista.',watch:'Ver Episodio 1'},
  fr:{eyebrow:'O2OL STUDIO SHOW',season:'Saison 1 • Épisode 1',title:'Qui devrait s’excuser en premier ?',body:'Regardez l’Épisode 1 — la conversation O2OL Studio qui a ouvert la saison — et explorez une vraie question relationnelle sous plusieurs angles.',watch:'Voir l’Épisode 1'},
  it:{eyebrow:'O2OL STUDIO SHOW',season:'Stagione 1 • Episodio 1',title:'Chi dovrebbe scusarsi per primo?',body:'Guarda l’Episodio 1 — la conversazione di O2OL Studio che ha aperto la stagione — ed esplora una vera domanda relazionale da più punti di vista.',watch:'Guarda Episodio 1'},
  de:{eyebrow:'O2OL STUDIO SHOW',season:'Staffel 1 • Folge 1',title:'Wer sollte sich zuerst entschuldigen?',body:'Sieh dir Folge 1 an — das O2OL-Studio-Gespräch, das die Staffel eröffnete — und betrachte eine echte Beziehungsfrage aus mehreren Perspektiven.',watch:'Folge 1 Ansehen'}
};

// Both published O2OL Studio episodes are FREE DURING LAUNCH, with no account required.
const STUDIO_E2_COPY = {
  en:{eyebrow:'O2OL STUDIO SHOW',badge:'NEW EPISODE',season:'Season 1 • Episode 2',title:'Who Pays for the First Date?',body:'Watch the latest O2OL Studio conversation. No signup or Credit required.',watch:'Watch Episode 2',lockNote:'Watch anytime'},
  es:{eyebrow:'O2OL STUDIO SHOW',badge:'NUEVO EPISODIO',season:'Temporada 1 • Episodio 2',title:'¿Quién paga en la primera cita?',body:'Mira la última conversación de O2OL Studio. Sin registro ni Crédito.',watch:'Ver Episodio 2',lockNote:'Míralo cuando quieras'},
  fr:{eyebrow:'O2OL STUDIO SHOW',badge:'NOUVEL ÉPISODE',season:'Saison 1 • Épisode 2',title:'Qui paie au premier rendez-vous ?',body:'Regardez le dernier épisode O2OL Studio, sans inscription ni Crédit.',watch:'Voir l’Épisode 2',lockNote:'À voir à tout moment'},
  it:{eyebrow:'O2OL STUDIO SHOW',badge:'NUOVO EPISODIO',season:'Stagione 1 • Episodio 2',title:'Chi paga al primo appuntamento?',body:'Guarda l’ultimo episodio O2OL Studio, senza registrazione né Credito.',watch:'Guarda Episodio 2',lockNote:'Guarda quando vuoi'},
  de:{eyebrow:'O2OL STUDIO SHOW',badge:'NEUE FOLGE',season:'Staffel 1 • Folge 2',title:'Wer zahlt beim ersten Date?',body:'Sieh die neueste O2OL-Studio-Folge – ohne Anmeldung oder Credit.',watch:'Folge 2 ansehen',lockNote:'Jederzeit ansehen'}
};
const HOME_PROMO_TOOL_CODES = {
  MemoryLane:'memories_unlock',
  RelationshipGoals:'goals_unlock',
  RelationshipMilestones:'milestones_unlock'
};

const STUDIO_TABS_COPY = {
  en:{newEpisode:'New Episode',pastEpisodes:'Past Episodes'},
  es:{newEpisode:'Nuevo Episodio',pastEpisodes:'Episodios Anteriores'},
  fr:{newEpisode:'Nouvel Épisode',pastEpisodes:'Épisodes Précédents'},
  it:{newEpisode:'Nuovo Episodio',pastEpisodes:'Episodi Precedenti'},
  de:{newEpisode:'Neue Folge',pastEpisodes:'Frühere Folgen'}
};

const COPY = {
  en: {
    h1:'One2OneLove — All-Inclusive Relationship Platform', slogan:'We Start Where Dating Sites Stop.', mission:'One2OneLove is for everyone pursuing, building, and nurturing love—regardless of race, creed, color, gender, or sexual orientation.', support:'Whether you’re dating, committed, engaged, married, or simply trying to better understand love and relationships, One2OneLove brings together practical tools, community, conversation, and inspiration to help you connect, grow, and build healthier relationships.', langs:'Available in 5 Languages: English • Spanish • French • Italian • German', allInclusive:'ALL-INCLUSIVE RELATIONSHIP PLATFORM', inclusiveBody:'Every race, creed, color, gender, sexual orientation, culture, and background is welcome here. One2OneLove is built to support people pursuing, building, and nurturing healthy love and relationships.', forEveryone:'For Everyone', forEveryoneBody:'LGBTQ+, interfaith, interracial, and relationships across cultures and backgrounds are welcomed and respected.', practical:'Practical Relationship Tools', practicalBody:'Use launch-ready tools designed to support communication, connection, reflection, memories, goals, and meaningful time together.', respectful:'Respectful Community', respectfulBody:'A welcoming space where people can discuss love and relationships without discrimination or judgment.', notDating:'THIS IS NOT A DATING SITE', notDatingBody:'One2OneLove does not match users for dates. It supports people as they pursue, build, understand, and nurture love and relationships.', tools:'Tools for Every Stage of Love', toolsBody:'Whether you’re pursuing love, dating, committed, engaged, married, or focused on strengthening a relationship, One2OneLove brings practical relationship tools and community together in one place.', toolLabels:{ loveNotes:'Love Notes', loveLanguage:'Love Language', dateIdeas:'Date Ideas', memoryLane:'Memory Lane', relationshipSupport:'Relationship Support', relationshipGoals:'Relationship Goals', lgbtqSupport:'LGBTQ+ Support', milestones:'Milestones', communicationPractice:'Communication Practice', chatRoom:'Chat Room', relationshipGames:'Relationship Games', professionals:'Therapists / Professionals' }, onboarding:'NOW ON-BOARDING', loveNotes:'Love Notes', loveNotesBody:'Create and share personalized love notes that help you express appreciation, affection, encouragement, and meaningful thoughts.',
    podcast:'Podcast', stats:{ loveNotesCreated:'Love Notes Created', happyCouples:'Happy Couples', mostWeek:'Most Notes (Week)', mostMonth:'Most Notes (Month)', mostYear:'Most Notes (Year)' }
  },
  es: {
    h1:'One2OneLove — Plataforma de Relaciones para Todos', slogan:'Comenzamos Donde Terminan los Sitios de Citas.', mission:'One2OneLove es para todas las personas que buscan, construyen y nutren el amor, sin importar raza, credo, color, género u orientación sexual.', support:'Ya sea que estés saliendo, comprometido, casado o simplemente tratando de comprender mejor el amor y las relaciones, One2OneLove reúne herramientas prácticas, comunidad, conversación e inspiración.', langs:'Disponible en 5 idiomas: Inglés • Español • Francés • Italiano • Alemán', allInclusive:'PLATAFORMA DE RELACIONES PARA TODOS', inclusiveBody:'Todas las razas, credos, colores, géneros, orientaciones sexuales, culturas y orígenes son bienvenidos aquí.', forEveryone:'Para Todos', forEveryoneBody:'LGBTQ+, interreligiosas, interraciales y relaciones entre culturas y orígenes son bienvenidas y respetadas.', practical:'Herramientas Prácticas', practicalBody:'Herramientas para comunicación, conexión, reflexión, recuerdos, metas y tiempo significativo juntos.', respectful:'Comunidad Respetuosa', respectfulBody:'Un espacio acogedor para hablar de amor y relaciones sin discriminación ni juicio.', notDating:'ESTO NO ES UN SITIO DE CITAS', notDatingBody:'One2OneLove no empareja usuarios para citas. Apoya a las personas mientras buscan, construyen, comprenden y nutren el amor.', tools:'Herramientas para Cada Etapa del Amor', toolsBody:'One2OneLove reúne herramientas prácticas y comunidad para cada etapa de una relación.', toolLabels:{ loveNotes:'Notas de Amor', loveLanguage:'Lenguaje del Amor', dateIdeas:'Ideas para Citas', memoryLane:'Recuerdos', relationshipSupport:'Apoyo para Relaciones', relationshipGoals:'Metas de Relación', lgbtqSupport:'Apoyo LGBTQ+', milestones:'Hitos', communicationPractice:'Práctica de Comunicación', chatRoom:'Sala de Chat', relationshipGames:'Juegos de Relaciones', professionals:'Terapeutas / Profesionales' }, onboarding:'AHORA INCORPORANDO', loveNotes:'Notas de Amor', loveNotesBody:'Crea y comparte notas personalizadas para expresar aprecio, afecto, ánimo y pensamientos significativos.',
    podcast:'Pódcast', stats:{ loveNotesCreated:'Notas de Amor Creadas', happyCouples:'Parejas Felices', mostWeek:'Más Notas (Semana)', mostMonth:'Más Notas (Mes)', mostYear:'Más Notas (Año)' }
  },
  fr: {
    h1:'One2OneLove — Plateforme Relationnelle Inclusive', slogan:'Nous Commençons Là Où les Sites de Rencontres S’Arrêtent.', mission:'One2OneLove s’adresse à toute personne qui recherche, construit et nourrit l’amour, sans distinction de race, croyance, couleur, genre ou orientation sexuelle.', support:'Que vous soyez en couple, fiancé, marié ou que vous cherchiez simplement à mieux comprendre l’amour et les relations, One2OneLove réunit outils pratiques, communauté, conversation et inspiration.', langs:'Disponible en 5 langues : Anglais • Espagnol • Français • Italien • Allemand', allInclusive:'PLATEFORME RELATIONNELLE INCLUSIVE', inclusiveBody:'Toutes les races, croyances, couleurs, genres, orientations sexuelles, cultures et origines sont les bienvenus.', forEveryone:'Pour Tous', forEveryoneBody:'Les relations LGBTQ+, interreligieuses, interraciales et interculturelles sont accueillies et respectées.', practical:'Outils Relationnels Pratiques', practicalBody:'Des outils pour la communication, la connexion, la réflexion, les souvenirs, les objectifs et le temps partagé.', respectful:'Communauté Respectueuse', respectfulBody:'Un espace accueillant pour parler d’amour et de relations sans discrimination ni jugement.', notDating:'CE N’EST PAS UN SITE DE RENCONTRES', notDatingBody:'One2OneLove ne met pas les utilisateurs en relation pour des rendez-vous. Il soutient les personnes dans leur parcours relationnel.', tools:'Des Outils pour Chaque Étape de l’Amour', toolsBody:'One2OneLove réunit outils pratiques et communauté pour chaque étape d’une relation.', toolLabels:{ loveNotes:'Notes d’Amour', loveLanguage:'Langage de l’Amour', dateIdeas:'Idées de Rendez-vous', memoryLane:'Souvenirs', relationshipSupport:'Soutien Relationnel', relationshipGoals:'Objectifs Relationnels', lgbtqSupport:'Soutien LGBTQ+', milestones:'Étapes Importantes', communicationPractice:'Pratique de la Communication', chatRoom:'Salon de Discussion', relationshipGames:'Jeux Relationnels', professionals:'Thérapeutes / Professionnels' }, onboarding:'RECRUTEMENT EN COURS', loveNotes:'Notes d’Amour', loveNotesBody:'Créez et partagez des notes personnalisées pour exprimer appréciation, affection, encouragement et pensées significatives.',
    podcast:'Podcast', stats:{ loveNotesCreated:"Notes d’Amour Créées", happyCouples:'Couples Heureux', mostWeek:'Plus de Notes (Semaine)', mostMonth:'Plus de Notes (Mois)', mostYear:'Plus de Notes (Année)' }
  },
  it: {
    h1:'One2OneLove — Piattaforma Relazionale Inclusiva', slogan:'Iniziamo Dove i Siti di Incontri Si Fermano.', mission:'One2OneLove è per chiunque cerchi, costruisca e coltivi l’amore, indipendentemente da razza, credo, colore, genere o orientamento sessuale.', support:'Che tu stia frequentando qualcuno, sia impegnato, fidanzato, sposato o voglia semplicemente capire meglio l’amore e le relazioni, One2OneLove riunisce strumenti pratici, comunità, conversazione e ispirazione.', langs:'Disponibile in 5 lingue: Inglese • Spagnolo • Francese • Italiano • Tedesco', allInclusive:'PIATTAFORMA RELAZIONALE INCLUSIVA', inclusiveBody:'Ogni razza, credo, colore, genere, orientamento sessuale, cultura e provenienza è benvenuto qui.', forEveryone:'Per Tutti', forEveryoneBody:'Le relazioni LGBTQ+, interreligiose, interrazziali e interculturali sono accolte e rispettate.', practical:'Strumenti Relazionali Pratici', practicalBody:'Strumenti per comunicazione, connessione, riflessione, ricordi, obiettivi e tempo significativo insieme.', respectful:'Comunità Rispettosa', respectfulBody:'Uno spazio accogliente per parlare di amore e relazioni senza discriminazione o giudizio.', notDating:'QUESTO NON È UN SITO DI INCONTRI', notDatingBody:'One2OneLove non abbina utenti per appuntamenti. Supporta le persone mentre cercano, costruiscono, comprendono e coltivano l’amore.', tools:'Strumenti per Ogni Fase dell’Amore', toolsBody:'One2OneLove riunisce strumenti pratici e comunità per ogni fase di una relazione.', toolLabels:{ loveNotes:'Note d’Amore', loveLanguage:'Linguaggio dell’Amore', dateIdeas:'Idee per Appuntamenti', memoryLane:'Ricordi', relationshipSupport:'Supporto Relazionale', relationshipGoals:'Obiettivi di Coppia', lgbtqSupport:'Supporto LGBTQ+', milestones:'Traguardi', communicationPractice:'Pratica di Comunicazione', chatRoom:'Chat', relationshipGames:'Giochi Relazionali', professionals:'Terapeuti / Professionisti' }, onboarding:'ORA IN INSERIMENTO', loveNotes:'Note d’Amore', loveNotesBody:'Crea e condividi note personalizzate per esprimere apprezzamento, affetto, incoraggiamento e pensieri significativi.',
    podcast:'Podcast', stats:{ loveNotesCreated:"Note d’Amore Create", happyCouples:'Coppie Felici', mostWeek:'Più Note (Settimana)', mostMonth:'Più Note (Mese)', mostYear:'Più Note (Anno)' }
  },
  de: {
    h1:'One2OneLove — Inklusive Beziehungsplattform', slogan:'Wir Beginnen, Wo Dating-Seiten Aufhören.', mission:'One2OneLove ist für alle, die Liebe suchen, aufbauen und pflegen – unabhängig von Herkunft, Glauben, Hautfarbe, Geschlecht oder sexueller Orientierung.', support:'Ob Sie daten, in einer festen Beziehung, verlobt oder verheiratet sind oder Liebe und Beziehungen besser verstehen möchten: One2OneLove verbindet praktische Werkzeuge, Community, Gespräche und Inspiration.', langs:'Verfügbar in 5 Sprachen: Englisch • Spanisch • Französisch • Italienisch • Deutsch', allInclusive:'INKLUSIVE BEZIEHUNGSPLATTFORM', inclusiveBody:'Jede Herkunft, jeder Glaube, jede Hautfarbe, jedes Geschlecht, jede sexuelle Orientierung, Kultur und Lebensgeschichte ist willkommen.', forEveryone:'Für Alle', forEveryoneBody:'LGBTQ+, interreligiöse, interkulturelle und gemischte Beziehungen sind willkommen und respektiert.', practical:'Praktische Beziehungstools', practicalBody:'Werkzeuge für Kommunikation, Verbindung, Reflexion, Erinnerungen, Ziele und gemeinsame Zeit.', respectful:'Respektvolle Community', respectfulBody:'Ein einladender Raum für Gespräche über Liebe und Beziehungen ohne Diskriminierung oder Verurteilung.', notDating:'DIES IST KEINE DATING-SEITE', notDatingBody:'One2OneLove vermittelt keine Dates. Es unterstützt Menschen dabei, Liebe und Beziehungen zu suchen, aufzubauen, zu verstehen und zu pflegen.', tools:'Tools für Jede Phase der Liebe', toolsBody:'One2OneLove verbindet praktische Beziehungstools und Community an einem Ort.', toolLabels:{ loveNotes:'Liebesbotschaften', loveLanguage:'Liebessprache', dateIdeas:'Date-Ideen', memoryLane:'Erinnerungen', relationshipSupport:'Beziehungsunterstützung', relationshipGoals:'Beziehungsziele', lgbtqSupport:'LGBTQ+ Unterstützung', milestones:'Meilensteine', communicationPractice:'Kommunikationstraining', chatRoom:'Chatraum', relationshipGames:'Beziehungsspiele', professionals:'Therapeuten / Fachkräfte' }, onboarding:'JETZT IN AUFNAHME', loveNotes:'Liebesbotschaften', loveNotesBody:'Erstellen und teilen Sie persönliche Liebesbotschaften für Wertschätzung, Zuneigung, Ermutigung und bedeutungsvolle Gedanken.',
    podcast:'Podcast', stats:{ loveNotesCreated:'Erstellte Liebesbotschaften', happyCouples:'Glückliche Paare', mostWeek:'Meiste Nachrichten (Woche)', mostMonth:'Meiste Nachrichten (Monat)', mostYear:'Meiste Nachrichten (Jahr)' }
  }
};

const TOOLS = [
  ['🤝','relationshipSupport','CoupleSupport','from-sky-600 to-blue-700','free'],
  ['🌈','lgbtqSupport','LGBTQSupport','from-fuchsia-600 to-purple-700','free'],
  ['🗣','communicationPractice','CommunicationPractice','from-teal-600 to-emerald-700','free'],
  ['💬','chatRoom','Chat','from-blue-600 to-indigo-700','free'],
  ['🩺','professionals','Professionals','from-purple-600 to-indigo-700','free'],
  ['💗','loveNotes','LoveNotes','from-rose-500 to-pink-600','mixed'],
  ['💬','loveLanguage','LoveLanguageQuiz','from-violet-600 to-purple-600','mixed'],
  ['🗓️','dateIdeas','DateIdeas','from-cyan-500 to-blue-600','mixed'],
  ['📷','memoryLane','MemoryLane','from-indigo-600 to-violet-700','locked'],
  ['🎯','relationshipGoals','RelationshipGoals','from-amber-500 to-yellow-600','locked'],
  ['💗','milestones','RelationshipMilestones','from-pink-600 to-fuchsia-700','locked'],
  ['🎮','relationshipGames','CooperativeGames','from-emerald-600 to-teal-700','free'],
];

export default function Home() {
  const navigate = useNavigate();
  const { currentLanguage } = useLanguage();
  const gamesCopy = GAMES_SHOWCASE_COPY[currentLanguage] || GAMES_SHOWCASE_COPY.en;
  const wwsy = WWSY_COPY[currentLanguage] || WWSY_COPY.en;
  const wwsyTeaser = WWSY_TEASER_COPY[currentLanguage] || WWSY_TEASER_COPY.en;
  // The teaser's current question — the same first question a fresh
  // visitor meets in the game, from the same endpoint the game uses.
  const [teaserQuestion, setTeaserQuestion] = useState(null);
  useEffect(() => {
    let active = true;
    apiRequest('/api/world-what-say-you/questions?limit=200')
      .then(payload => { if (active) setTeaserQuestion(payload?.questions?.[0] || null); })
      .catch(() => {});
    return () => { active = false; };
  }, []);
  // Site intro: honor reduced-motion — the poster (the settled
  // wordmark frame) stands still instead of autoplaying. Also probe
  // VP9-alpha support: browsers without it (Safari) would render
  // the keyed WebM's transparent areas as a black box — the exact
  // thing the owner ordered removed — so they are switched to the
  // MP4 under a screen blend, which drops the black identically.
  const introRef = useRef(null);
  useEffect(() => {
    const media = introRef.current;
    if (!media) return;
    const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) {
      media.removeAttribute('autoplay');
      try { media.pause(); } catch { /* not playing */ }
    }
    let cancelled = false;
    const applyBlendFallback = () => {
      const webmSource = media.querySelector('source[type="video/webm"]');
      if (webmSource) webmSource.remove();
      media.style.mixBlendMode = 'screen';
      try { media.load(); } catch { /* not ready */ }
      if (!reduceMotion) {
        try { const p = media.play(); if (p) p.catch(() => {}); } catch { /* autoplay refused */ }
      }
    };
    const probe = document.createElement('video');
    probe.muted = true;
    probe.playsInline = true;
    probe.src = INTRO_ALPHA_PROBE;
    probe.addEventListener('loadeddata', () => {
      if (cancelled) return;
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 8;
        canvas.height = 8;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(probe, 0, 0);
        // The probe's left half is fully transparent: a browser
        // with real WebM alpha reports alpha 0 there; one without
        // reports the opaque white it rendered instead.
        if (ctx.getImageData(1, 4, 1, 1).data[3] >= 128) applyBlendFallback();
      } catch { applyBlendFallback(); }
    });
    probe.addEventListener('error', () => { if (!cancelled) applyBlendFallback(); });
    return () => { cancelled = true; };
  }, []);
  const { isAuthenticated } = useAuth();
  const t = COPY[currentLanguage] || COPY.en;
  const studio = STUDIO_COPY[currentLanguage] || STUDIO_COPY.en;
  const studioE2 = STUDIO_E2_COPY[currentLanguage] || STUDIO_E2_COPY.en;
  const studioTabs = STUDIO_TABS_COPY[currentLanguage] || STUDIO_TABS_COPY.en;
  const [studioTab, setStudioTab] = useState('new');
  const amora = AMORA_COPY[currentLanguage] || AMORA_COPY.en;
  const [selectedTool, setSelectedTool] = useState(0);
  const toolIsFree = (page,status) => status === 'free' || isO2OLPromoFreeFeature(HOME_PROMO_TOOL_CODES[page]);
  const [publicStats, setPublicStats] = useState(null);
  const go = page => navigate(createPageUrl(page));

  useEffect(() => {
    let active = true;
    fetch('/api/public-stats', { credentials:'same-origin', headers:{ accept:'application/json' } })
      .then(response => response.ok ? response.json() : null)
      .then(payload => { if (active && payload?.ok) setPublicStats(payload); })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const heroStats = [
    { value: Number(publicStats?.notesCreated || 0), label: t.stats.loveNotesCreated, white:true },
    { value: Number(publicStats?.happyCouples || 0), label: t.stats.happyCouples, white:true, accent:'purple' },
    { value: Number(publicStats?.mostNotesWeek || 0), label: t.stats.mostWeek, tone:'orange', trophy:true },
    { value: Number(publicStats?.mostNotesMonth || 0), label: t.stats.mostMonth, tone:'blue', trophy:true },
    { value: Number(publicStats?.mostNotesYear || 0), label: t.stats.mostYear, tone:'green', trophy:true },
  ].filter(item => item.value > 0);
  const showHeroStats = publicStats?.hasDisplayableData === true && heroStats.length > 0;

  return (
    <div className="min-h-screen overflow-x-hidden bg-white text-slate-950">
      {/* Site intro (owner, 2026-12-17): his logo animation opens
          the Home page. The band carries the header's own blue
          gradient and the animation is keyed transparent (alpha
          WebM; screen-blend MP4 fallback — see the probe above),
          so the chrome heart-tree and wordmark play directly on
          the blue with NO black box, band, or backdrop (owner's
          no-black order, 2026-12-17). The band is exactly as tall
          as the 16:9 video and carries nothing else. Muted
          autoplay (the file has no audio track), plays ONCE, no
          loop, no controls, and settles on the wordmark — the
          poster is that same keyed final frame, so the band reads
          as a clean logo lockup before and after the play. */}
      <section className="bg-gradient-to-r from-cyan-400 via-sky-400 to-blue-500" aria-label="One2OneLove logo animation">
        <video
          ref={introRef}
          className="mx-auto block aspect-video w-full max-w-[900px]"
          autoPlay
          muted
          playsInline
          preload="auto"
          poster={INTRO_VIDEO_POSTER}
          aria-label="One2OneLove — Love. Grow. Evolve Together."
        >
          <source src={INTRO_VIDEO_WEBM} type="video/webm" />
          <source src={INTRO_VIDEO_MP4} type="video/mp4" />
        </video>
      </section>

      {/* Home top order (owner directive, 2026-12-16): the hero
          heading greets people first. Under it sits only the World
          What Say You teaser card — the showcase banner and the
          playable voting panel that used to live here were removed
          on the owner's orders the same day. The old Click-to-Vote
          card used to render inside the site header and filled the
          whole first phone screen; it no longer sits in this area
          at all. */}
      <section className="relative flex min-h-[900px] items-end justify-center bg-slate-900 bg-cover bg-center" style={{backgroundImage:`url(${HERO})`}}>
        <div className="absolute inset-0 bg-black/10"/>
        <div className="relative z-10 mx-auto w-full max-w-[1400px] px-3 pb-8 pt-8 text-center text-white sm:px-5">
          <h1 className="text-4xl font-black leading-tight drop-shadow md:text-5xl lg:text-6xl">{t.h1}</h1>
          <div className="mt-2 text-3xl font-black italic text-yellow-300 drop-shadow md:text-4xl">{t.slogan}</div>
          <p className="mx-auto mt-8 w-full text-xl font-extrabold leading-snug drop-shadow md:text-2xl">{t.mission}</p>
          <p className="mx-auto mt-5 w-full text-lg leading-relaxed drop-shadow md:text-xl">{t.support}</p>
          <p className="mt-7 text-xl font-black text-yellow-300 drop-shadow md:text-2xl">{t.langs}</p>

          {/* Hero carries NO Browse button (owner directive,
              2026-12-16): "Browse all feature titles & categories"
              moved to the dropdown menu in Layout (t.nav.browseCatalog
              → /Catalog). */}
          {/* Hero button set (owner directives, 2026-12-16): COMPACT —
              buttons sized to their labels, tight padding and gaps,
              the set only as wide as it needs to be (label text size
              unchanged). Fifth button "Games" sits under the 2x2 as a
              block-level w-full button inside the same w-fit wrapper,
              so it is EXACTLY the width of the button block above it
              — no overhang on either side (owner annotation,
              2026-12-16) — and goes to the site's Games page,
              /CooperativeGames. */}
          <div className="mx-auto mt-7 w-fit max-w-full">
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              <button data-analytics-id="home-hero-love-language" data-analytics-destination="/LoveLanguageQuiz" onClick={() => go('LoveLanguageQuiz')} className="rounded-2xl bg-pink-500 px-4 py-1 text-[1.375rem]/[1.925rem] font-extrabold shadow-xl hover:bg-pink-600">♡ {t.toolLabels.loveLanguage}</button>
              <button data-analytics-id="home-hero-love-notes" data-analytics-destination="/LoveNotes" onClick={() => go('LoveNotes')} className="rounded-2xl bg-white px-4 py-1 text-[1.375rem]/[1.925rem] font-extrabold text-pink-600 shadow-xl hover:bg-slate-50">♡ {t.toolLabels.loveNotes}</button>
              <button data-analytics-id="home-hero-podcasts" data-analytics-destination="/PodcastsSupport" onClick={() => go('PodcastsSupport')} className="rounded-2xl bg-orange-500 px-4 py-1 text-[1.375rem]/[1.925rem] font-extrabold shadow-xl hover:bg-orange-600">🎙 {t.podcast}</button>
              <button data-analytics-id="home-hero-date-ideas" data-analytics-destination="/DateIdeas" onClick={() => go('DateIdeas')} className="rounded-2xl bg-teal-600 px-4 py-1 text-[1.375rem]/[1.925rem] font-extrabold shadow-xl hover:bg-teal-700">▣ {t.toolLabels.dateIdeas}</button>
            </div>
            <button data-analytics-id="home-hero-games" data-analytics-destination="/CooperativeGames" onClick={() => go('CooperativeGames')} className="mt-2 block w-full rounded-2xl bg-purple-600 px-4 py-1 text-[1.375rem]/[1.925rem] font-extrabold shadow-xl hover:bg-purple-700">🎮 {gamesCopy.heading}</button>
          </div>

          {showHeroStats && (
            <div className="mt-16 flex flex-wrap justify-center gap-2 text-slate-900">
              {heroStats.map((item) => (
                <Stat key={item.label} value={item.value.toLocaleString()} label={item.label} white={item.white} accent={item.accent} tone={item.tone} trophy={item.trophy} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* World What Say You TEASER card (owner refinement,
          2026-12-16, refining the 3:30 PM removal order): the Games
          showcase banner/grid and the playable voting panel are OFF
          Home for good — but his World What Say You CARD stays, as a
          teaser: his artwork (whole, uncropped), the current
          question, and two small YES/NO tabs. NOBODY PLAYS on the
          home screen (owner, verbatim: "They should not be playing
          the game on the home screen") — the tabs are links INTO
          /WorldWhatSayYou, where the vote actually happens, "that
          way they get to see other games that are in there." No
          in-place voting, no results, no playable panel. Moderate,
          content-fitted size: art beside the question on desktop,
          stacked on phone, capped width either way — no giant box.
          The games themselves are untouched on the Games page and
          their own pages. */}
      <section className="mx-auto w-full max-w-[1400px] px-3 pb-10 pt-4 sm:px-5" aria-label="World What Say You">
        <div className="mx-auto flex w-full max-w-[420px] flex-col overflow-hidden rounded-3xl border-2 border-amber-300/80 bg-[#081a3d] shadow-md sm:max-w-3xl sm:flex-row">
          <Link to="/WorldWhatSayYou" aria-label="World What Say You" className="block shrink-0 sm:w-64">
            <img src="/game-cards/card-world-what-say-you.jpg" alt="World What Say You" loading="lazy" className="block h-auto w-full" />
          </Link>
          <div className="flex flex-1 flex-col justify-center p-4 sm:p-5">
            <div className="text-xs font-black uppercase tracking-[.2em] text-[#f5c542]">{wwsy.chooseOne}</div>
            {teaserQuestion && (
              <p className="mt-2 text-xl font-black leading-tight text-white sm:text-2xl">{teaserQuestion.question}</p>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Link to="/WorldWhatSayYou" className="inline-flex items-center gap-1.5 rounded-full border-2 border-emerald-200 bg-emerald-50 px-4 py-1.5 text-base font-black text-emerald-700 transition hover:border-emerald-400">
                <Check className="h-4 w-4" /> {wwsy.yes}
              </Link>
              <Link to="/WorldWhatSayYou" className="inline-flex items-center gap-1.5 rounded-full border-2 border-red-200 bg-red-50 px-4 py-1.5 text-base font-black text-red-700 transition hover:border-red-400">
                <X className="h-4 w-4" /> {wwsy.no}
              </Link>
            </div>
            <p className="mt-3 text-xs font-semibold text-slate-300">{wwsyTeaser.hint}</p>
          </div>
        </div>
      </section>

      {/* Founding Member Giveaway strip RETIRED 2026-11-25 (owner ruling:
          "no credit prizes or offers"). The strip component and its copy
          are kept, unimported, in
          src/components/launch/FoundingGiveawayStrip.jsx for possible
          future re-activation; /api/founding-perks/* answers 410. */}
      <section className="bg-gradient-to-r from-purple-600 via-fuchsia-600 to-rose-600 py-7 text-white">
        <div className="mx-auto w-full max-w-[1400px] px-3 sm:px-5">
          <h2 className="text-center text-3xl font-black md:text-4xl">🌍 {t.allInclusive} 🌍</h2>
          <p className="mx-auto mt-3 w-full text-center text-lg md:text-xl">{t.inclusiveBody}</p>
          <div className="mt-7 grid items-start gap-5 md:grid-cols-3">
            <Info icon="🌐" title={t.forEveryone} body={t.forEveryoneBody}/>
            <Info icon="♥" title={t.practical} body={t.practicalBody}/>
            <Info icon="♡" title={t.respectful} body={t.respectfulBody}/>
          </div>
          <div className="mt-4 rounded-2xl border-2 border-yellow-400 bg-white/5 px-5 py-3 text-center"><div className="text-xl font-black">⚠️ {t.notDating} ⚠️</div><div className="mt-1 text-sm md:text-base">{t.notDatingBody}</div></div>
        </div>
      </section>

      <section id="open-house-tools" className="scroll-mt-24 bg-white py-8">
        <div className="mx-auto w-full max-w-[1400px] px-3 sm:px-5">
          <h2 className="text-center text-5xl font-black tracking-tight md:text-6xl">{t.tools}</h2>
          <p className="mx-auto mt-3 w-full text-center text-lg text-slate-600 md:text-xl">{t.toolsBody}</p>
          <button type="button" data-feature-status="mixed" onClick={() => go('Amora')} className="group relative mx-auto mt-8 grid w-full overflow-hidden rounded-3xl border border-rose-200 bg-gradient-to-r from-rose-50 via-white to-purple-50 text-left shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl sm:grid-cols-[190px_1fr]">
            <div className="flex items-center justify-center bg-[#16070f] p-3">
              <img loading="lazy" decoding="async" src="/assets/amora-relationship-coach-official.webp" alt="Amora — One2OneLove Relationship Coach" className="h-auto w-full max-w-[150px] rounded-2xl shadow-lg" />
            </div>
            <div className="flex flex-col justify-center p-5 sm:p-6">
              <div className="text-xs font-black uppercase tracking-[.2em] text-rose-600">{amora.eyebrow}</div>
              <h3 className="mt-2 text-3xl font-black text-slate-950">{amora.title}</h3>
              <p className="mt-3 max-w-[1400px] text-base leading-7 text-slate-600">{amora.body}</p>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <span className="rounded-full bg-gradient-to-r from-rose-500 to-fuchsia-600 px-5 py-2.5 text-sm font-black text-white shadow-md">{amora.cta}</span>
                <span className="text-xs font-black uppercase tracking-wide text-emerald-700">{amora.token}</span>
              </div>
            </div>
          </button>
          {/* items-start (owner no-wasted-space pass, 2026-12-16):
              each tool button takes its OWN height — a two-line label
              ("Therapists / Professionals") no longer stretches every
              button in its row to ~75px. */}
          <div className="mt-8 grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {TOOLS.map(([icon,labelKey,page,gradient,status],index) => (
              <button key={page} data-feature-status={toolIsFree(page,status) ? 'free' : status} data-analytics-id={`home-tool-${String(page).toLowerCase()}`} data-analytics-destination={`/${page}`} onClick={() => { setSelectedTool(index); go(page); }} className={`relative rounded-2xl bg-gradient-to-r ${gradient} px-5 py-3 text-xl font-extrabold text-white shadow-lg transition-transform hover:scale-[1.02] ${index===selectedTool?'ring-4 ring-rose-400 ring-offset-2':''}`}>
                {status === 'locked' && !toolIsFree(page,status) && <span aria-label="Locked" className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-amber-300 text-sm text-amber-950 shadow">🔒</span>}
                <span>{icon} {(t.toolLabels[labelKey] || COPY.en.toolLabels[labelKey])}</span>
              </button>
            ))}
          </div>
          <div className="mt-12 rounded-3xl border border-blue-200 bg-gradient-to-r from-blue-50 to-purple-50 px-7 py-5 shadow-sm"><h3 className="text-3xl font-black">{t.loveNotes}</h3><p className="mt-3 text-xl leading-relaxed">{t.loveNotesBody}</p></div>
          <div className="mt-10 flex items-center justify-center gap-2" role="tablist" aria-label="O2OL Studio episodes">
            {/* Owner color rule (2026-10-10): every NEW EPISODE element wears
                the same fuchsia-to-blue gradient; the Past Episodes tab is
                yellow. Active state is shown by ring + shadow so the colors
                never swap. */}
            <button type="button" role="tab" aria-selected={studioTab==='new'} onClick={() => setStudioTab('new')} className={`rounded-full bg-gradient-to-r from-fuchsia-500 to-blue-600 px-5 py-2.5 text-sm font-black text-white shadow transition hover:brightness-110 ${studioTab==='new' ? 'shadow-lg ring-2 ring-fuchsia-300' : 'opacity-80'}`}>{studioTabs.newEpisode}</button>
            <button type="button" role="tab" aria-selected={studioTab==='past'} onClick={() => setStudioTab('past')} className={`rounded-full bg-amber-300 px-5 py-2.5 text-sm font-black text-amber-950 shadow transition hover:brightness-105 ${studioTab==='past' ? 'shadow-lg ring-2 ring-amber-500' : 'opacity-80'}`}>{studioTabs.pastEpisodes}</button>
          </div>
          {studioTab === 'new' ? (
          <div className="mt-6 w-full overflow-hidden rounded-3xl border border-fuchsia-300/35 bg-slate-950 text-white shadow-2xl">
            {/* Height is content-driven (owner no-wasted-space pass,
                2026-12-16): the old aspect-[16/9] box left ~150px empty
                above and ~200px below the centered badge/title content
                at desktop width. The panel now fits its content with
                normal py-8 padding; because height comes from the
                content itself, the stacked badge can never be clipped
                by the box (the 2026-10-31 concern) on narrow screens. */}
            <div className="relative flex w-full flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-fuchsia-950 px-6 py-8 text-center">
              <span className="rounded-full bg-gradient-to-r from-fuchsia-500 to-blue-600 px-3.5 py-1.5 text-[0.68rem] font-black uppercase tracking-[0.18em] text-white shadow-lg sm:text-xs">{studioE2.badge}</span>
              <div className="mt-4 text-[0.7rem] font-black uppercase tracking-[0.22em] text-cyan-200 sm:text-sm">{studioE2.season}</div>
              <div className="mt-3 max-w-[1400px] text-3xl font-black leading-tight sm:text-5xl lg:text-6xl">{studioE2.title}</div>
              <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-xs font-black uppercase tracking-wide text-white/90 sm:text-sm">{studioE2.lockNote}</div>
            </div>
            <div className="bg-gradient-to-r from-slate-950 via-indigo-950 to-slate-950 px-5 py-4 sm:px-7 sm:py-5 lg:px-9 lg:py-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex rounded-full bg-gradient-to-r from-cyan-500 to-blue-600 px-3 py-1.5 text-[0.62rem] font-black uppercase tracking-[0.18em] shadow-lg sm:text-[0.68rem]">{studioE2.eyebrow}</span>
                    <span className="text-[0.64rem] font-black uppercase tracking-[0.16em] text-cyan-200 sm:text-xs">{studioE2.season}</span>
                  </div>
                  <div className="mt-2 text-xl font-black leading-tight sm:text-2xl lg:text-3xl">{studioE2.title}</div>
                  <p className="mt-1.5 hidden max-w-[1400px] text-sm leading-5 text-white/80 md:block">{studioE2.body}</p>
                </div>
                <button
                  type="button"
                  data-analytics-id="home-studio-feature-e2"
                  data-analytics-destination="/O2OLStudio?episode=season-1-episode-2"
                  onClick={()=>navigate('/O2OLStudio?episode=season-1-episode-2')}
                  aria-label={`${studioE2.watch}: ${studioE2.title}`}
                  className="inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-full bg-gradient-to-r from-fuchsia-500 to-blue-600 px-4 py-2 text-xs font-black text-white shadow-lg transition hover:brightness-110 sm:self-auto sm:px-5 sm:py-2.5 sm:text-sm"
                >
                  {studioE2.watch}<span aria-hidden="true">▶</span>
                </button>
              </div>
            </div>
          </div>
          ) : (
          <div className="mt-6 w-full overflow-hidden rounded-3xl border border-fuchsia-300/35 bg-slate-950 text-white shadow-2xl">
            {/* Guest placeholder is CONTENT-height (owner
                no-wasted-space pass, 2026-12-16): it used to sit
                centered inside an aspect-[16/9] box, reading as a
                ~520px panel with the content floating mid-panel at
                narrower widths. The 16/9 frame now wraps only the
                actual video, where the shape belongs. */}
            {!isAuthenticated ? <button type="button" onClick={() => navigate(isGuestBrowseEnabled()?'/O2OLStudio?episode=season-1-episode-1':'/Catalog?feature=studio')} className="flex w-full flex-col items-center justify-center gap-4 bg-gradient-to-br from-indigo-950 via-violet-900 to-fuchsia-950 px-6 py-10 text-center font-black text-white"><span className="text-5xl">🎬</span><span className="text-xl sm:text-3xl">{studio.title}</span><span className="rounded-full bg-fuchsia-600 px-5 py-3 text-sm">Browse Studio Episodes</span></button> : <div className="aspect-[16/9] w-full overflow-hidden bg-black"><StudioVideo
                data-home-studio-video="season-1-episode-1"
                aria-label="O2OL Studio Season 1 Episode 1 — Who Should Apologize First?"
                className="h-full w-full bg-black object-contain"
                controls
                playsInline
                preload="none"
                src={`${STUDIO_VIDEO}#t=0.1`}
              >
                Your browser does not support HTML5 video.
              </StudioVideo></div>}
            <div className="bg-gradient-to-r from-slate-950 via-indigo-950 to-slate-950 px-5 py-4 sm:px-7 sm:py-5 lg:px-9 lg:py-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex rounded-full bg-gradient-to-r from-cyan-500 to-blue-600 px-3 py-1.5 text-[0.62rem] font-black uppercase tracking-[0.18em] shadow-lg sm:text-[0.68rem]">{studio.eyebrow}</span>
                    <span className="text-[0.64rem] font-black uppercase tracking-[0.16em] text-cyan-200 sm:text-xs">{studio.season}</span>
                  </div>
                  <div className="mt-2 text-xl font-black leading-tight sm:text-2xl lg:text-3xl">{studio.title}</div>
                  <p className="mt-1.5 hidden max-w-[1400px] text-sm leading-5 text-white/80 md:block">{studio.body}</p>
                </div>
                <button
                  type="button"
                  data-analytics-id="home-studio-feature"
                  data-analytics-destination="/O2OLStudio?episode=season-1-episode-1"
                  onClick={()=>navigate('/O2OLStudio?episode=season-1-episode-1')}
                  aria-label={`${studio.watch}: ${studio.title}`}
                  className="inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-full bg-gradient-to-r from-fuchsia-500 to-blue-600 px-4 py-2 text-xs font-black text-white shadow-lg transition hover:brightness-110 sm:self-auto sm:px-5 sm:py-2.5 sm:text-sm"
                >
                  {studio.watch}<span aria-hidden="true">▶</span>
                </button>
              </div>
            </div>
          </div>
          )}
        </div>
      </section>
    </div>
  );
}

function Stat({value,label,white,tone,trophy,accent}) {
  const tones = {orange:'from-yellow-400 to-orange-500',blue:'from-blue-500 to-cyan-500',green:'from-green-500 to-emerald-500'};
  return <div className={`${white?'bg-white':'bg-gradient-to-br '+tones[tone]+' text-white'} rounded-xl px-4 py-2 min-w-[120px] shadow-lg`}><div className={`font-black text-xl ${white ? (accent==='purple'?'text-purple-600':'text-pink-600') : ''}`}>{trophy?'🏆 ':''}{value}</div><div className="text-xs font-bold">{label}</div></div>;
}

function Info({icon,title,body}) {
  // Fitted to content (owner no-wasted-space pass, 2026-12-16): the
  // card ends right under its text — pb-4 instead of the old even
  // p-6, whose bottom padding read as an empty band below the text.
  return <div className="rounded-2xl bg-white/10 px-5 pb-4 pt-5 text-center shadow-lg"><div className="text-4xl">{icon}</div><h3 className="mt-2 text-2xl font-black">{title}</h3><p className="mt-2 text-base leading-relaxed">{body}</p></div>;
}
