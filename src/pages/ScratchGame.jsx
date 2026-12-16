import React, { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createPageUrl } from "@/utils";
import { useLanguage } from "@/Layout";
import InviteButton from "@/components/invites/InviteButton";
import ReportProblem from "@/components/games/ReportProblem";
import { apiRequest } from "@/lib/apiClient";
import { useAuth } from "@/contexts/AuthContext";
import { hasFullMemberAccess } from "@/lib/openHouseAccess";
import OpenHouseBrowseNotice from "@/components/launch/OpenHouseBrowseNotice";
import { trackFeatureActionEvent } from '@/lib/interactionAnalytics';
import { isGuestBrowseEnabled } from '@/lib/guestAccessPolicy';

const GAME_URL = "https://play.one2onelove.com/";
const copy = {
  en: { back:"Back to Games", full:"Open Full Screen", title:"LOVE SCRATCH GAME", howTitle:'How to Play', howTo:"Pick a deck, draw a card, scratch to reveal a question, and talk it through. Solo, one couple, or two couples. No scoring — just conversation.", forever:'FREE DURING LAUNCH', free:'LOVE SCRATCH and all One2OneLove games are FREE during our launch period. No Credit needed.', play:'Play FREE', loading:'Opening your game…',error:'Unable to open the Scratch Game.', signUp:'Free to play as a guest during our launch period.' },
  es: { back:"Volver a Juegos", full:"Abrir Pantalla Completa", title:"LOVE SCRATCH GAME", howTitle:'Cómo jugar', howTo:"Elige un mazo, toma una carta, rasca para revelar una pregunta y hablen sobre ella. En solitario, una pareja o dos parejas. Sin puntos, solo conversación.", forever:'GRATIS DURANTE EL LANZAMIENTO', free:'LOVE SCRATCH y todos los juegos de One2OneLove son GRATIS DURANTE EL LANZAMIENTO. Sin cobros de Crédito.', play:'Jugar GRATIS', loading:'Abriendo el juego…',error:'No se pudo abrir el Juego de Rasca.',signUp:'Gratis para jugar como invitado durante nuestro período de lanzamiento.' },
  fr: { back:"Retour aux Jeux", full:"Ouvrir en Plein Écran", title:"LOVE SCRATCH GAME", howTitle:'Comment jouer',howTo:"Choisissez un paquet, piochez une carte, grattez pour révéler une question et discutez-en. En solo, à un couple ou à deux couples. Pas de score, juste la conversation.", forever:'GRATUIT PENDANT LE LANCEMENT', free:'LOVE SCRATCH et tous les jeux One2OneLove sont GRATUITS PENDANT LE LANCEMENT. Aucun Crédit nécessaire.', play:'Jouer GRATUITEMENT',loading:'Ouverture du jeu…',error:'Impossible d’ouvrir le jeu.',signUp:'Gratuit pour jouer en invité pendant notre période de lancement.' },
  it: { back:"Torna ai Giochi", full:"Apri a Schermo Intero", title:"LOVE SCRATCH GAME",howTitle:'Come giocare',howTo:"Scegli un mazzo, pesca una carta, gratta per scoprire una domanda e parlatene. Da soli, in una coppia o in due coppie. Nessun punteggio: solo conversazione.",forever:'GRATIS DURANTE IL LANCIO',free:'LOVE SCRATCH e tutti i giochi One2OneLove sono GRATIS DURANTE IL LANCIO. Nessun Credito necessario.',play:'Gioca GRATIS',loading:'Apertura del gioco…',error:'Impossibile aprire il gioco.',signUp:'Gratis per giocare come ospite durante il nostro periodo di lancio.' },
  de: { back:"Zurück zu Spielen",full:"Vollbild Öffnen",title:"LOVE SCRATCH GAME",howTitle:'Spielanleitung',howTo:"Wähle ein Kartendeck, ziehe eine Karte, rubbele eine Frage frei und sprecht darüber. Allein, als Paar oder mit zwei Paaren. Keine Punkte – nur Gespräche.",forever:'KOSTENLOS IN DER STARTPHASE',free:'LOVE SCRATCH und alle One2OneLove-Spiele sind IN DER STARTPHASE KOSTENLOS. Kein Credit nötig.',play:'GRATIS spielen',loading:'Spiel wird geöffnet…',error:'Spiel konnte nicht geöffnet werden.',signUp:'Während der Startphase kostenlos als Gast spielen.' },
};
export default function ScratchGame(){
  const {currentLanguage}=useLanguage();
  const t=copy[currentLanguage]||copy.en;
  const {user}=useAuth();
  const fullMemberAccess=hasFullMemberAccess(user);
  const anonymousFreePlay=!fullMemberAccess&&isGuestBrowseEnabled();
  const [gameUrl,setGameUrl]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  // Public Scratch origin currently serves its own playable game without a ticket.
  // Member launch tickets and scoring remain protected by the existing service.
  const displayedGameUrl=gameUrl||(anonymousFreePlay?GAME_URL:null);
  const launchGame=async()=>{
    if(!fullMemberAccess||busy)return;
    setBusy(true);setError('');
    try{
      const requestId=globalThis.crypto?.randomUUID?.()||`scratch-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const payload=await apiRequest('/api/games/scratch/launch',{method:'POST',body:{requestId}});
      if(!payload?.token)throw new Error(t.error);
      trackFeatureActionEvent('Relationship Games','game:launch:scratch');
      setGameUrl(`${GAME_URL}?lang=${encodeURIComponent(currentLanguage||'en')}&ticket=${encodeURIComponent(payload.token)}`);
    }catch(err){setError(err?.message||t.error);}
    finally{setBusy(false);}
  };
  return <div className="min-h-screen" style={{backgroundColor:'#2b0813'}}>
    <ReportProblem game="scratch" gameLabel="Scratch Game" />
    <div className="max-w-[1500px] mx-auto px-3 md:px-5 py-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link to={createPageUrl('CooperativeGames')} className="inline-flex items-center font-semibold text-white/85 hover:text-white"><ArrowLeft className="mr-2 h-4 w-4"/>{t.back}</Link>
        <InviteButton game="scratch"/>
        {displayedGameUrl&&<a href={displayedGameUrl} target="_blank" rel="noopener noreferrer"><Button variant="outline" className="gap-2"><ExternalLink className="h-4 w-4"/>{t.full}</Button></a>}
      </div>
      {!fullMemberAccess&&<div className="mb-4"><OpenHouseBrowseNotice/></div>}
      <img src="/game-cards/card-love-scratch.jpg" alt="LOVE SCRATCH GAME" className="mx-auto mb-6 block w-full max-w-3xl rounded-[24px] shadow-2xl ring-1 ring-white/15"/>
      <section aria-label={t.howTitle} className="mx-auto mb-5 max-w-3xl rounded-2xl border border-pink-300/30 bg-white/10 px-6 py-4 text-white">
        <h2 className="mb-2 text-xl font-black">{t.howTitle}</h2><p className="text-sm leading-7 text-white/90">{t.howTo}</p>
      </section>
      {displayedGameUrl
        ? <div className="overflow-hidden rounded-2xl shadow-2xl ring-1 ring-white/15"><iframe title="LOVE SCRATCH GAME" src={displayedGameUrl} className="w-full border-0" style={{height:'min(78vh, 920px)',minHeight:'620px'}} allow="fullscreen"/></div>
        : <div className="p-8 text-center text-white sm:p-12">
            <div className="mx-auto w-fit rounded-full bg-emerald-100 px-4 py-2 text-sm font-black text-emerald-800">{t.forever}</div>
            <h1 className="mt-4 text-3xl font-black">{t.title}</h1>
            <p className="mx-auto mt-3 max-w-xl text-white/80">{t.free}</p>
            {!fullMemberAccess&&!anonymousFreePlay&&<p className="mx-auto mt-3 text-white/70">{t.signUp}</p>}
            {error&&<div className="mx-auto mt-4 max-w-xl rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm font-bold text-amber-900">{error}</div>}
            {fullMemberAccess&&<Button onClick={launchGame} disabled={busy} className="mt-6 bg-emerald-600 font-black hover:bg-emerald-700">{busy?t.loading:t.play}</Button>}
          </div>}
    </div>
    <p className="pb-5 pt-4 text-center text-xs text-white/50">Copyright © 2026 EPS Venture Group. All rights reserved.</p>
  </div>;
}
