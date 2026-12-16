import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft, ArrowRight, BarChart3, Check, ChevronDown, ChevronRight, Globe2,
  MessageCircleQuestion, Search, Users, X
} from "lucide-react";
import { useLanguage } from "@/Layout";
import { apiRequest } from "@/lib/apiClient";
import { getVisitorId } from "@/lib/whatShouldTheyDo";
import ReportProblem from "@/components/games/ReportProblem";
import SuggestQuestion from "@/components/games/SuggestQuestion";

// World What Say You (owner order 2026-12-16) — the world voting game.
// One question. A world of opinions. The player votes YES or NO, then sees
// how the whole world voted. Votes are REAL: the bank lives in Neon
// (public.wwsy_questions / public.wwsy_votes, seeded by
// neon-migrations/2026-12-16-world-what-say-you.sql) and is served by
// /api/world-what-say-you — one vote per visitor per question, totals
// restored on revisit. No local or fabricated counts anywhere on this page.
const COPY = {
  en: {
    relationshipGames: "Relationship Games", questions: "Questions",
    titleA: "World,", titleB: "What Say You?", subtitle: "One Question. A World of Opinions.",
    chooseOne: "Choose one answer", castVote: "Vote Now", sendingVote: "Recording your vote…",
    voteError: "Your vote could not be recorded. Please check your connection and try again.",
    loadError: "The questions could not be loaded. Please check your connection and try again.",
    retry: "Try Again",
    hiddenResults: "World results stay hidden until you vote.", yourAnswer: "Your Answer",
    yes: "YES", no: "NO",
    popular: (choice, p) => `You voted ${choice} — the most popular answer at ${p}%.`,
    choiceLine: (choice, p, topChoice, topP) => `You voted ${choice} at ${p}%. The leading answer is ${topChoice} at ${topP}%.`,
    resultsTitle: "Results", worldVoted: "The World Voted", worldwide: "Worldwide",
    countryThreshold: n => `Country results appear after at least ${n} votes in a country.`,
    notEnough: "Not enough country votes yet", checkBack: n => `Check back after at least ${n} votes are recorded for this country.`,
    votes: "votes", locked: "Results are shown only after your answer is locked in.",
    anotherQuestion: "Another Question", browseQuestions: "Browse Questions", seeAll: "See All", open: "Open",
    browser: "Question Browser", questionCount: (a, b) => `${a} of ${b} questions`, closeBrowser: "Close question browser",
    search: "Search questions...", all: "All",
    footer: n => `${n} world questions • one vote each • real results from real people`
  },
  es: {
    relationshipGames: "Juegos de Pareja", questions: "Preguntas",
    titleA: "Mundo,", titleB: "¿Qué Opinas?", subtitle: "Una pregunta. Un mundo de opiniones.",
    chooseOne: "Elige una respuesta", castVote: "Vota Ahora", sendingVote: "Registrando tu voto…",
    voteError: "Tu voto no se pudo registrar. Revisa tu conexión e inténtalo de nuevo.",
    loadError: "Las preguntas no se pudieron cargar. Revisa tu conexión e inténtalo de nuevo.",
    retry: "Intentar de Nuevo",
    hiddenResults: "Los resultados del mundo permanecen ocultos hasta que votes.", yourAnswer: "Tu Respuesta",
    yes: "SÍ", no: "NO",
    popular: (choice, p) => `Votaste ${choice} — la respuesta más popular con ${p}%.`,
    choiceLine: (choice, p, topChoice, topP) => `Votaste ${choice} con ${p}%. La respuesta líder es ${topChoice} con ${topP}%.`,
    resultsTitle: "Resultados", worldVoted: "El Mundo Votó", worldwide: "Todo el Mundo",
    countryThreshold: n => `Los resultados por país aparecen después de al menos ${n} votos en un país.`,
    notEnough: "Aún no hay suficientes votos del país", checkBack: n => `Vuelve cuando se hayan registrado al menos ${n} votos para este país.`,
    votes: "votos", locked: "Los resultados se muestran solo después de confirmar tu respuesta.",
    anotherQuestion: "Otra Pregunta", browseQuestions: "Explorar Preguntas", seeAll: "Ver Todas", open: "Abrir",
    browser: "Explorar Preguntas", questionCount: (a, b) => `${a} de ${b} preguntas`, closeBrowser: "Cerrar explorador de preguntas",
    search: "Buscar preguntas...", all: "Todas",
    footer: n => `${n} preguntas del mundo • un voto cada una • resultados reales de personas reales`
  },
  fr: {
    relationshipGames: "Jeux de Couple", questions: "Questions",
    titleA: "Monde,", titleB: "Qu'en Dis-Tu ?", subtitle: "Une question. Un monde d'opinions.",
    chooseOne: "Choisissez une réponse", castVote: "Votez Maintenant", sendingVote: "Enregistrement de votre vote…",
    voteError: "Votre vote n'a pas pu être enregistré. Vérifiez votre connexion et réessayez.",
    loadError: "Les questions n'ont pas pu être chargées. Vérifiez votre connexion et réessayez.",
    retry: "Réessayer",
    hiddenResults: "Les résultats du monde restent masqués jusqu’à votre vote.", yourAnswer: "Votre Réponse",
    yes: "OUI", no: "NON",
    popular: (choice, p) => `Vous avez voté ${choice} — la réponse la plus populaire avec ${p} %.`,
    choiceLine: (choice, p, topChoice, topP) => `Vous avez voté ${choice} avec ${p} %. La réponse en tête est ${topChoice} avec ${topP} %.`,
    resultsTitle: "Résultats", worldVoted: "Le Monde a Voté", worldwide: "Monde Entier",
    countryThreshold: n => `Les résultats par pays apparaissent après au moins ${n} votes dans un pays.`,
    notEnough: "Pas encore assez de votes dans ce pays", checkBack: n => `Revenez après au moins ${n} votes enregistrés pour ce pays.`,
    votes: "votes", locked: "Les résultats s’affichent uniquement après validation de votre réponse.",
    anotherQuestion: "Autre Question", browseQuestions: "Parcourir les Questions", seeAll: "Tout Voir", open: "Ouvrir",
    browser: "Explorateur de Questions", questionCount: (a, b) => `${a} sur ${b} questions`, closeBrowser: "Fermer l’explorateur de questions",
    search: "Rechercher des questions...", all: "Toutes",
    footer: n => `${n} questions du monde • un vote chacune • de vrais résultats de vraies personnes`
  },
  it: {
    relationshipGames: "Giochi di Coppia", questions: "Domande",
    titleA: "Mondo,", titleB: "Tu Che Ne Dici?", subtitle: "Una domanda. Un mondo di opinioni.",
    chooseOne: "Scegli una risposta", castVote: "Vota Ora", sendingVote: "Registrazione del voto…",
    voteError: "Il tuo voto non è stato registrato. Controlla la connessione e riprova.",
    loadError: "Le domande non sono state caricate. Controlla la connessione e riprova.",
    retry: "Riprova",
    hiddenResults: "I risultati del mondo restano nascosti finché non voti.", yourAnswer: "La Tua Risposta",
    yes: "SÌ", no: "NO",
    popular: (choice, p) => `Hai votato ${choice} — la risposta più popolare con il ${p}%.`,
    choiceLine: (choice, p, topChoice, topP) => `Hai votato ${choice} con il ${p}%. La risposta principale è ${topChoice} con il ${topP}%.`,
    resultsTitle: "Risultati", worldVoted: "Il Mondo ha Votato", worldwide: "Tutto il Mondo",
    countryThreshold: n => `I risultati per paese appaiono dopo almeno ${n} voti in un paese.`,
    notEnough: "Non ci sono ancora abbastanza voti nel paese", checkBack: n => `Torna quando saranno stati registrati almeno ${n} voti per questo paese.`,
    votes: "voti", locked: "I risultati vengono mostrati solo dopo aver confermato la risposta.",
    anotherQuestion: "Un’Altra Domanda", browseQuestions: "Sfoglia le Domande", seeAll: "Vedi Tutte", open: "Apri",
    browser: "Sfoglia Domande", questionCount: (a, b) => `${a} di ${b} domande`, closeBrowser: "Chiudi esploratore domande",
    search: "Cerca domande...", all: "Tutte",
    footer: n => `${n} domande dal mondo • un voto ciascuna • risultati veri di persone vere`
  },
  de: {
    relationshipGames: "Beziehungsspiele", questions: "Fragen",
    titleA: "Welt,", titleB: "Was Sagst Du?", subtitle: "Eine Frage. Eine Welt voller Meinungen.",
    chooseOne: "Wähle eine Antwort", castVote: "Jetzt Abstimmen", sendingVote: "Stimme wird gespeichert…",
    voteError: "Deine Stimme konnte nicht gespeichert werden. Prüfe deine Verbindung und versuche es erneut.",
    loadError: "Die Fragen konnten nicht geladen werden. Prüfe deine Verbindung und versuche es erneut.",
    retry: "Erneut Versuchen",
    hiddenResults: "Die Weltergebnisse bleiben verborgen, bis du abgestimmt hast.", yourAnswer: "Deine Antwort",
    yes: "JA", no: "NEIN",
    popular: (choice, p) => `Du hast ${choice} gewählt — die beliebteste Antwort mit ${p}%.`,
    choiceLine: (choice, p, topChoice, topP) => `Du hast ${choice} mit ${p}% gewählt. Die führende Antwort ist ${topChoice} mit ${topP}%.`,
    resultsTitle: "Ergebnisse", worldVoted: "Die Welt Hat Abgestimmt", worldwide: "Weltweit",
    countryThreshold: n => `Länderergebnisse erscheinen nach mindestens ${n} Stimmen in einem Land.`,
    notEnough: "Noch nicht genügend Länderstimmen", checkBack: n => `Schau wieder vorbei, sobald mindestens ${n} Stimmen für dieses Land erfasst wurden.`,
    votes: "Stimmen", locked: "Ergebnisse werden erst angezeigt, nachdem deine Antwort festgelegt wurde.",
    anotherQuestion: "Weitere Frage", browseQuestions: "Fragen Durchsuchen", seeAll: "Alle Anzeigen", open: "Öffnen",
    browser: "Fragen Durchsuchen", questionCount: (a, b) => `${a} von ${b} Fragen`, closeBrowser: "Fragenbrowser schließen",
    search: "Fragen suchen...", all: "Alle",
    footer: n => `${n} Weltfragen • eine Stimme pro Frage • echte Ergebnisse von echten Menschen`
  }
};

