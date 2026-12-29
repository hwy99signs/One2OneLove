import React, { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Search } from "lucide-react";
import { useLanguage } from "@/Layout";
import ReportProblem from "@/components/games/ReportProblem";
import SuggestQuestion from "@/components/games/SuggestQuestion";
import WorldWhatSayYouPlay, { WWSY_COPY } from "@/components/games/WorldWhatSayYouPlay";

// World What Say You (owner order 2026-12-16) — the world voting game.
// One question. A world of opinions. The player votes YES or NO, then
// sees how the whole world voted. The play itself lives in the shared
// WorldWhatSayYouPlay component (src/components/games/) so this page
// and the home page card run ONE implementation; this file keeps the
// page chrome: report tab, header bar (back link, Questions browser
// button, suggest-a-question), the game's banner art and title.
export default function WorldWhatSayYou() {
  const { currentLanguage } = useLanguage();
  const t = WWSY_COPY[currentLanguage] || WWSY_COPY.en;
  const [browserSignal, setBrowserSignal] = useState(0);

  // No min-h-screen on the page root (owner no-wasted-space fix,
  // 2026-12-17): the dark section hugs its content. A full-viewport
  // minimum stretched a large empty dark band below the game on tall
  // windows (measured 824px of void at 1920x2160) and pushed the site
  // footer far below the game's own content.
  return (
    <div className="bg-[#081a3d] text-slate-900">
      <ReportProblem game="world-what-say-you" gameLabel="World What Say You" />

      <div className="border-b bg-white">
        <div className="mx-auto flex max-w-[1400px] flex-col items-stretch gap-3 px-3 sm:px-5 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <Link to="/CooperativeGames" className="inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-black text-[#0b2a5b] hover:bg-slate-100">
            <ArrowLeft className="h-5 w-5" /> {t.relationshipGames}
          </Link>
          <div className="grid w-full grid-cols-1 gap-2 min-[480px]:grid-cols-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
            <button type="button" onClick={() => setBrowserSignal(n => n + 1)} className="inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-xl bg-slate-100 px-3 text-center text-sm font-black text-[#0b2a5b]">
              <Search className="h-4 w-4" /> {t.questions}
            </button>
            <SuggestQuestion game="world-what-say-you" gameLabel="World What Say You" />
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-[1400px] px-3 sm:px-5 py-6 lg:py-9">
        <img src="/game-cards/card-world-what-say-you.jpg" alt="World What Say You game card" className="mx-auto mb-6 block w-full max-w-3xl rounded-[24px] shadow-2xl ring-1 ring-white/15" />
        <div className="mb-6">
          <h1 className="text-4xl font-black uppercase leading-[.9] tracking-[-.03em] text-white sm:text-6xl lg:text-7xl">
            {t.titleA} <span className="block text-[#f5c542]">{t.titleB}</span>
          </h1>
          <p className="mt-3 text-sm font-bold text-slate-200 sm:text-lg">{t.subtitle}</p>
        </div>

        <WorldWhatSayYouPlay variant="page" openBrowserSignal={browserSignal} />
      </main>
    </div>
  );
}
