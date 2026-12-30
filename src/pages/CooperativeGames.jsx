import {websiteText} from '@/utils/website-translations.mjs';
import React, { useState } from "react";
import { useLanguage } from "@/Layout";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Gamepad2, Trophy, Clock, Star, Play, ArrowLeft } from "lucide-react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import GameCard from "../components/activities/GameCard";
import { getCooperativeGameHistory } from "@/lib/activityService";
import { apiRequest } from "@/lib/apiClient";

const translations = {
  en: {
    alphaName: "ALPHA-NUMB3R1C",
    alphaDesc: "Crack telephone-keypad codes, solve word puzzles and beat the clock at three difficulty levels. Play solo, or install the game on your device.",
    title: "Relationship Games",
    subtitle: "Play together, laugh together, grow together",
    back: "Back to Activities",
    gamesPlayed: "Games Played",
    totalScore: "Total Score",
    avgTime: "Avg Time",
    featured: "Featured Games",
    allGames: "All Games",
    startGame: "Play Now",
    download: "Download",
    scratchName: "LOVE SCRATCH GAME",
    scratchDesc: "Scratch, reveal, and talk through meaningful questions together.",
    whatShouldName: "What Should They Do?",
    whatShouldDesc: "Vote on real-life relationship dilemmas, then see how other people answered.",
    worldName: "World What Say You",
    worldDesc: "One question. A world of opinions. Vote Yes or No, then see how the whole world voted.",
    likeMindedName: "Like Minded?",
    likeMindedDesc: "Answer privately, lock your choice, reveal together, and see where you naturally align.", iThoughtSoName:"I Thought So!", iThoughtSoDesc:"Finish the sentence, then guess how everyone else finished it. 2–6 players on one device, 800 questions in 11 categories, plus your own.", poolPingPongName:"Pool Ping Pong", poolPingPongDesc:"Tilt your phone or swipe to roll the 8-ball into the open pocket. Dodge the outer holes, build your streak, and beat the clock in 60-Second Challenge mode only.", publicAccess:"NO ACCOUNT",freeAccess:"FREE DURING LAUNCH",tokenAccess:"CREDIT", pestsName:"PEST'S", pestsDesc:"The tiny pest is loose! Chase the ant, the fly and the mosquito through kitchens, porches and bedrooms — in Speeds up mode, it gets faster with every catch.", scrablukoName:"Scrabluko", scrablukoDesc:"Scrabble letters, crossword clues, sudoku calm. Build words, solve the clue, keep your cool.", catBrain:"Brain & Puzzle", catArcade:"Arcade & Quick Play"
  },
  es: {
    alphaName: "ALPHA-NUMB3R1C",
    alphaDesc: "Descifra códigos del teclado telefónico, resuelve acertijos de palabras y vence al reloj en tres niveles de dificultad. Juega en solitario o instala el juego en tu dispositivo.",
    title: "Juegos de Relaciones",
    subtitle: "Jueguen juntos, rían juntos, crezcan juntos",
    back: "Volver a Actividades",
    gamesPlayed: "Juegos Jugados",
    totalScore: "Puntuación Total",
    avgTime: "Tiempo Promedio",
    featured: "Juegos Destacados",
    allGames: "Todos los Juegos",
    startGame: "Jugar ahora",
    download: "Descargar",
    scratchName: "JUEGO DE AMOR PARA RASCAR",
    scratchDesc: "Rasquen, revelen y conversen juntos sobre preguntas significativas.",
    whatShouldName: "¿Qué Deberían Hacer?",
    whatShouldDesc: "Vota en dilemas reales de relaciones y luego mira cómo respondieron otras personas.",
    worldName: "Mundo, ¿Qué Opinas?",
    worldDesc: "Una pregunta. Un mundo de opiniones. Vota Sí o No y descubre cómo votó el mundo entero.",
    likeMindedName: "¿Piensan Igual?",
    likeMindedDesc: "Respondan en privado, bloqueen su elección, revelen juntos y descubran dónde coinciden.", iThoughtSoName:"¡Lo Sabía!", iThoughtSoDesc:"Completa la frase y adivina cómo la completaron los demás. De 2 a 6 jugadores en un solo dispositivo, 800 preguntas en 11 categorías y las tuyas propias.", poolPingPongName:"Pool Ping Pong", poolPingPongDesc:"Inclina el teléfono o desliza para llevar la bola 8 al hoyo abierto. Esquiva los hoyos exteriores y suma rachas; solo hay contrarreloj en el modo Desafío de 60 segundos.", publicAccess:"SIN CUENTA",freeAccess:"GRATIS DURANTE EL LANZAMIENTO",tokenAccess:"CRÉDITO", pestsName:"¡Caza Bichos!", pestsDesc:"¡La pequeña plaga anda suelta! Persigue a la hormiga, la mosca y el mosquito por cocinas, porches y dormitorios: en el modo «Speeds up» se acelera con cada captura.", scrablukoName:"Scrabluko", scrablukoDesc:"Letras de Scrabble, pistas de crucigrama, calma de sudoku. Forma palabras, resuelve la pista, mantén la calma.", catBrain:"Mente y lógica", catArcade:"Arcade y juego rápido"
  },
  fr: {
    alphaName: "ALPHA-NUMB3R1C",
    alphaDesc: "Déchiffrez les codes du clavier téléphonique, résolvez des énigmes de mots et battez le chrono sur trois niveaux. Jouez en solo ou installez le jeu.",
    title: "Jeux Relationnels",
    subtitle: "Jouez ensemble, riez ensemble, grandissez ensemble",
    back: "Retour aux Activités",
    gamesPlayed: "Parties Jouées",
    totalScore: "Score Total",
    avgTime: "Temps Moyen",
    featured: "Jeux en Vedette",
    allGames: "Tous les Jeux",
    startGame: "Jouer maintenant",
    download: "Télécharger",
    scratchName: "JEU D’AMOUR À GRATTER",
    scratchDesc: "Grattez, révélez et échangez ensemble autour de questions significatives.",
    whatShouldName: "Que Devraient-Ils Faire ?",
    whatShouldDesc: "Votez sur des dilemmes relationnels réels, puis découvrez les réponses des autres.",
    worldName: "Monde, Qu'en Dis-Tu ?",
    worldDesc: "Une question. Un monde d'opinions. Votez Oui ou Non, puis découvrez comment le monde entier a voté.",
    likeMindedName: "Même Longueur d’Onde ?",
    likeMindedDesc: "Répondez en privé, verrouillez, révélez ensemble et découvrez vos points d’accord.", iThoughtSoName:"Je Le Savais !", iThoughtSoDesc:"Complétez la phrase, puis devinez comment les autres l’ont complétée. De 2 à 6 joueurs sur un seul appareil, 800 questions en 11 catégories, plus les vôtres.", poolPingPongName:"Pool Ping Pong", poolPingPongDesc:"Inclinez le téléphone ou glissez pour envoyer la boule 8 dans le trou ouvert. Évitez les trous extérieurs et enchaînez les séries ; le chrono ne compte qu'en mode Défi de 60 secondes.", publicAccess:"SANS COMPTE",freeAccess:"GRATUIT PENDANT LE LANCEMENT",tokenAccess:"CRÉDIT", pestsName:"Chasse aux Bestioles !", pestsDesc:"Le petit nuisible est en liberté ! Poursuivez la fourmi, la mouche et le moustique dans les cuisines, les vérandas et les chambres — en mode « Speeds up », il accélère à chaque prise.", scrablukoName:"Scrabluko", scrablukoDesc:"Lettres de Scrabble, indices de mots croisés, calme du sudoku. Formez des mots, résolvez l'indice, gardez votre sang-froid.", catBrain:"Cerveau et casse-tête", catArcade:"Arcade et jeu rapide"
  },
  it: {
    alphaName: "ALPHA-NUMB3R1C",
    alphaDesc: "Decifra i codici del tastierino telefonico, risolvi enigmi di parole e batti il tempo su tre livelli. Gioca da solo o installa il gioco.",
    title: "Giochi Relazionali",
    subtitle: "Giocate insieme, ridete insieme, crescete insieme",
    back: "Torna alle Attività",
    gamesPlayed: "Partite Giocate",
    totalScore: "Punteggio Totale",
    avgTime: "Tempo Medio",
    featured: "Giochi in Evidenza",
    allGames: "Tutti i Giochi",
    startGame: "Gioca ora",
    download: "Scarica",
    scratchName: "GIOCO D’AMORE DA GRATTARE",
    scratchDesc: "Grattate, scoprite e parlate insieme di domande significative.",
    whatShouldName: "Cosa Dovrebbero Fare?",
    whatShouldDesc: "Vota su dilemmi relazionali realistici e poi scopri come hanno risposto gli altri.",
    worldName: "Mondo, Tu Che Ne Dici?",
    worldDesc: "Una domanda. Un mondo di opinioni. Vota Sì o No e scopri come ha votato il mondo intero.",
    likeMindedName: "Sulla Stessa Lunghezza d’Onda?",
    likeMindedDesc: "Rispondete in privato, bloccate, rivelate insieme e scoprite dove siete allineati.", iThoughtSoName:"Lo Sapevo!", iThoughtSoDesc:"Completa la frase, poi indovina come l’hanno completata gli altri. Da 2 a 6 giocatori su un solo dispositivo, 800 domande in 11 categorie, più le tue.", poolPingPongName:"Pool Ping Pong", poolPingPongDesc:"Inclina il telefono o scorri per mandare la palla 8 nella buca aperta. Evita le buche esterne e crea serie; la corsa contro il tempo è solo nella Sfida da 60 secondi.", publicAccess:"SENZA ACCOUNT",freeAccess:"GRATIS DURANTE IL LANCIO",tokenAccess:"CREDITO", pestsName:"Caccia agli Insetti!", pestsDesc:"Il piccolo insetto è in libertà! Insegui la formica, la mosca e la zanzara tra cucine, verande e camere da letto: in modalità «Speeds up» accelera a ogni cattura.", scrablukoName:"Scrabluko", scrablukoDesc:"Lettere dello Scarabeo, indizi da cruciverba, calma da sudoku. Componi parole, risolvi l'indizio, mantieni la calma.", catBrain:"Mente e rompicapi", catArcade:"Arcade e gioco veloce"
  },
  de: {
    alphaName: "ALPHA-NUMB3R1C",
    alphaDesc: "Entschlüssle Telefontastatur-Codes, löse Worträtsel und schlage die Uhr auf drei Schwierigkeitsstufen. Spiele allein oder installiere das Spiel.",
    title: "Beziehungsspiele",
    subtitle: "Spielt zusammen, lacht zusammen, wachst zusammen",
    back: "Zurück zu Aktivitäten",
    gamesPlayed: "Gespielte Spiele",
    totalScore: "Gesamtpunktzahl",
    avgTime: "Ø Zeit",
    featured: "Empfohlene Spiele",
    allGames: "Alle Spiele",
    startGame: "Jetzt spielen",
    download: "Herunterladen",
    scratchName: "LIEBES-RUBBELSPIEL",
    scratchDesc: "Rubbeln, aufdecken und gemeinsam über bedeutungsvolle Fragen sprechen.",
    whatShouldName: "Was Sollten Sie Tun?",
    whatShouldDesc: "Stimme über realistische Beziehungsdilemmata ab und sieh danach, wie andere geantwortet haben.",
    worldName: "Welt, Was Sagst Du?",
    worldDesc: "Eine Frage. Eine Welt voller Meinungen. Stimme mit Ja oder Nein und sieh, wie die ganze Welt abgestimmt hat.",
    likeMindedName: "Gleich Gesinnt?",
    likeMindedDesc: "Antwortet privat, sperrt eure Wahl, deckt gemeinsam auf und entdeckt eure Übereinstimmungen.", iThoughtSoName:"Hab Ich's Doch Gewusst!", iThoughtSoDesc:"Vervollständige den Satz und rate, wie die anderen ihn vervollständigt haben. 2–6 Spieler an einem Gerät, 800 Fragen in 11 Kategorien plus eigene.", poolPingPongName:"Pool Ping Pong", poolPingPongDesc:"Neige dein Handy oder wische, um die 8er-Kugel ins offene Loch zu rollen. Weiche den äußeren Löchern aus und baue Serien auf; gegen die Uhr spielst du nur im 60-Sekunden-Challenge-Modus.", publicAccess:"OHNE KONTO",freeAccess:"IN DER STARTPHASE KOSTENLOS",tokenAccess:"CREDIT", pestsName:"Ungeziefer-Jagd!", pestsDesc:"Der kleine Plagegeist ist los! Jage die Ameise, die Fliege und die Mücke durch Küchen, Veranden und Schlafzimmer — im Modus „Speeds up“ wird er mit jedem Fang schneller.", scrablukoName:"Scrabluko", scrablukoDesc:"Scrabble-Buchstaben, Kreuzworträtsel-Hinweise, Sudoku-Ruhe. Bilde Wörter, löse den Hinweis, bleib gelassen.", catBrain:"Kopf & Puzzle", catArcade:"Arcade & schnelles Spiel"
  }
};

