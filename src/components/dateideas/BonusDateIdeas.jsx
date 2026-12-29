import React, { useEffect, useState } from "react";
import { Gift, Clock } from "lucide-react";
import { useLanguage } from "@/Layout";

// "Bonus Date Ideas" (owner design 2026-12-28): a section of the Date
// Ideas page that is separate from the 52 weekly library dates. Bonus
// ideas go out to FREE email list subscribers FIRST (in the weekly
// email) and only appear here after they have been published — the
// public API (/api/date-idea-bonus) serves published bonuses only, so
// an emailed-but-unpublished bonus never shows on this page.
const COPY = {
  en: {
    title: "Bonus Date Ideas",
    message: "Bonus date ideas go to our FREE email list subscribers first — they land in subscribers' inboxes before they ever show up here. Join the list and you'll see every bonus idea before it appears on this page.",
    join: "Join the FREE Email List",
    empty: "The first bonus date idea is on its way to subscribers soon — join the list above so you see it first.",
    bonusTag: "BONUS",
    planOn: "Plan on",
  },
  es: {
    title: "Ideas de Citas Extra",
    message: "Las ideas de citas extra llegan primero a los suscriptores de nuestra lista de correo GRATUITA: llegan a su correo antes de aparecer aquí. Únete a la lista y verás cada idea extra antes de que aparezca en esta página.",
    join: "Unirme a la Lista GRATUITA",
    empty: "La primera idea de cita extra va en camino a los suscriptores muy pronto — únete a la lista de arriba para verla primero.",
    bonusTag: "EXTRA",
    planOn: "Duración",
  },
  fr: {
    title: "Idées de Rendez-vous Bonus",
    message: "Les idées de rendez-vous bonus partent d'abord aux abonnés de notre liste e-mail GRATUITE — elles arrivent dans leur boîte avant d'apparaître ici. Rejoignez la liste et vous verrez chaque idée bonus avant qu'elle n'apparaisse sur cette page.",
    join: "Rejoindre la Liste GRATUITE",
    empty: "La première idée de rendez-vous bonus arrive bientôt chez les abonnés — rejoignez la liste ci-dessus pour la voir en premier.",
    bonusTag: "BONUS",
    planOn: "Durée",
  },
  it: {
    title: "Idee Bonus per Appuntamenti",
    message: "Le idee bonus per appuntamenti arrivano prima agli iscritti alla nostra lista e-mail GRATUITA — nella loro casella di posta prima di comparire qui. Iscriviti alla lista e vedrai ogni idea bonus prima che appaia su questa pagina.",
    join: "Iscriviti alla Lista GRATUITA",
    empty: "La prima idea bonus sta per arrivare agli iscritti — iscriviti alla lista qui sopra per vederla per primo.",
    bonusTag: "BONUS",
    planOn: "Durata",
  },
  de: {
    title: "Bonus-Date-Ideen",
    message: "Bonus-Date-Ideen gehen zuerst an die Abonnenten unserer KOSTENLOSEN E-Mail-Liste — sie landen in ihrem Postfach, bevor sie hier erscheinen. Trag dich in die Liste ein und du siehst jede Bonus-Idee, bevor sie auf dieser Seite erscheint.",
    join: "Der KOSTENLOSEN Liste beitreten",
    empty: "Die erste Bonus-Date-Idee ist bald auf dem Weg zu den Abonnenten — trag dich oben in die Liste ein, damit du sie zuerst siehst.",
    bonusTag: "BONUS",
    planOn: "Dauer",
  },
  nl: {
    title: "Bonus Date-ideeën",
    message: "Bonus date-ideeën gaan eerst naar de abonnees van onze GRATIS e-maillijst — ze belanden in hun inbox voordat ze hier verschijnen. Schrijf je in voor de lijst en je ziet elk bonusidee voordat het op deze pagina verschijnt.",
    join: "Word lid van de GRATIS lijst",
    empty: "Het eerste bonus date-idee is binnenkort onderweg naar abonnees — schrijf je hierboven in voor de lijst, dan zie je het als eerste.",
    bonusTag: "BONUS",
    planOn: "Duur",
  },
  pt: {
    title: "Ideias de Encontros Bônus",
    message: "As ideias de encontros bônus vão primeiro para os assinantes da nossa lista de e-mail GRATUITA — elas chegam à caixa de entrada deles antes de aparecer aqui. Entre para a lista e você verá cada ideia bônus antes de ela aparecer nesta página.",
    join: "Entrar na Lista GRATUITA",
    empty: "A primeira ideia de encontro bônus está a caminho dos assinantes em breve — entre para a lista acima para vê-la primeiro.",
    bonusTag: "BÔNUS",
    planOn: "Duração",
  },
};

export default function BonusDateIdeas() {
  const { currentLanguage } = useLanguage();
  const t = COPY[currentLanguage] || COPY.en;
  const [ideas, setIdeas] = useState(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/date-idea-bonus")
      .then((res) => res.json().catch(() => null))
      .then((payload) => {
        if (!cancelled) setIdeas(Array.isArray(payload?.ideas) ? payload.ideas : []);
      })
      .catch(() => {
        if (!cancelled) setIdeas([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section aria-label={t.title} className="date-library-bonus-card mt-12">
      <div className="date-library-card-frame rounded-3xl bg-gradient-to-r from-amber-400 to-yellow-500 p-[2px] shadow-xl">
        <div className="date-library-card-body rounded-[calc(1.5rem-2px)] bg-white px-5 py-7 sm:px-8">
          <div className="date-library-card-heading flex flex-col items-center gap-4 text-center">
            <div className="date-library-card-icon inline-flex items-center justify-center w-14 h-14 bg-gradient-to-br from-amber-400 to-yellow-500 rounded-full shadow-lg shrink-0">
              <Gift className="w-7 h-7 text-white" />
            </div>
            <div>
              <h2 className="text-3xl font-bold text-gray-900 mb-2">{t.title}</h2>
              <p className="text-base text-gray-600 max-w-2xl mx-auto">{t.message}</p>
            </div>
            <a
              href="#email-list-signup"
              className="inline-flex items-center px-5 py-2.5 rounded-full bg-gradient-to-r from-amber-400 to-yellow-500 text-white font-bold shadow-md hover:from-amber-500 hover:to-yellow-600 transition-all"
            >
              {t.join}
            </a>
          </div>

          {ideas === null ? null : ideas.length === 0 ? (
            <p className="text-center text-gray-500 mt-6">{t.empty}</p>
          ) : (
            <div className="date-library-bonus-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-7 text-left">
              {ideas.map((idea) => (
                <article
                  key={idea.id}
                  className="rounded-xl border border-amber-200 bg-amber-50/60 px-4 py-3"
                >
                  <span className="inline-block rounded-full bg-gradient-to-r from-amber-400 to-yellow-500 text-white text-[11px] font-bold px-2 py-0.5 mb-2">
                    {t.bonusTag}
                  </span>
                  <h3 className="font-bold text-gray-900 leading-snug mb-1">{idea.title}</h3>
                  <p className="text-sm text-gray-600 leading-relaxed">{idea.description}</p>
                  {idea.duration ? (
                    <p className="flex items-center gap-1.5 text-sm text-gray-500 mt-2">
                      <Clock className="w-4 h-4" /> {t.planOn}: {idea.duration}
                    </p>
                  ) : null}
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
