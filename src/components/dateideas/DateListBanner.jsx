import './date-list-banner.css';
import {campaignText} from './campaign-translations.mjs';

import {CampaignBannerLogos} from './CampaignPageBanner';
import {LOCALIZED_HERO_COPY} from '../home/localized-campaign-copy.mjs';

const LIST_COPY={
 en:{challenge:'52 Dates in 52 Weeks',couple:'Couples Date List',solo:'I DATE ME! — Solo Date List',coupleLine:'Make time for each other. Create 52 new memories together.',soloLine:'Make time for yourself. Discover 52 ways to enjoy your own company.'},
 es:{challenge:LOCALIZED_HERO_COPY.es.title,couple:'Lista de citas en pareja',solo:'I DATE ME! — Citas individuales',coupleLine:'Dediquen tiempo el uno al otro. Creen 52 nuevos recuerdos juntos.',soloLine:'Dedícate tiempo. Descubre 52 maneras de disfrutar de tu propia compañía.'},
 fr:{challenge:LOCALIZED_HERO_COPY.fr.title,couple:'Liste des rendez-vous en couple',solo:'I DATE ME! — Rendez-vous en solo',coupleLine:'Prenez du temps l’un pour l’autre. Créez 52 nouveaux souvenirs ensemble.',soloLine:'Prenez du temps pour vous. Découvrez 52 façons d’apprécier votre propre compagnie.'},
 it:{challenge:LOCALIZED_HERO_COPY.it.title,couple:'Lista degli appuntamenti di coppia',solo:'I DATE ME! — Appuntamenti in solitaria',coupleLine:'Dedicatevi del tempo. Create insieme 52 nuovi ricordi.',soloLine:'Dedica del tempo a te. Scopri 52 modi per goderti la tua compagnia.'},
 de:{challenge:LOCALIZED_HERO_COPY.de.title,couple:'Liste der Dates für Paare',solo:'I DATE ME! — Solo-Dates',coupleLine:'Nehmt euch Zeit füreinander. Schafft gemeinsam 52 neue Erinnerungen.',soloLine:'Nimm dir Zeit für dich. Entdecke 52 Möglichkeiten, deine eigene Gesellschaft zu genießen.'}
};
export default function DateListBanner({track,language='en',title}){
 const solo=track==='solo';
 const copy=LIST_COPY[language]||LIST_COPY.en;
 return <section lang={language} data-date-list-banner={track} className={'date-list-banner '+(solo?'date-list-banner-solo':'date-list-banner-couples')} aria-label={title}>
  <img className="date-list-banner-photo" src={'/assets/campaign/'+(solo?'solo':'couples')+'-date-list-photo.webp'} alt="" width={solo?718:1400} height={solo?887:631} decoding="async"/>
  <div className="date-list-banner-copy">
  <CampaignBannerLogos>
   <div className="date-list-banner-challenge" aria-label={copy.challenge}>
    <div className="date-list-challenge-line"><span className="date-list-gold-number">52</span><span>{language==='en'?'DATES IN':(LOCALIZED_HERO_COPY[language]||LOCALIZED_HERO_COPY.es).line1}</span></div>
    <div className="date-list-challenge-line"><span className="date-list-gold-number">52</span><span>{language==='en'?'WEEKS':(LOCALIZED_HERO_COPY[language]||LOCALIZED_HERO_COPY.es).line2}</span></div>
   </div>
   <h1 data-campaign-section={track} aria-label={title}><span className="date-list-title-ribbon">{solo?campaignText('I DATE ME!',language):(language==='en'?'Couples':copy.couple)}</span><span className="date-list-gold-ribbon">{({en:'DATE LIST',es:'LISTA DE CITAS',fr:'LISTE DE RENDEZ-VOUS',it:'LISTA APPUNTAMENTI',de:'DATE-LISTE'})[language]||'DATE LIST'}</span></h1>
  </CampaignBannerLogos>
  </div>
 </section>;
}