export default function CooperativeGames() {
  const { currentLanguage } = useLanguage();
  const t = translations[currentLanguage] || translations.en;
  const tr=key=>websiteText(key,currentLanguage);
  const queryClient = useQueryClient();

  const { user } = useAuth();
  const freeMemberAccess = Boolean(user?.id);

  const { data: gameCatalog = [] } = useQuery({
    queryKey: ['gameCatalog', user?.id],
    queryFn: async () => {
      const timeZone=Intl.DateTimeFormat().resolvedOptions().timeZone;
      if(timeZone)await apiRequest('/api/games/timezone',{method:'POST',body:{timeZone}}).catch(()=>{});
      return (await apiRequest('/api/games/catalog'))?.games || [];
    },
    enabled: freeMemberAccess,
    staleTime: 60_000
  });
  const catalogById = Object.fromEntries((gameCatalog||[]).map(g => [g.id,g]));


  const gamePrice = id => {
    const q=catalogById[id];
    const cents=0; // Permanent owner rule applies even before the catalog loads.
    return {
      priceCents:cents,
      priceLabel:cents===0 ? null : '$'+(cents/100).toFixed(2),
      free:cents===0,
      leaderboard:Boolean(q?.leaderboard),
      scoreLabel:q?.scoreLabel||null
    };
  };

  const { data: games = [] } = useQuery({
    queryKey: ['cooperativeGames', user?.id],
    queryFn: async () => user?.id ? getCooperativeGameHistory() : [],
    enabled: freeMemberAccess
  });

  // Download buttons (owner directive, 2026-12-16): every game card
  // carries a Download button next to its Play action. Packaged apps
  // go to their own /games-apps/<slug>/ page, Love Scratch to its
  // installable app, and the web-only games to the download index.
  const APPS_INDEX_URL = 'https://one2onelove.com/games-apps/';
  const availableGames = [
    { id:'alpha_numeric', image:'/game-cards/card-alpha-numberic-approved.webp', imageAspect:'1637 / 961', imageFit:'contain', name:t.alphaName, description:t.alphaDesc, type:'word', difficulty:'easy-to-difficult', icon:'🔢', href:'https://alpha-numeric.hwy99signs.workers.dev/', priceCents:0, free:true, leaderboard:false, playLabel:t.startGame, downloadLabel:t.download, downloadUrl:'https://alpha-numeric.hwy99signs.workers.dev/?install=1', accessLabel:null, category:'brain' },
    { id:'like_minded', image:'/game-cards/card-like-minded.jpg', name:t.likeMindedName, description:t.likeMindedDesc, type:'connection', difficulty:'easy-to-deep', icon:'🧠', link:'LikeMinded', ...gamePrice('like_minded'), playLabel:t.startGame, downloadLabel:t.download, downloadUrl:APPS_INDEX_URL, accessLabel:gamePrice('like_minded').free?null:t.tokenAccess, category:'brain' },
    { id:'scrabluko', image:'/game-cards/card-scrabluko.jpg', name:t.scrablukoName, description:t.scrablukoDesc, type:'word', difficulty:'easy-to-difficult', icon:'🔤', link:'Scrabluko', ...gamePrice('scrabluko'), playLabel:t.startGame, downloadLabel:t.download, downloadUrl:'https://one2onelove.com/games-apps/scrabluko/', accessLabel:gamePrice('scrabluko').free?null:t.tokenAccess, category:'brain' },
    { id:'what_should_they_do', image:'/game-cards/card-what-should.jpg', name:t.whatShouldName, description:t.whatShouldDesc, type:'social-voting', difficulty:'easy', icon:'🗳️', link:'WhatShouldTheyDo', ...gamePrice('what_should_they_do'), playLabel:t.startGame, downloadLabel:t.download, downloadUrl:APPS_INDEX_URL, accessLabel:gamePrice('what_should_they_do').free?null:t.tokenAccess, category:'brain' },
    { id:'world_what_say_you', image:'/game-cards/card-world-what-say-you.jpg', imageAspect:'1310 / 1200', name:t.worldName, description:t.worldDesc, type:'social-voting', difficulty:'easy', icon:'🌍', link:'WorldWhatSayYou', ...gamePrice('world_what_say_you'), playLabel:t.startGame, downloadLabel:t.download, downloadUrl:APPS_INDEX_URL, accessLabel:gamePrice('world_what_say_you').free?null:t.tokenAccess, category:'brain' },
    { id:'scratch', image:'/game-cards/card-love-scratch.jpg', name:t.scratchName, description:t.scratchDesc, type:'conversation', difficulty:'easy', icon:'💗', link:'ScratchGame', ...gamePrice('scratch'), playLabel:t.startGame, downloadLabel:t.download, downloadUrl:'https://play.one2onelove.com', accessLabel:gamePrice('scratch').free?null:t.tokenAccess, category:'arcade' },
    { id:'pests', image:'/game-cards/card-pests.jpg', name:t.pestsName, description:t.pestsDesc, type:'arcade', difficulty:'easy-to-difficult', icon:'🐜', link:'Pests', ...gamePrice('pests'), playLabel:t.startGame, downloadLabel:t.download, downloadUrl:'https://one2onelove.com/games-apps/pests/', accessLabel:gamePrice('pests').free?null:t.tokenAccess, category:'arcade' },
    { id:'pool_ping_pong', image:'/game-cards/card-pool-ping-pong.jpg', name:t.poolPingPongName, description:t.poolPingPongDesc, type:'arcade', difficulty:'easy-to-difficult', icon:'🎱', link:'PoolPingPong', ...gamePrice('pool_ping_pong'), playLabel:t.startGame, downloadLabel:t.download, downloadUrl:'https://one2onelove.com/games-apps/pool-ping-pong/', accessLabel:gamePrice('pool_ping_pong').free?null:t.tokenAccess, category:'arcade' },
    { id:'i_thought_so', image:'/game-cards/card-i-thought-so.jpg', name:t.iThoughtSoName, description:t.iThoughtSoDesc, type:'social-guessing', difficulty:'easy', icon:'💡', link:'IThoughtSo', ...gamePrice('i_thought_so'), playLabel:t.startGame, downloadLabel:t.download, downloadUrl:'https://one2onelove.com/games-apps/i-thought-so/', accessLabel:gamePrice('i_thought_so').free?null:t.tokenAccess, category:'brain' }
  ];

  const stats = {
    gamesPlayed: games.length,
    totalScore: games.reduce((sum, g) => sum + (g.score || 0), 0),
    avgTime: games.length > 0 
      ? Math.round(games.reduce((sum, g) => sum + (g.duration_minutes || 0), 0) / games.length)
      : 0
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50">
      <div className="max-w-[1400px] mx-auto px-3 sm:px-5 py-8">
        <div className="mb-6">
          <Link to={createPageUrl("CoupleActivities")} className="inline-flex items-center text-gray-600 hover:text-green-600">
            <ArrowLeft className="w-4 h-4 mr-2" />
            {t.back}
          </Link>
        </div>

        <motion.div
          initial={false}
          className="text-center mb-6"
        >
          <div className="inline-flex items-center justify-center w-14 h-14 bg-gradient-to-br from-green-500 to-emerald-600 rounded-full mb-4 shadow-xl">
            <Gamepad2 className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-5xl font-bold text-gray-900 mb-4">{t.title}</h1>
          <p className="text-xl text-gray-600 max-w-[1400px] mx-auto">{t.subtitle}</p>
        </motion.div>

        <div className="mb-8 rounded-2xl border border-emerald-300 bg-white p-5 text-center shadow-sm">
          <div className="font-black text-emerald-900">{tr("🗳️ Global Voting — Prelaunch Preview")}</div>
          <p className="mt-1 text-sm text-slate-600">{tr("Test the staged country-by-country voting game separately from the current What Should They Do? experience.")}</p>
          <Link to="/WhatShouldTheyDoGlobalPreview" className="mt-3 inline-block rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-black text-white hover:bg-emerald-700">{tr("Open Global Voting Preview")}</Link>
        </div>

        {games.length > 0 && (
          <div className="grid grid-cols-3 gap-4 mb-8">
            <Card className="bg-gradient-to-br from-green-500 to-emerald-600 text-white border-0">
              <CardContent className="p-4 text-center">
                <Trophy className="w-8 h-8 mx-auto mb-2" />
                <div className="text-3xl font-bold mb-1">{stats.gamesPlayed}</div>
                <div className="text-sm opacity-90">{t.gamesPlayed}</div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-blue-500 to-cyan-600 text-white border-0">
              <CardContent className="p-4 text-center">
                <Star className="w-8 h-8 mx-auto mb-2" />
                <div className="text-3xl font-bold mb-1">{stats.totalScore}</div>
                <div className="text-sm opacity-90">{t.totalScore}</div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-purple-500 to-pink-600 text-white border-0">
              <CardContent className="p-4 text-center">
                <Clock className="w-8 h-8 mx-auto mb-2" />
                <div className="text-3xl font-bold mb-1">{stats.avgTime}m</div>
                <div className="text-sm opacity-90">{t.avgTime}</div>
              </CardContent>
            </Card>
          </div>
        )}

        <h2 className="text-2xl font-bold text-gray-900 mb-4">{t.catBrain}</h2>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
          {availableGames.filter((g) => g.category === 'brain').map((game, index) => (
            <GameCard key={game.id} game={game} index={index} />
          ))}
        </div>

        <h2 className="text-2xl font-bold text-gray-900 mb-4">{t.catArcade}</h2>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {availableGames.filter((g) => g.category === 'arcade').map((game, index) => (
            <GameCard key={game.id} game={game} index={index} />
          ))}
        </div>
      </div>
    </div>
  );
}