import React, { useState } from "react";
import { Mail, Loader2, CheckCircle2, AlertCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/Layout";

// "Join the FREE email list" — guest signup for the 52 Dates in 52 Weeks
// Challenge (owner order 2026-12-27). No account or sign-in: a first name
// and an email, then a double opt-in confirmation email does the rest.
// The result notice stays on screen until the visitor closes it.
const COPY = {
  en: {
    eyebrow: "52 Dates in 52 Weeks Challenge",
    title: "Get the Weekly Date Idea by Email",
    body: "Join the FREE One2OneLove email list and get one date idea in your inbox every week of the challenge — ready for your next date night.",
    firstNameLabel: "First name",
    firstNamePlaceholder: "Your first name",
    emailLabel: "Email address",
    emailPlaceholder: "you@email.com",
    submit: "Join the FREE Email List",
    submitting: "Joining…",
    finePrint: "Always free. One email a week. Unsubscribe anytime — we never share your email.",
    nameRequired: "Please tell us your first name.",
    emailInvalid: "Please enter a valid email address.",
    pending: (email) => `You're almost in! We just sent a confirmation email to ${email}. Click the link in that email to confirm your spot on the list.`,
    already: (email) => `Good news — ${email} is already on the list. You're all set for the weekly date idea.`,
    failed: "Something went wrong and your signup didn't go through. Please try again in a moment.",
    close: "Close",
  },
  es: {
    eyebrow: "Reto 52 Citas en 52 Semanas",
    title: "Recibe la Idea de Cita Semanal por Correo",
    body: "Únete a la lista de correo GRATUITA de One2OneLove y recibe una idea de cita en tu correo cada semana del reto, lista para tu próxima noche de cita.",
    firstNameLabel: "Nombre",
    firstNamePlaceholder: "Tu nombre",
    emailLabel: "Correo electrónico",
    emailPlaceholder: "tu@correo.com",
    submit: "Unirme a la Lista GRATUITA",
    submitting: "Uniéndome…",
    finePrint: "Siempre gratis. Un correo por semana. Cancela cuando quieras — nunca compartimos tu correo.",
    nameRequired: "Por favor dinos tu nombre.",
    emailInvalid: "Por favor ingresa un correo electrónico válido.",
    pending: (email) => `¡Ya casi estás dentro! Te enviamos un correo de confirmación a ${email}. Haz clic en el enlace de ese correo para confirmar tu lugar en la lista.`,
    already: (email) => `Buenas noticias — ${email} ya está en la lista. Ya tienes todo listo para la idea de cita semanal.`,
    failed: "Algo salió mal y tu registro no se completó. Inténtalo de nuevo en un momento.",
    close: "Cerrar",
  },
  fr: {
    eyebrow: "Défi 52 Rendez-vous en 52 Semaines",
    title: "Recevez l'Idée de Rendez-vous Hebdomadaire par E-mail",
    body: "Rejoignez la liste e-mail GRATUITE de One2OneLove et recevez une idée de rendez-vous dans votre boîte chaque semaine du défi, prête pour votre prochaine soirée.",
    firstNameLabel: "Prénom",
    firstNamePlaceholder: "Votre prénom",
    emailLabel: "Adresse e-mail",
    emailPlaceholder: "vous@email.com",
    submit: "Rejoindre la Liste GRATUITE",
    submitting: "Inscription…",
    finePrint: "Toujours gratuit. Un e-mail par semaine. Désinscription à tout moment — nous ne partageons jamais votre e-mail.",
    nameRequired: "Veuillez nous indiquer votre prénom.",
    emailInvalid: "Veuillez saisir une adresse e-mail valide.",
    pending: (email) => `Vous y êtes presque ! Nous venons d'envoyer un e-mail de confirmation à ${email}. Cliquez sur le lien dans cet e-mail pour confirmer votre place sur la liste.`,
    already: (email) => `Bonne nouvelle — ${email} est déjà sur la liste. Tout est prêt pour l'idée de rendez-vous hebdomadaire.`,
    failed: "Un problème est survenu et votre inscription n'a pas abouti. Veuillez réessayer dans un instant.",
    close: "Fermer",
  },
  it: {
    eyebrow: "Sfida 52 Appuntamenti in 52 Settimane",
    title: "Ricevi l'Idea per l'Appuntamento Settimanale via Email",
    body: "Iscriviti alla lista email GRATUITA di One2OneLove e ricevi un'idea per un appuntamento nella tua casella ogni settimana della sfida, pronta per la tua prossima serata.",
    firstNameLabel: "Nome",
    firstNamePlaceholder: "Il tuo nome",
    emailLabel: "Indirizzo email",
    emailPlaceholder: "tu@email.com",
    submit: "Iscriviti alla Lista GRATUITA",
    submitting: "Iscrizione…",
    finePrint: "Sempre gratuito. Un'email a settimana. Disiscrizione in qualsiasi momento — non condividiamo mai la tua email.",
    nameRequired: "Dicci il tuo nome, per favore.",
    emailInvalid: "Inserisci un indirizzo email valido.",
    pending: (email) => `Ci sei quasi! Abbiamo appena inviato un'email di conferma a ${email}. Fai clic sul link in quell'email per confermare il tuo posto nella lista.`,
    already: (email) => `Buone notizie — ${email} è già nella lista. È tutto pronto per l'idea di appuntamento settimanale.`,
    failed: "Qualcosa è andato storto e la tua iscrizione non è andata a buon fine. Riprova tra un momento.",
    close: "Chiudi",
  },
  de: {
    eyebrow: "Challenge: 52 Dates in 52 Wochen",
    title: "Die wöchentliche Date-Idee per E-Mail erhalten",
    body: "Tragen Sie sich in die KOSTENLOSE One2OneLove E-Mail-Liste ein und erhalten Sie jede Woche der Challenge eine Date-Idee in Ihr Postfach — bereit für Ihren nächsten Date-Abend.",
    firstNameLabel: "Vorname",
    firstNamePlaceholder: "Ihr Vorname",
    emailLabel: "E-Mail-Adresse",
    emailPlaceholder: "sie@email.com",
    submit: "Der KOSTENLOSEN Liste beitreten",
    submitting: "Wird eingetragen…",
    finePrint: "Immer kostenlos. Eine E-Mail pro Woche. Jederzeit abbestellbar — wir geben Ihre E-Mail nie weiter.",
    nameRequired: "Bitte teilen Sie uns Ihren Vornamen mit.",
    emailInvalid: "Bitte geben Sie eine gültige E-Mail-Adresse ein.",
    pending: (email) => `Sie sind fast dabei! Wir haben gerade eine Bestätigungs-E-Mail an ${email} gesendet. Klicken Sie auf den Link in dieser E-Mail, um Ihren Platz auf der Liste zu bestätigen.`,
    already: (email) => `Gute Nachrichten — ${email} steht bereits auf der Liste. Für die wöchentliche Date-Idee ist alles bereit.`,
    failed: "Etwas ist schiefgelaufen und Ihre Anmeldung wurde nicht abgeschlossen. Bitte versuchen Sie es gleich noch einmal.",
    close: "Schließen",
  },
  nl: {
    eyebrow: "Uitdaging: 52 Dates in 52 Weken",
    title: "Ontvang het Wekelijkse Date-idee per E-mail",
    body: "Schrijf u in voor de GRATIS One2OneLove e-maillijst en ontvang elke week van de uitdaging een date-idee in uw inbox — klaar voor uw volgende date-avond.",
    firstNameLabel: "Voornaam",
    firstNamePlaceholder: "Uw voornaam",
    emailLabel: "E-mailadres",
    emailPlaceholder: "u@email.com",
    submit: "Inschrijven voor de GRATIS Lijst",
    submitting: "Inschrijven…",
    finePrint: "Altijd gratis. Eén e-mail per week. Altijd uitschrijven mogelijk — wij delen uw e-mail nooit.",
    nameRequired: "Vertel ons uw voornaam.",
    emailInvalid: "Voer een geldig e-mailadres in.",
    pending: (email) => `U bent er bijna! We hebben zojuist een bevestigingsmail gestuurd naar ${email}. Klik op de link in die e-mail om uw plek op de lijst te bevestigen.`,
    already: (email) => `Goed nieuws — ${email} staat al op de lijst. U bent helemaal klaar voor het wekelijkse date-idee.`,
    failed: "Er is iets misgegaan en uw inschrijving is niet voltooid. Probeer het zo opnieuw.",
    close: "Sluiten",
  },
  pt: {
    eyebrow: "Desafio 52 Encontros em 52 Semanas",
    title: "Receba a Ideia de Encontro Semanal por E-mail",
    body: "Entre para a lista de e-mail GRATUITA da One2OneLove e receba uma ideia de encontro na sua caixa de entrada toda semana do desafio — pronta para a sua próxima noite de encontro.",
    firstNameLabel: "Nome",
    firstNamePlaceholder: "Seu nome",
    emailLabel: "Endereço de e-mail",
    emailPlaceholder: "voce@email.com",
    submit: "Entrar para a Lista GRATUITA",
    submitting: "Entrando…",
    finePrint: "Sempre gratuito. Um e-mail por semana. Cancele quando quiser — nunca compartilhamos seu e-mail.",
    nameRequired: "Diga-nos o seu nome, por favor.",
    emailInvalid: "Insira um endereço de e-mail válido.",
    pending: (email) => `Você está quase dentro! Acabamos de enviar um e-mail de confirmação para ${email}. Clique no link desse e-mail para confirmar seu lugar na lista.`,
    already: (email) => `Boas notícias — ${email} já está na lista. Está tudo pronto para a ideia de encontro semanal.`,
    failed: "Algo deu errado e sua inscrição não foi concluída. Tente novamente em um momento.",
    close: "Fechar",
  },
};

export default function EmailListSignup() {
  const { currentLanguage } = useLanguage();
  const t = COPY[currentLanguage] || COPY.en;

  const [firstName, setFirstName] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState(""); // honeypot — humans never see or fill this
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState(null); // { kind: 'success' | 'error', text }

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    const name = firstName.trim();
    const address = email.trim().toLowerCase();
    if (!name) {
      setNotice({ kind: "error", text: t.nameRequired });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(address) || address.length > 320) {
      setNotice({ kind: "error", text: t.emailInvalid });
      return;
    }

    setSubmitting(true);
    setNotice(null);
    try {
      const response = await fetch("/api/email-list/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ firstName: name, email: address, website }),
      });
      const payload = await response.json().catch(() => null);
      if (response.ok && payload?.ok) {
        setNotice({
          kind: "success",
          text: payload.state === "already_subscribed" ? t.already(address) : t.pending(address),
        });
        setFirstName("");
        setEmail("");
      } else {
        setNotice({ kind: "error", text: payload?.error?.message || t.failed });
      }
    } catch {
      setNotice({ kind: "error", text: t.failed });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="email-list-signup" aria-label={t.title} className="date-library-email-card mb-10">
      <div className="date-library-card-frame rounded-3xl bg-gradient-to-r from-pink-500 to-purple-600 p-[2px] shadow-xl">
        <div className="date-library-card-body rounded-[calc(1.5rem-2px)] bg-white px-5 py-7 sm:px-8">
          <div className="date-library-card-heading flex flex-col items-center gap-5 text-center">
            <div className="date-library-card-icon inline-flex items-center justify-center w-14 h-14 bg-gradient-to-br from-pink-500 to-purple-600 rounded-full shadow-lg shrink-0">
              <Mail className="w-7 h-7 text-white" />
            </div>
            <div>
              <p className="text-sm font-bold uppercase tracking-widest text-pink-600 mb-1">{t.eyebrow}</p>
              <h2 className="text-3xl font-bold text-gray-900 mb-2">{t.title}</h2>
              <p className="text-lg text-gray-600 max-w-2xl mx-auto">{t.body}</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="date-library-signup-form mt-6" noValidate>
            <div className="date-library-form-grid grid grid-cols-1 md:grid-cols-[1fr_1.4fr_auto] gap-3 items-end max-w-3xl mx-auto">
              <div className="text-left">
                <label htmlFor="email-list-first-name" className="block text-base font-semibold text-gray-800 mb-1">
                  {t.firstNameLabel}
                </label>
                <Input
                  id="email-list-first-name"
                  type="text"
                  autoComplete="given-name"
                  maxLength={80}
                  value={firstName}
                  onChange={(event) => setFirstName(event.target.value)}
                  placeholder={t.firstNamePlaceholder}
                  className="h-12 text-base"
                  disabled={submitting}
                />
              </div>
              <div className="text-left">
                <label htmlFor="email-list-email" className="block text-base font-semibold text-gray-800 mb-1">
                  {t.emailLabel}
                </label>
                <Input
                  id="email-list-email"
                  type="email"
                  autoComplete="email"
                  maxLength={320}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder={t.emailPlaceholder}
                  className="h-12 text-base"
                  disabled={submitting}
                />
              </div>
              <Button
                type="submit"
                disabled={submitting}
                className="h-12 px-6 text-base bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-600 hover:to-purple-700 whitespace-nowrap"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                    {t.submitting}
                  </>
                ) : (
                  t.submit
                )}
              </Button>
            </div>

            {/* Honeypot: off-screen, skipped by humans and screen readers. */}
            <div aria-hidden="true" style={{ position: "absolute", left: "-9999px", width: 1, height: 1, overflow: "hidden" }}>
              <label>
                Website
                <input
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={website}
                  onChange={(event) => setWebsite(event.target.value)}
                />
              </label>
            </div>

            {notice && (
              <div
                role="status"
                className={`relative max-w-3xl mx-auto mt-5 rounded-2xl border px-5 py-4 text-left flex items-start gap-3 ${
                  notice.kind === "success"
                    ? "bg-green-50 border-green-300 text-green-900"
                    : "bg-red-50 border-red-300 text-red-900"
                }`}
              >
                {notice.kind === "success" ? (
                  <CheckCircle2 className="w-6 h-6 shrink-0 mt-0.5 text-green-600" />
                ) : (
                  <AlertCircle className="w-6 h-6 shrink-0 mt-0.5 text-red-600" />
                )}
                <p className="text-base leading-relaxed pr-8">{notice.text}</p>
                <button
                  type="button"
                  onClick={() => setNotice(null)}
                  aria-label={t.close}
                  className="absolute top-3 right-3 text-gray-500 hover:text-gray-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            )}

            <p className="text-center text-sm text-gray-500 mt-4">{t.finePrint}</p>
          </form>
        </div>
      </div>
    </section>
  );
}
