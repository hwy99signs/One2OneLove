import {websiteText} from '@/utils/website-translations.mjs';
import {useLanguage} from '@/Layout';
import React, { useState } from "react";
import { Check, Flag, Send, X } from "lucide-react";
import { getVisitorId } from "@/lib/whatShouldTheyDo";

// Small "Report a problem" tab carried on every game's main page
// (owner order 2026-12-16). Placement (owner standard, fixed 2026-12-16):
// the tab renders IN FLOW as its own right-aligned row at the top of the
// game page — never position:fixed. A fixed bottom-right pill failed the
// live phone-width visual pass on Scrabluko: at scroll 0 it covered the
// # ROUNDS / LEVEL setup dropdowns inside the game iframe, and scrolled
// down it covered the START button. In flow, the tab occupies its own
// space and cannot touch or cover any control at any scroll position.
// Submissions POST to /api/report-problem, which emails the report to the
// O2OL tech support inbox Muse monitors.
export default function ReportProblem({ game, gameLabel }) {
  const {currentLanguage}=useLanguage();
  const tr=key=>websiteText(key,currentLanguage);
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    if (sending) return;
    setError("");
    if (message.trim().length < 10) {
      setError("Please describe the problem (at least 10 characters).");
      return;
    }
    setSending(true);
    try {
      const response = await fetch("/api/report-problem", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          game,
          message: message.trim(),
          email: email.trim() || undefined,
          visitorId: getVisitorId(),
          pageUrl: window.location.href,
        }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.ok) {
        throw new Error(payload?.error?.message || "Your report could not be sent. Please try again.");
      }
      setSent(true);
    } catch (err) {
      setError("Your report could not be sent. Please try again.");
    } finally {
      setSending(false);
    }
  }

  function close() {
    setOpen(false);
    setSent(false);
    setError("");
    setMessage("");
    setEmail("");
  }

  return (
    <>
      <div className="flex justify-end px-3 pt-3 sm:px-5">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-full bg-slate-900/80 px-3 py-1.5 text-xs font-bold text-white shadow-lg backdrop-blur transition hover:bg-slate-900"
          aria-label={tr("Report a problem")}
        >
          <Flag className="h-3.5 w-3.5" /> {tr("Report a problem")}
        </button>
      </div>

      {open && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 p-3 sm:items-center" role="dialog" aria-modal="true" aria-label={tr("Report a problem")}>
          <div className="w-full max-w-md rounded-3xl bg-white p-5 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-[#17345f]">{tr("Report a problem")}</h2>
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
                <p className="mt-3 font-bold text-[#17345f]">{tr("Thank you — your report was sent to our tech support team.")}</p>
                <button type="button" onClick={close} className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-2xl bg-[#102f60] px-5 font-black text-white">
                  {tr("Close")}
                </button>
              </div>
            ) : (
              <>
                <label className="mt-4 block text-sm font-bold text-[#17345f]" htmlFor={`rp-message-${game}`}>{tr("What went wrong?")}</label>
                <textarea
                  id={`rp-message-${game}`}
                  value={message}
                  onChange={e => setMessage(e.target.value)}
                  rows={4}
                  maxLength={2000}
                  placeholder={tr("Tell us what happened…")}
                  className="mt-1.5 w-full rounded-2xl border border-slate-300 px-3 py-2.5 text-base text-slate-900 outline-none focus:border-[#102f60]"
                />
                <label className="mt-3 block text-sm font-bold text-[#17345f]" htmlFor={`rp-email-${game}`}>{tr("Your email (optional, if you want a reply)")}</label>
                <input
                  id={`rp-email-${game}`}
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  maxLength={320}
                  placeholder="you@example.com"
                  className="mt-1.5 w-full rounded-2xl border border-slate-300 px-3 py-2.5 text-base text-slate-900 outline-none focus:border-[#102f60]"
                />
                {error && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{tr(error)}</p>}
                <button
                  type="button"
                  onClick={submit}
                  disabled={sending}
                  className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#102f60] px-5 font-black text-white disabled:opacity-60"
                >
                  <Send className="h-4 w-4" /> {sending ? tr("Sending…") : tr("Send report")}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