const CATEGORY_META = {
  "everyday-life": { icon: "🏠", a: "#b45309", b: "#f59e0b" },
  "school-learning": { icon: "🎓", a: "#1d4ed8", b: "#60a5fa" },
  "work": { icon: "💼", a: "#0f766e", b: "#2dd4bf" },
  "travel-places": { icon: "✈️", a: "#0369a1", b: "#38bdf8" },
  "food": { icon: "🍽️", a: "#c2410c", b: "#fb923c" },
  "our-planet": { icon: "🌍", a: "#15803d", b: "#4ade80" },
  "technology-future": { icon: "🚀", a: "#7c3aed", b: "#a78bfa" },
};

const COUNTRY_MINIMUM_VOTES = 5;
const VOTES_STORAGE_KEY = "o2ol_wwsy_page_votes_v1";

function loadStoredVotes() {
  try {
    const raw = window.localStorage.getItem(VOTES_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function storeVote(questionId, choice) {
  try {
    const all = loadStoredVotes();
    all[questionId] = choice;
    window.localStorage.setItem(VOTES_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Storage unavailable (private mode); the server still holds the vote.
  }
}

function countryName(code, language) {
  try {
    const names = new Intl.DisplayNames([language || "en"], { type: "region" });
    return names.of(code) || code;
  } catch {
    return code;
  }
}

function QuestionBrowser({ questions, onClose, onSelect, t }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const categories = useMemo(() => [...new Set(questions.map(q => q.category))], [questions]);
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return questions.filter(q => {
      const matchesCategory = category === "all" || q.category === category;
      const matchesQuery = !needle || q.question.toLowerCase().includes(needle);
      return matchesCategory && matchesQuery;
    });
  }, [questions, query, category]);

  return (
    <div className="fixed inset-0 z-[90] overflow-y-auto bg-slate-950/70 p-3 backdrop-blur-sm sm:p-6">
      <div className="mx-auto max-w-[1400px] rounded-3xl bg-white shadow-2xl">
        <div className="sticky top-0 z-10 rounded-t-3xl border-b bg-white px-4 py-4 sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-black text-[#0b2a5b]">{t.browser}</h2>
              <p className="text-sm font-semibold text-slate-500">{t.questionCount(filtered.length, questions.length)}</p>
            </div>
            <button type="button" onClick={onClose} className="grid h-11 w-11 place-items-center rounded-full bg-slate-100 text-slate-700" aria-label={t.closeBrowser}>
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="mt-4 flex flex-col gap-3">
            <label className="flex min-h-12 items-center gap-2 rounded-xl border bg-slate-50 px-3">
              <Search className="h-5 w-5 text-slate-400" />
              <input value={query} onChange={e => setQuery(e.target.value)} placeholder={t.search} className="min-w-0 flex-1 bg-transparent text-base outline-none" />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setCategory("all")} className={`rounded-full px-3 py-2 text-xs font-black ${category === "all" ? "bg-[#0b2a5b] text-white" : "bg-slate-100 text-slate-600"}`}>{t.all}</button>
              {categories.map(cat => (
                <button key={cat} type="button" onClick={() => setCategory(cat)} className={`rounded-full px-3 py-2 text-xs font-black ${category === cat ? "bg-[#0b2a5b] text-white" : "bg-slate-100 text-slate-600"}`}>
                  {(CATEGORY_META[cat]?.icon || "🌍")} {cat.replace(/-/g, " ")}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="space-y-3 p-4 sm:p-6">
          {filtered.map(q => (
            <button key={q.id} type="button" onClick={() => onSelect(q.id)} className="flex w-full items-start gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-left transition hover:border-amber-300 hover:shadow-md">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-amber-50 text-xl">{CATEGORY_META[q.category]?.icon || "🌍"}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-base font-bold leading-6 text-[#0b2a5b]">{q.question}</span>
              </span>
              <ChevronRight className="mt-2 h-5 w-5 shrink-0 text-slate-400" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function WorldWhatSayYou() {
  const { currentLanguage } = useLanguage();
  const t = COPY[currentLanguage] || COPY.en;
  const [questions, setQuestions] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const [browserOpen, setBrowserOpen] = useState(false);
  const [region, setRegion] = useState("WORLD");
  const [resultsOpen, setResultsOpen] = useState(false);
  const [apiResults, setApiResults] = useState(null);
  const [storedVotes, setStoredVotes] = useState(loadStoredVotes);
  const [votePending, setVotePending] = useState(false);
  const [voteError, setVoteError] = useState(false);

  const question = questions?.[questionIndex] || null;
  const theme = (question && CATEGORY_META[question.category]) || CATEGORY_META["our-planet"];

  const regionData = useMemo(() => {
    if (!submitted || !apiResults) return null;
    if (region === "WORLD") {
      return { totalVotes: apiResults.totalVotes, yes: apiResults.yes, no: apiResults.no, meetsMinimum: true };
    }
    const country = (apiResults.countries || []).find(c => c.countryCode === region);
    if (!country) return { totalVotes: 0, yes: { votes: 0, percentage: 0 }, no: { votes: 0, percentage: 0 }, meetsMinimum: false };
    return { ...country, meetsMinimum: country.totalVotes >= COUNTRY_MINIMUM_VOTES };
  }, [submitted, apiResults, region]);

  async function loadQuestions() {
    setLoadFailed(false);
    try {
      const payload = await apiRequest("/api/world-what-say-you/questions?limit=200");
      setQuestions(payload?.questions || []);
    } catch {
      setQuestions([]);
      setLoadFailed(true);
    }
  }

  useEffect(() => { loadQuestions(); }, []);

  // If this visitor already voted on the open question (stored on this
  // device and held server-side), restore the results view with live totals.
  useEffect(() => {
    if (submitted || !question) return;
    const storedChoice = storedVotes[question.id];
    if (!storedChoice) return;
    setSelectedChoice(storedChoice);
    let cancelled = false;
    apiRequest(`/api/world-what-say-you/results/${question.id}`)
      .then(payload => {
        if (cancelled) return;
        setApiResults(payload?.results || null);
        setSubmitted(true);
      })
      .catch(() => {});
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question?.id]);

  function openQuestion(id) {
    const next = (questions || []).findIndex(q => q.id === id);
    if (next < 0) return;
    setQuestionIndex(next);
    setSelectedChoice(null);
    setSubmitted(false);
    setApiResults(null);
    setResultsOpen(false);
    setVoteError(false);
    setRegion("WORLD");
    setBrowserOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function nextQuestion() {
    if (!questions?.length) return;
    openQuestion(questions[(questionIndex + 1) % questions.length].id);
  }

  async function castVote() {
    if (!selectedChoice || votePending || !question) return;
    setVotePending(true);
    setVoteError(false);
    try {
      const payload = await apiRequest("/api/world-what-say-you/votes", {
        method: "POST",
        body: { questionId: question.id, choice: selectedChoice, visitorId: getVisitorId() },
      });
      if (payload?.selectedChoice) setSelectedChoice(payload.selectedChoice);
      storeVote(question.id, payload?.selectedChoice || selectedChoice);
      setStoredVotes(loadStoredVotes());
      setApiResults(payload?.results || null);
      setSubmitted(true);
    } catch {
      setVoteError(true);
    } finally {
      setVotePending(false);
    }
  }

  const myChoiceLabel = selectedChoice === "yes" ? t.yes : t.no;
  const worldTop = regionData
    ? (regionData.yes.percentage >= regionData.no.percentage
        ? { choice: "yes", label: t.yes, percentage: regionData.yes.percentage }
        : { choice: "no", label: t.no, percentage: regionData.no.percentage })
    : null;
  const myRegionResult = regionData
    ? (selectedChoice === "yes" ? regionData.yes : regionData.no)
    : null;
  const regionLabel = region === "WORLD" ? t.worldwide : countryName(region, currentLanguage);

  return (
    <div className="min-h-screen bg-[#081a3d] text-slate-900">
      <ReportProblem game="world-what-say-you" gameLabel="World What Say You" />
      {browserOpen && questions && (
        <QuestionBrowser questions={questions} onClose={() => setBrowserOpen(false)} onSelect={openQuestion} t={t} />
      )}

      <div className="border-b bg-white">
        <div className="mx-auto flex max-w-[1400px] flex-col items-stretch gap-3 px-3 sm:px-5 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <Link to="/CooperativeGames" className="inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-black text-[#0b2a5b] hover:bg-slate-100">
            <ArrowLeft className="h-5 w-5" /> {t.relationshipGames}
          </Link>
          <div className="grid w-full grid-cols-1 gap-2 min-[480px]:grid-cols-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
            <button type="button" onClick={() => setBrowserOpen(true)} className="inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-xl bg-slate-100 px-3 text-center text-sm font-black text-[#0b2a5b]">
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

        {questions === null ? (
          <div className="rounded-3xl bg-white p-8 text-center shadow-lg">
            <p className="font-bold text-slate-500">…</p>
          </div>
        ) : loadFailed || !question ? (
          <div className="rounded-3xl bg-white p-8 text-center shadow-lg">
            <p className="font-bold text-red-600">{t.loadError}</p>
            <button type="button" onClick={loadQuestions} className="mt-4 inline-flex min-h-12 items-center justify-center rounded-2xl bg-[#0b2a5b] px-6 font-black text-white">
              {t.retry}
            </button>
          </div>
        ) : !submitted ? (
          <div className="grid gap-5 lg:grid-cols-[1.35fr_.85fr]">
            <section className="relative flex min-h-[320px] flex-col justify-end overflow-hidden rounded-3xl shadow-xl sm:min-h-[420px]"
              style={{ background: `linear-gradient(150deg, ${theme.a}, ${theme.b})` }}>
              <div className="absolute -left-16 -top-16 h-64 w-64 rounded-full bg-white/10" />
              <div className="absolute -bottom-20 -right-10 h-80 w-80 rounded-full bg-white/10" />
              <div className="absolute right-6 top-6 text-[7rem] opacity-20 sm:text-[10rem]">{theme.icon}</div>
              <div className="absolute left-4 top-4 rounded-full bg-black/25 px-3 py-2 text-xs font-black uppercase tracking-wide text-white backdrop-blur">
                {theme.icon} {question.category.replace(/-/g, " ")}
              </div>
              <div className="absolute right-4 top-4 rounded-full bg-black/25 px-3 py-2 text-xs font-black text-white backdrop-blur">
                {questionIndex + 1}/{questions.length}
              </div>
              <div className="relative p-5 sm:p-8">
                <p className="max-w-[1400px] text-3xl font-black leading-tight text-white sm:text-4xl lg:text-[2.75rem]">{question.question}</p>
              </div>
            </section>

            <section className="flex flex-col rounded-3xl bg-white p-4 shadow-lg sm:p-6">
              <div className="mb-4">
                <div className="text-xs font-black uppercase tracking-[.2em] text-slate-400">{t.chooseOne}</div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedChoice("yes")}
                  className={`flex min-h-[84px] flex-col items-center justify-center gap-1 rounded-2xl border-4 px-3 py-3 transition ${selectedChoice === "yes" ? "border-emerald-600 bg-emerald-50 shadow-md" : "border-transparent bg-emerald-50/60 hover:-translate-y-0.5 hover:shadow"}`}
                >
                  <span className={`grid h-10 w-10 place-items-center rounded-full ${selectedChoice === "yes" ? "bg-emerald-500 text-white" : "bg-white text-emerald-600"}`}>
                    <Check className="h-6 w-6" />
                  </span>
                  <span className="text-xl font-black text-emerald-700">{t.yes}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedChoice("no")}
                  className={`flex min-h-[84px] flex-col items-center justify-center gap-1 rounded-2xl border-4 px-3 py-3 transition ${selectedChoice === "no" ? "border-red-600 bg-red-50 shadow-md" : "border-transparent bg-red-50/60 hover:-translate-y-0.5 hover:shadow"}`}
                >
                  <span className={`grid h-10 w-10 place-items-center rounded-full ${selectedChoice === "no" ? "bg-red-500 text-white" : "bg-white text-red-600"}`}>
                    <X className="h-6 w-6" />
                  </span>
                  <span className="text-xl font-black text-red-700">{t.no}</span>
                </button>
              </div>
              <button type="button" disabled={!selectedChoice || votePending} onClick={castVote} className="mt-5 inline-flex min-h-[60px] items-center justify-center gap-3 rounded-2xl bg-[#d92323] px-5 text-lg font-black uppercase text-white shadow-lg disabled:cursor-not-allowed disabled:opacity-40">
                <BarChart3 className="h-6 w-6" /> {votePending ? t.sendingVote : t.castVote} <ArrowRight className="h-5 w-5" />
              </button>
              {voteError ? (
                <p className="mt-3 text-center text-xs font-bold text-red-500">{t.voteError}</p>
              ) : (
                <p className="mt-3 text-center text-xs font-semibold text-slate-400">{t.hiddenResults}</p>
              )}
            </section>
          </div>
        ) : (
          <div className="grid gap-5">
            <section className="mx-auto w-full max-w-[1400px] rounded-3xl bg-white p-5 shadow-lg sm:p-7">
              <div className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-xs font-black uppercase tracking-wide text-white" style={{ background: theme.a }}>
                {theme.icon} {question.category.replace(/-/g, " ")}
              </div>
              <h2 className="mt-5 text-2xl font-black leading-tight text-[#0b2a5b]">{question.question}</h2>
              <div className={`mt-6 rounded-2xl p-4 ${selectedChoice === "yes" ? "bg-emerald-50" : "bg-red-50"}`}>
                <div className={`text-xs font-black uppercase tracking-wider ${selectedChoice === "yes" ? "text-emerald-600" : "text-red-600"}`}>{t.yourAnswer}</div>
                <div className="mt-1 text-lg font-black text-[#0b2a5b]">{myChoiceLabel}</div>
              </div>
              <div className="mt-4 rounded-2xl bg-slate-50 p-4">
                <button type="button" onClick={() => setResultsOpen(open => !open)} aria-expanded={resultsOpen} className="flex min-h-11 w-full items-center justify-between gap-3 text-left">
                  <span className="flex items-center gap-2 text-lg font-black text-[#0b2a5b]"><Globe2 className="h-5 w-5" /> {t.resultsTitle}</span>
                  <ChevronDown className={`h-6 w-6 shrink-0 text-slate-500 transition-transform ${resultsOpen ? "rotate-180" : ""}`} />
                </button>

                {resultsOpen && regionData && (
                <>
                <p className="mt-2 text-lg font-black leading-snug text-[#0b2a5b]">
                  {selectedChoice === worldTop.choice
                    ? t.popular(myChoiceLabel, myRegionResult?.percentage)
                    : t.choiceLine(myChoiceLabel, myRegionResult?.percentage, worldTop.label, worldTop.percentage)}
                </p>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-black uppercase tracking-wider text-slate-400"><Globe2 className="h-4 w-4" /> {region === "WORLD" ? t.worldVoted : t.resultsTitle}</div>
                    <h3 className="mt-1 text-2xl font-black text-[#0b2a5b]">{regionLabel}</h3>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => setRegion("WORLD")} className={`rounded-full px-3 py-2 text-xs font-black ${region === "WORLD" ? "bg-[#0b2a5b] text-white" : "bg-slate-100 text-slate-600"}`}>
                      🌍 World
                    </button>
                    {(apiResults?.countries || []).map(c => (
                      <button key={c.countryCode} type="button" onClick={() => setRegion(c.countryCode)} className={`rounded-full px-3 py-2 text-xs font-black ${region === c.countryCode ? "bg-[#0b2a5b] text-white" : "bg-slate-100 text-slate-600"}`}>
                        {c.countryCode}
                      </button>
                    ))}
                  </div>
                </div>

                {region !== "WORLD" && (
                  <div className="mt-4 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
                    {t.countryThreshold(COUNTRY_MINIMUM_VOTES)}
                  </div>
                )}

                <div className="mt-6 space-y-4">
                  {!regionData.meetsMinimum ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
                      <div className="font-black text-[#0b2a5b]">{t.notEnough}</div>
                      <p className="mt-1 text-sm font-semibold text-slate-500">{t.checkBack(COUNTRY_MINIMUM_VOTES)}</p>
                    </div>
                  ) : (
                    <>
                      {[
                        { key: "yes", label: t.yes, data: regionData.yes, color: "#10b981", mine: selectedChoice === "yes" },
                        { key: "no", label: t.no, data: regionData.no, color: "#ef4444", mine: selectedChoice === "no" },
                      ].map(row => (
                        <div key={row.key}>
                          <div className="mb-1.5 flex items-start justify-between gap-3">
                            <div className="flex min-w-0 items-start gap-2">
                              <span className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-black ${row.mine ? "text-white" : "bg-slate-100 text-slate-600"}`} style={row.mine ? { background: row.color } : undefined}>
                                {row.key === "yes" ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
                              </span>
                              <span className={`${row.mine ? "font-black" : "font-bold"} leading-5 text-[#0b2a5b]`}>{row.label}</span>
                            </div>
                            <span className="shrink-0 text-lg font-black text-[#0b2a5b]">{row.data.percentage}%</span>
                          </div>
                          <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                            <div className="h-full rounded-full transition-all" style={{ width: `${row.data.percentage}%`, background: row.color }} />
                          </div>
                          <div className="mt-1 text-right text-[11px] font-semibold text-slate-400">{row.data.votes.toLocaleString()} {t.votes}</div>
                        </div>
                      ))}
                      <div className="text-right text-xs font-black text-slate-500">{regionData.totalVotes.toLocaleString()} {t.votes}</div>
                    </>
                  )}
                </div>

                <div className="mt-7 flex items-center gap-3 rounded-2xl bg-blue-50 p-4 text-sm font-semibold text-[#0b2a5b]">
                  <Users className="h-5 w-5 shrink-0 text-blue-600" />
                  {t.locked}
                </div>
                </>
                )}
              </div>
              <button type="button" onClick={nextQuestion} className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#0b2a5b] px-5 font-black text-white">
                {t.anotherQuestion} <ArrowRight className="h-5 w-5" />
              </button>
              <button type="button" onClick={() => setBrowserOpen(true)} className="mt-3 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-slate-100 px-5 font-black text-[#0b2a5b]">
                <Search className="h-4 w-4" /> {t.browseQuestions}
              </button>
            </section>
          </div>
        )}

        {questions && questions.length > 1 && !submitted && question && (
          <section className="mt-6 rounded-3xl bg-white p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-black uppercase tracking-[.2em] text-slate-400">{t.anotherQuestion}</div>
                  <button type="button" onClick={() => setBrowserOpen(true)} className="inline-flex min-h-11 items-center gap-1 rounded-xl px-3 text-xs font-black text-[#0b2a5b] hover:bg-slate-100">
                    {t.seeAll} <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
                <p className="mt-1 max-w-[1400px] font-black text-[#0b2a5b]">{questions[(questionIndex + 1) % questions.length].question}</p>
              </div>
              <button type="button" onClick={nextQuestion} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-slate-100 px-4 text-sm font-black text-[#0b2a5b]">
                {t.open} <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </section>
        )}

        <div className="mt-6 flex items-center justify-center gap-2 text-xs font-semibold text-slate-400">
          <MessageCircleQuestion className="h-4 w-4" />
          {questions ? t.footer(questions.length) : ""}
        </div>
        <p className="mt-3 text-center text-xs font-semibold text-slate-400">Copyright © 2026 EPS Venture Group. All rights reserved.</p>
      </main>
    </div>
  );
}
