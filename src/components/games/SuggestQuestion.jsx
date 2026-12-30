import {websiteText} from '@/utils/website-translations.mjs';
import {useLanguage} from '@/Layout';
import React, { useState } from "react";
import { Check, Lightbulb, Send, X } from "lucide-react";
import { getVisitorId } from "@/lib/whatShouldTheyDo";

// Small "Suggest a question" tab INSIDE a game (owner order 2026-12-16:
// the tab lives inside the game itself — not across the game card and not
// on the games hub). Placement follows the ReportProblem standard: the tab
// renders IN FLOW in its own row, never position:fixed, so it cannot touch
// or cover any control at any scroll position. Submissions POST to
// /api/suggest-question, which emails the suggestion to the monitored O2OL
// tech support inbox for review — a suggestion never goes live in the game
// on its own.
export default function SuggestQuestion({ game, gameLabel }) {
  const {currentLanguage}=useLanguage();
  const tr=key=>websiteText(key,currentLanguage);
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    if (sending) return;
    setError("");
    if (question.trim().length < 10) {
      setError("Please write your question (at least 10 characters).");
      return;
    }
    setSending(true);
    try {
      const response = await fetch("/api/suggest-question", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          game,
          question: question.trim(),
          email: email.trim() || undefined,
          visitorId: getVisitorId(),
          pageUrl: window.location.href,
        }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.ok) {
        throw new Error(payload?.error?.message || "Your suggestion could not be sent. Please try again.");
      }
      setSent(true);
    } catch (err) {
      setError("Your suggestion could not be sent. Please try again.");
    } finally {
      setSending(false);
    }
  }

  function close() {
    setOpen(false);
    setSent(false);
    setError("");
    setQuestion("");
    setEmail("");
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#b8860b] px-3 text-center text-sm font-black text-white"
        aria-label={tr("Suggest a question")}
      >
        <Lightbulb className="h-4 w-4" /> {tr("Suggest a Question")}
      </button>

      {open && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 p-3 sm:items-center" role="dialog" aria-modal="true" aria-label={tr("Suggest a question")}>
          <div className="w-full max-w-md rounded-3xl bg-white p-5 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-[#17345f]">{tr("Suggest a question")}</h2>
                <p className="mt-0.5 text-sm font-semibold text-slate-500">{tr("Game:")} {gameLabel}</p>
              </div>
              <button type="button" onClick={close} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200" aria-label={tr("Close")}>
                <X className="h-5 w-5" />
              </button>
            </div>

            {sent ? (
              <div className="py-6 text-center">
                <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-emerald-100 text-emerald-700">
                  <Check className="h-6 w-6" />
                </div>
                <p className="mt-3 font-bold text-[#17345f]">{tr("Thank you — your question was sent to our team for review.")}</p>
                <button type="button" onClick={close} className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-2xl bg-[#102f60] px-5 font-black text-white">
                  {tr("Close")}
                </button>
              </div>
            ) : (
              <>
                <label className="mt-4 block text-sm font-bold text-[#17345f]" htmlFor={`sq-question-${game}`}>{tr("Your yes-or-no question for the world")}</label>
                <textarea
                  id={`sq-question-${game}`}
                  value={question}
                  onChange={e => setQuestion(e.target.value)}
                  rows={3}
                  maxLength={500}
                  placeholder={tr("Should …?")}
                  className="mt-1.5 w-full rounded-2xl border border-slate-300 px-3 py-2.5 text-base text-slate-900 outline-none focus:border-[#102f60]"
                />
                <label className="mt-3 block text-sm font-bold text-[#17345f]" htmlFor={`sq-email-${game}`}>{tr("Your email (optional, if you want a reply)")}</label>
                <input
                  id={`sq-email-${game}`}
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  maxLength={320}
                  placeholder="you@example.com"
                  className="mt-1.5 w-full rounded-2xl border border-slate-300 px-3 py-2.5 text-base text-slate-900 outline-none focus:border-[#102f60]"
                />
                <p className="mt-3 text-xs font-semibold text-slate-400">{tr("Suggestions are reviewed by our team first — they do not appear in the game automatically.")}</p>
                {error && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{tr(error)}</p>}
                <button
                  type="button"
                  onClick={submit}
                  disabled={sending}
                  className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#102f60] px-5 font-black text-white disabled:opacity-60"
                >
                  <Send className="h-4 w-4" /> {sending ? tr("Sending…") : tr("Send suggestion")}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
