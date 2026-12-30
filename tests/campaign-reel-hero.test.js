import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../src/components/dateideas/CampaignReelHero.jsx',import.meta.url),'utf8');
const overview=readFileSync(new URL('../src/components/dateideas/BonusDates2027.jsx',import.meta.url),'utf8');
const page=readFileSync(new URL('../src/pages/DateIdeas.jsx',import.meta.url),'utf8');
test('campaign hero uses approved brand strip and existing separate routes',()=>{
 assert.ok(!source.includes("<CampaignBrandStrip />"));
 for(const key of ['couples','solo','subscribe'])assert.ok(source.includes('/DateIdeas?section='+key));
 assert.ok(page.includes("<CampaignReelHero language={currentLanguage}/>"));
 assert.ok(page.includes('language={currentLanguage}'));
});
test('reel includes loop, muted inline playback, owner-approved control-free presentation, reduced motion and safe media availability check',()=>{
 for(const required of ['muted loop playsInline','prefers-reduced-motion','autoPlay={!reduceMotion}','aria-label="52 Dates in 52 Weeks — One2OneLove and MyMatchIQ"','video.current?.pause()',"method:'HEAD'",'content-type','setFailed(true)','posterFailed'])assert.ok(source.includes(required),required);
 assert.ok(source.includes('/assets/campaign/52_dates_hero_optimized.mp4'));
 assert.ok(!source.includes('<button')); // Owner-approved control-free reel; retain reduced-motion behavior.
});

test('homepage renders campaign hero before original introduction and preserves original feature links',()=>{
 const home=readFileSync(new URL('../src/pages/Home.jsx',import.meta.url),'utf8');
 assert.ok(home.includes('<ApprovedHomeCampaignHero language={currentLanguage}/>'));
 assert.ok(home.indexOf('<ApprovedHomeCampaignHero')<home.indexOf('aria-label="One2OneLove logo animation"'));
 for(const id of ['home-hero-love-language','home-hero-love-notes','home-hero-podcasts','home-hero-date-ideas','home-hero-games'])assert.ok(home.includes(id));
});

test('home uses the exact approved reel composition with two buttons and no substitute artwork',()=>{
 const component=readFileSync(new URL('../src/components/home/ApprovedHomeCampaignHero.jsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../src/components/home/approved-home-campaign-hero.css',import.meta.url),'utf8');
 for(const part of ['/assets/campaign/52_dates_hero_optimized.mp4','/assets/campaign/52_dates_hero_poster.webp','muted loop playsInline','prefers-reduced-motion','/DateIdeas?section=couples','/DateIdeas?section=solo','if(!media.video&&!media.poster)return null'])assert.ok(component.includes(part),part);
 assert.ok(!component.includes('CampaignBrandStrip'));assert.ok(!component.includes('/DateIdeas?section=subscribe'));
 for(const part of ['aspect-ratio:16/9','object-fit:contain','#8b1246','#f4d38d','#fff9ed','#c6a05e'])assert.ok(css.includes(part),part);
});

test('owner-marked homepage removal retains only language notice and five shortcuts from old hero',()=>{
 const home=readFileSync(new URL('../src/pages/Home.jsx',import.meta.url),'utf8');
 assert.ok(!home.includes('url(${HERO})'));
 assert.ok(!home.includes('aria-label="World What Say You"'));
 assert.ok(!home.includes('/api/world-what-say-you/questions'));
 assert.ok(home.includes('{t.langs}'));
 const hero=home.indexOf('<ApprovedHomeCampaignHero');
 const shortcuts=home.indexOf('id="home-feature-shortcuts"');
 const intro=home.indexOf('aria-label="One2OneLove logo animation"');
 assert.ok(hero>=0&&shortcuts>hero&&intro>shortcuts);
 for(const id of ['home-hero-love-language','home-hero-love-notes','home-hero-podcasts','home-hero-date-ideas','home-hero-games'])assert.equal(home.split('data-analytics-id="'+id+'"').length,2);
});

