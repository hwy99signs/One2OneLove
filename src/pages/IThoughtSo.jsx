import {websiteText} from '@/utils/website-translations.mjs';
import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { createPageUrl } from "@/utils";
import { useLanguage } from "@/Layout";
import InviteButton from "@/components/invites/InviteButton";
import ReportProblem from "@/components/games/ReportProblem";

const copy = {
  en: { back: "Back to Games" },
  es: { back: "Volver a Juegos" },
  fr: { back: "Retour aux Jeux" },
  it: { back: "Torna ai Giochi" },
  de: { back: "Zurück zu Spielen" },
};

// I Thought So! is a pass-the-device party game with per-player points and
// no single run score, so it has no leaderboard or score submission.
export default function IThoughtSo() {
  const { currentLanguage } = useLanguage();
  const t = copy[currentLanguage] || copy.en;

  return (
    <div className="min-h-screen" style={{backgroundColor:'#3a2a05'}}>
      <ReportProblem game="i-thought-so" gameLabel="I Thought So!" />
      <div className="max-w-[1400px] mx-auto px-3 sm:px-5 py-4">
        <div className="mb-4 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Link to={createPageUrl("CooperativeGames")} className="inline-flex min-h-11 items-center self-start font-semibold text-white/85 hover:text-white">
            <ArrowLeft className="w-4 h-4 mr-2" />
            {t.back}
          </Link>
          <InviteButton game="i_thought_so" className="w-full sm:w-auto"/>
        </div>
        {/* Panel fitted to the game column: the game's own content column
            (.app) inside i-thought-so.html is capped at 1080px (widened
            2027-01-02 from 642px, which left the game stranded in a
            narrow strip of the 1400px frame with dead space on both
            sides — sweep finding). Panel matches the game column. */}
        <div className="mx-auto overflow-hidden rounded-2xl shadow-2xl ring-1 ring-white/15" style={{ maxWidth: "1080px" }}>
          <iframe title="I Thought So!" src={`/games-src/i-thought-so.html?lang=${encodeURIComponent(currentLanguage || 'en')}`} onLoad={(event) => {
            // Display-only correction for the embedded legacy footer; game logic unchanged.
            try {
              const strongs = event.currentTarget.contentDocument?.querySelectorAll('footer strong') || [];
              strongs.forEach((node) => { if (node.textContent?.includes('BUILD v1.1.0')) node.textContent = node.textContent.replace('BUILD v1.1.0', 'BUILD v1.1.2'); });
            } catch (_) {}
          }} className="w-full border-0" style={{ height: "min(85vh, 1000px)", minHeight: "620px" }} allow="fullscreen; clipboard-write" />
        </div>
        <p className="mt-4 text-center text-xs text-white/50">{websiteText("Copyright © 2026 EPS Venture Group. All rights reserved.",currentLanguage)}</p>
      </div>
    </div>
  );
}