test('non-English hero uses three shared backgrounds, translated overlays and original English video path',async()=>{
 const {LOCALIZED_HERO_COPY,HERO_SCENES}=await import('../src/components/home/localized-campaign-copy.mjs');
 assert.deepEqual(Object.keys(LOCALIZED_HERO_COPY),['es','fr','it','de']);
 assert.equal(HERO_SCENES.length,3);
 for(const c of Object.values(LOCALIZED_HERO_COPY))for(const key of ['line1','line2','challenge','presented','couple','solo','heading','playLabel','pauseLabel'])assert.ok(c[key]);
 const home=readFileSync(new URL('../src/components/home/ApprovedHomeCampaignHero.jsx',import.meta.url),'utf8');
 assert.ok(home.includes('<EnglishHomeCampaignHero language="en"/>'));
 const localized=readFileSync(new URL('../src/components/home/LocalizedHomeCampaignHero.jsx',import.meta.url),'utf8');
 assert.ok(localized.includes('viewBox="0 0 1280 720"'));assert.ok(localized.includes('3000'));assert.ok(!localized.includes('.mp4'));
 const manifest=JSON.parse(readFileSync(new URL('../docs/approved-campaign-reel.json',import.meta.url),'utf8'));
 assert.equal(manifest.assets['52_dates_hero_optimized.mp4'].sha256,'96b4a353944b5f4f47ec9958b95a80edad81f9effb564867f5bdc74627897ef1');
 assert.equal(Object.keys(manifest.localized_backgrounds).length,3);
});

test('translated ribbon and caption are also fitted inside original lettering bounds',()=>{
 const localized=readFileSync(new URL('../src/components/home/LocalizedHomeCampaignHero.jsx',import.meta.url),'utf8');
 assert.ok(localized.includes('Math.min(width-6,Math.round(fontSize*length*average))'));
 assert.ok(localized.includes('lengthAdjust={stretch?\'spacingAndGlyphs\':undefined}'));
});

test('owner markup requires full-width campaign and ordered compact feature strip',()=>{
 const home=readFileSync(new URL('../src/pages/Home.jsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../src/components/home/approved-home-campaign-hero.css',import.meta.url),'utf8');
 assert.ok(css.includes('.approved-home-campaign-hero{width:100%;max-width:none;margin:0;'));
 const strip=home.slice(home.indexOf('id="home-feature-shortcuts"'),home.indexOf('aria-label="One2OneLove logo animation"'));
 const order=[...strip.matchAll(/data-analytics-id="home-hero-([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(order,['podcasts','love-language','games','love-notes','date-ideas']);
 assert.ok(css.includes('grid-template-columns:repeat(5,minmax(0,1fr))'));
 assert.ok(css.includes('.home-feature-shortcuts{width:100%;margin:0;padding:8px 12px;'));
});

test('all four languages translate the first line on both campaign surfaces',async()=>{
 const {LOCALIZED_HERO_COPY}=await import('../src/components/home/localized-campaign-copy.mjs');
 assert.deepEqual(Object.fromEntries(Object.entries(LOCALIZED_HERO_COPY).map(([k,v])=>[k,v.line1])),{es:'CITAS EN',fr:'RENDEZ-VOUS EN',it:'APPUNTAMENTI IN',de:'VERABREDUNGEN IN'});
 const shared=readFileSync(new URL('../src/components/home/LocalizedHomeCampaignHero.jsx',import.meta.url),'utf8');
 assert.ok(shared.includes('export function LocalizedCampaignMedia'));
 assert.ok(shared.includes('<Letter value={copy.line1} box={scene.first}/>'));
 assert.ok(shared.includes('<LocalizedCampaignMedia language={language}/>'));
 assert.ok(source.includes('<LocalizedCampaignMedia language={language}/>'));
 assert.ok(source.includes('<EnglishCampaignReelHero compact={compact} language="en"/>'));
});

test('campaign page banner replaces duplicate logo row and matches active section',()=>{
 const banner=readFileSync(new URL('../src/components/dateideas/CampaignPageBanner.jsx',import.meta.url),'utf8');
 assert.ok(!page.includes('data-campaign-header-logos'));
 assert.ok(banner.includes('<ApprovedCampaignLogo brand="one2onelove" header/>'));
 assert.ok(banner.includes('<ApprovedCampaignLogo brand="mymatchiq" header/>'));
 assert.ok(page.includes('<CampaignPageBanner section={campaignSection} view={passportView}'));
 assert.ok(page.includes('const sectionTitle=campaignHeader.titles[CAMPAIGN_SECTIONS.indexOf(campaignSection)]'));
 assert.ok(page.includes('data-campaign-navigation className="mb-6 flex flex-wrap justify-center gap-2"'));
});

test('couples and solo sections use distinct photo banners and live translated text',()=>{
 const banner=readFileSync(new URL('../src/components/dateideas/DateListBanner.jsx',import.meta.url),'utf8');
 assert.ok(page.includes("<DateListBanner track={campaignSection} language={currentLanguage} title={sectionTitle}/>"));
 assert.ok(page.includes("['couples','solo'].includes(campaignSection)?"));
 assert.ok(banner.includes("solo?'solo':'couples'"));
 assert.ok(banner.includes('data-campaign-section={track}'));
 assert.ok(banner.includes('LIST_COPY[language]'));
 for(const name of ['solo-date-list-photo.webp','couples-date-list-photo.webp'])assert.ok(readFileSync(new URL('../public/assets/campaign/'+name,import.meta.url)).length>1000);
});

test('shared root enforces one desktop width and responsive mobile format across every route',()=>{
 const css=readFileSync(new URL('../src/site-width.css',import.meta.url),'utf8');
 const main=readFileSync(new URL('../src/main.jsx',import.meta.url),'utf8');
 const layout=readFileSync(new URL('../src/pages/Layout.jsx',import.meta.url),'utf8');
 assert.ok(main.includes("import '@/site-width.css'"));
 assert.ok(css.includes('--o2ol-site-width:1400px'));
 assert.ok(css.includes('#root{box-sizing:border-box;width:100%;max-width:var(--o2ol-site-width)'));
 assert.ok(css.includes('@media(max-width:767px)'));
 assert.ok(css.includes('overflow-x:clip'));
 assert.ok(layout.includes('data-site-shell'));
 assert.ok(layout.includes('data-site-main'));
});

test('reference style differentiates solo burgundy and couples navy with gold text ribbons',()=>{
 const css=readFileSync(new URL('../src/components/dateideas/date-list-banner.css',import.meta.url),'utf8');
 const banner=readFileSync(new URL('../src/components/dateideas/DateListBanner.jsx',import.meta.url),'utf8');
 assert.ok(css.includes('.date-list-banner-solo'));
 assert.ok(css.includes('.date-list-gold-ribbon'));
 assert.ok(css.includes('object-position:center 13%'));
 assert.ok(banner.includes('date-list-title-ribbon'));
 assert.ok(banner.includes('date-list-gold-number'));
});

test('solo list and passport share burgundy theme; couples share navy; disabled passport controls remain disabled',()=>{
 const css=readFileSync(new URL('../src/components/dateideas/date-list-banner.css',import.meta.url),'utf8');
 const passport=readFileSync(new URL('../src/components/dateideas/ChallengePassport.jsx',import.meta.url),'utf8');
 assert.ok(page.includes("campaignSection==='solo'||campaignSection==='solo-passport'?'solo'"));
 assert.ok(page.includes("campaignSection==='couples'||campaignSection==='couple-passport'?'couples'"));
 assert.ok(css.includes('[data-campaign-theme="solo"]{--date-accent:#8b1246'));
 assert.ok(css.includes('[data-campaign-theme="couples"]{--date-accent:#102454'));
 for(const name of ['date-passport-header','date-passport-nav','date-passport-card','date-theme-progress','date-theme-notice'])assert.ok(passport.includes(name));
 const actions=readFileSync(new URL('../src/components/dateideas/CampaignPassportActions.jsx',import.meta.url),'utf8');
 assert.equal((passport.match(/type="button" disabled/g)||[]).length,0); // gated forms now own their disabled controls
 assert.ok(passport.includes("<CampaignMemoryBook"));
 for(const component of ['ExperienceForm','JournalForm','PhotoForm'])assert.ok(passport.includes('<'+component));
 assert.ok(actions.includes('if(!passport)return <button type="button" disabled'));
 assert.equal((actions.match(/state.status!==\x27ready\x27\)return state.status===\x27loading\x27\?[^\n]+<button type="button" disabled/g)||[]).length,2);
});

test('campaign entry links, list tabs and passport tabs use consistent solo burgundy and couples cream-gold actions',()=>{
 const home=readFileSync(new URL('../src/components/home/approved-home-campaign-hero.css',import.meta.url),'utf8');
 const css=readFileSync(new URL('../src/components/dateideas/date-list-banner.css',import.meta.url),'utf8');
 assert.ok(home.includes('--o2ol-solo-button:#8b1246'));
 assert.ok(home.includes('--o2ol-couples-button:#f4d38d'));
 assert.ok(home.includes('.approved-home-campaign-couple,.campaign-choice-couples{background:var(--o2ol-couples-button)'));
 assert.ok(home.includes('.approved-home-campaign-solo,.campaign-choice-solo{background:var(--o2ol-solo-button)'));
 assert.equal((source.match(/rounded-xl campaign-choice-couples/g)||[]).length,2);
 assert.equal((source.match(/rounded-xl campaign-choice-solo/g)||[]).length,2);
 assert.ok(page.includes('data-date-track={key'));
 assert.ok(css.includes('background:var(--date-action,#102454);color:var(--date-action-text,#fff)'));
});

test('track navigation overrides generic active and inactive section colors on every theme',()=>{const css=readFileSync(new URL('../src/components/dateideas/date-list-banner.css',import.meta.url),'utf8');for(const track of ['solo','couples'])assert.ok(css.includes('.date-campaign-page[data-campaign-theme] [data-campaign-navigation] a[data-date-track="'+track+'"]{background:var(--o2ol-'+track+'-button)'));});

test('all eight campaign tabs share the exact two supplied logos independent of public asset URLs',()=>{
 const component=readFileSync(new URL('../src/components/dateideas/ApprovedCampaignLogo.jsx',import.meta.url),'utf8');
 assert.ok(component.includes("one2onelove-stacked.webp?inline"));
 assert.ok(component.includes("mymatchiq-icon.webp?inline"));
 assert.ok(component.includes('const useCompact=compact||header||fallback'));
 for(const file of ['one2onelove-stacked.webp','mymatchiq-icon.webp']){
  const original=readFileSync(new URL('../public/assets/approved-brand/'+file,import.meta.url));
  const bundled=readFileSync(new URL('../src/components/dateideas/brand-masters/'+file,import.meta.url));
  assert.deepEqual(bundled,original);
 }
 assert.ok(!page.includes('data-campaign-header-logos'));
 assert.ok(page.indexOf('<CampaignPageBanner')<page.indexOf('data-campaign-navigation'));
});

test('approved diverse photo scenes cover every passport view and shared banner; no extra vertical spacer',()=>{
 const banner=readFileSync(new URL('../src/components/dateideas/CampaignPageBanner.jsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../src/components/dateideas/date-list-banner.css',import.meta.url),'utf8');
 assert.ok(banner.includes("solo:{progress:0,record:3,album:4,journal:1,'memory-book':2}"));
 assert.ok(banner.includes("couples:{progress:5,record:6,album:7,journal:8,'memory-book':9}"));
 assert.ok(banner.includes('membership:10,subscribe:11,library:6'));
 assert.ok(css.includes('.date-campaign-page{min-height:0!important}'));
 assert.ok(css.includes('background:transparent;border:0;border-radius:0'));
 assert.ok(!page.includes('data-campaign-header-logos'));
});

test('original date library compacts both promo cards and centers existing controls without removing signup or bonus features',()=>{
 const css=readFileSync(new URL('../src/components/dateideas/date-list-banner.css',import.meta.url),'utf8');
 const email=readFileSync(new URL('../src/components/dateideas/EmailListSignup.jsx',import.meta.url),'utf8');
 const bonus=readFileSync(new URL('../src/components/dateideas/BonusDateIdeas.jsx',import.meta.url),'utf8');
 assert.ok(page.includes('<div className="date-library-promo-grid">'));
 assert.ok(page.includes('date-library-actions flex flex-wrap gap-2 justify-center items-center'));
 assert.ok(css.includes('.date-library-promo-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr)'));
 assert.ok(css.includes('@media(max-width:767px){.date-library-promo-grid{grid-template-columns:1fr'));
 assert.ok(email.includes('onSubmit={handleSubmit}'));
 assert.ok(email.includes('fetch("/api/email-list/subscribe"'));
 assert.ok(bonus.includes('fetch("/api/date-idea-bonus")'));
 assert.ok(bonus.includes('href="#email-list-signup"'));
});

test('date-list headline lines center independently and logos have explicit separation from ribbons',()=>{
 const banner=readFileSync(new URL('../src/components/dateideas/DateListBanner.jsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../src/components/dateideas/date-list-banner.css',import.meta.url),'utf8');
 assert.equal((banner.match(/className="date-list-challenge-line"/g)||[]).length,2);
 assert.ok(css.includes('grid-template-columns:minmax(0,1fr) minmax(0,3.5fr) minmax(0,1fr);gap:clamp(12px,1.5vw,24px)'));
 assert.ok(css.includes('.date-list-banner .date-list-challenge-line{display:flex;align-items:center;justify-content:center'));
 assert.ok(css.includes('.date-list-banner .date-list-title-ribbon{box-sizing:border-box;max-width:100%'));
});

test('owner-approved headline increase is 75 percent on desktop and mobile without changing logo sizing or title ribbons',()=>{
 const css=readFileSync(new URL('../src/components/dateideas/date-list-banner.css',import.meta.url),'utf8');
 assert.ok(css.includes('text-align:center;font-size:clamp(24.5px,3.15vw,49px)'));
 assert.ok(css.includes('.date-list-banner .date-list-banner-challenge{font-size:clamp(24.5px,6.65vw,35px)}'));
 assert.ok(css.includes('.date-list-banner .date-list-gold-number{flex-shrink:0;font-size:1.55em}'));
 assert.ok(css.includes('.date-list-banner .date-list-challenge-line>span:last-child{min-width:0;overflow-wrap:anywhere}'));
});

test('membership navy heading centers the label, title and tagline',()=>{
 const membership=readFileSync(new URL('../src/components/dateideas/CampaignMembershipPreview.jsx',import.meta.url),'utf8');
 assert.ok(membership.includes('<header className="rounded-2xl bg-[#102454] p-6 text-center text-white">'));
 assert.ok(membership.includes("price:'$5.99'"));
});

test('shared footer company column starts inward and every company link is left justified',()=>{
 const layout=readFileSync(new URL('../src/pages/Layout.jsx',import.meta.url),'utf8');
 assert.ok(layout.includes('data-site-footer-columns'));
 assert.ok(layout.includes('data-footer-company className="min-w-0 text-left md:justify-self-start"'));
 const company=layout.slice(layout.indexOf('data-footer-company'),layout.indexOf('</div>',layout.indexOf('data-footer-company')));
 assert.ok(company.includes('text-left'));
 assert.ok(company.includes('href="https://mymatchiq.com"'));
 assert.ok(!company.includes('text-right'));
 assert.ok(!company.includes('alignRight'));
 assert.ok(layout.includes('className="block py-1 text-left hover:text-yellow-200"'));
});

test('campaign text catalog covers all four non-English languages and interpolates counts',async()=>{
 const {campaignText,campaignTranslations}=await import('../src/components/dateideas/campaign-translations.mjs');
 for(const [key,translations] of Object.entries(campaignTranslations))for(const lang of ['es','fr','it','de'])assert.ok(translations[lang]?.trim(),key+' '+lang);
 assert.equal(campaignText('{n} of 52 weekly pairs revealed','es',{n:0}),'0 de 52 pares semanales revelados');
 const calendar=readFileSync(new URL('../src/components/dateideas/BonusDates2027.jsx',import.meta.url),'utf8');
 assert.ok(calendar.includes('t("{n} upcoming"'));
 const passport=readFileSync(new URL('../src/components/dateideas/ChallengePassport.jsx',import.meta.url),'utf8');
 assert.ok(passport.includes('campaignText(key,language,values)'));
 const signup=readFileSync(new URL('../src/components/dateideas/BonusCampaignSignup.jsx',import.meta.url),'utf8');
 assert.ok(signup.includes("registrationSupported=['en','es'].includes(lang)"));
});

test('site audit translations cover all four languages and preserve feature data IDs and prices',async()=>{
 const {websiteText,websiteTranslations}=await import('../src/utils/website-translations.mjs');
 for(const [key,values] of Object.entries(websiteTranslations))for(const lang of ['es','fr','it','de'])assert.ok(values[lang]?.trim(),key+' '+lang);
 assert.equal(websiteText('{n} titles · {c} categories','de',{n:2,c:1}),'2 Titel · 1 Kategorien');
 const pricing=readFileSync(new URL('../src/pages/FeaturePricing.jsx',import.meta.url),'utf8');
 assert.ok(pricing.includes('{tr(row.feature)}'));assert.ok(pricing.includes('{tr(row.free)}'));assert.ok(pricing.includes('{tr(row.priceLabel)}'));
 const coaching=readFileSync(new URL('../src/components/coaching/CoachingConsentGate.jsx',import.meta.url),'utf8');
 assert.ok(coaching.includes('{tr(copy.crisis)}'));assert.ok(coaching.includes('acceptCoachingConsent({version:consent.version,source})'));
});

test('game support dialogs are localized without changing their submission endpoints',()=>{
 const report=readFileSync(new URL('../src/components/games/ReportProblem.jsx',import.meta.url),'utf8');const suggestion=readFileSync(new URL('../src/components/games/SuggestQuestion.jsx',import.meta.url),'utf8');
 assert.ok(report.includes('tr("Report a problem")'));assert.ok(suggestion.includes('tr("Suggest a Question")'));
 assert.ok(report.includes('fetch("/api/report-problem"'));assert.ok(suggestion.includes('fetch("/api/suggest-question"'));
});

test('shared footer ends just below the copyright without excess bottom padding',()=>{
 const layout=readFileSync(new URL('../src/pages/Layout.jsx',import.meta.url),'utf8');
 assert.ok(layout.includes('<footer className="bg-gradient-to-r from-cyan-400 to-blue-500 text-white pt-10 pb-1">'));
 assert.ok(layout.includes('{fT.copyright}'));
});

test('relationship support cards fit their content without stretching to the Amora portrait',()=>{
 const support=readFileSync(new URL('../src/pages/CoupleSupport.jsx',import.meta.url),'utf8');
 assert.ok(support.includes('data-support-resource-grid className="grid items-start gap-3'));
 assert.ok(support.includes('style={{width:72,height:72,maxWidth:72}}'));
 assert.ok(!support.includes('group flex h-full flex-col'));
 assert.ok(support.includes('to={createPageUrl(item.link)}'));
});

test('membership uses server-verified sandbox state and does not grant access from checkout return',()=>{const actions=readFileSync(new URL('../src/components/dateideas/CampaignMemberActions.jsx',import.meta.url),'utf8');const page=readFileSync(new URL('../src/pages/DateIdeas.jsx',import.meta.url),'utf8');assert.ok(actions.includes("d.liveEntitlement===false"));assert.ok(actions.includes("request('/billing/status'"));assert.ok(actions.includes("checkout.stripe.com"));assert.ok(actions.includes("billing.stripe.com"));assert.ok(actions.includes('if(!session.available)return <button type="button" disabled'));assert.ok(page.includes("sandboxReturn?'membership':'overview'"));});

test('passport forms use server-verified records and keep private operations locked on missing access',()=>{const actions=readFileSync(new URL('../src/components/dateideas/CampaignPassportActions.jsx',import.meta.url),'utf8');const passport=readFileSync(new URL('../src/components/dateideas/ChallengePassport.jsx',import.meta.url),'utf8');assert.ok(passport.includes('validatePassport(await r.json())'));assert.ok(passport.includes('onSaved={body=>setState'));assert.ok(actions.includes("if(!passport)return <button type=\"button\" disabled"));assert.ok(actions.includes("'/solo/experiences':'/experiences'"));assert.ok(actions.includes("state.status!=='ready'"));assert.ok(actions.includes("credentials:'same-origin'"));assert.ok(actions.includes("file.size>10485760"));assert.ok(actions.includes("path+'/week/'+Number(week)"));});

test('memory book is Premier-gated and optional private data is not requested by default',()=>{const book=readFileSync(new URL('../src/components/dateideas/CampaignMemoryBook.jsx',import.meta.url),'utf8');assert.ok(book.includes("d.plan==='premier'"));assert.ok(book.includes("d.features.includes('digital_yearbook')"));assert.ok(book.includes("[journal,setJournal]=useState(false)"));assert.ok(book.includes("[photos,setPhotos]=useState(false)"));assert.ok(book.includes("ready&&journal"));assert.ok(book.includes("ready&&photos"));assert.ok(book.includes("if(!enabled){setResult"));assert.ok(book.includes("credentials:'same-origin'"));});
