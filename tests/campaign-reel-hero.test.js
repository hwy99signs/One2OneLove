import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../src/components/dateideas/CampaignReelHero.jsx',import.meta.url),'utf8');
const overview=readFileSync(new URL('../src/components/dateideas/BonusDates2027.jsx',import.meta.url),'utf8');
const page=readFileSync(new URL('../src/pages/DateIdeas.jsx',import.meta.url),'utf8');
test('campaign hero uses approved brand strip and existing separate routes',()=>{
 assert.match(source,/CampaignBrandStrip/);
 for(const key of ['couples','solo','subscribe'])assert.ok(source.includes('/DateIdeas?section='+key));
 assert.ok(overview.includes("<CampaignReelHero language={language}/>"));
 assert.ok(page.includes('language={currentLanguage}'));
});
test('reel includes loop, muted inline playback, accessible control, reduced motion and safe media availability check',()=>{
 for(const required of ['muted loop playsInline','prefers-reduced-motion','autoPlay={!reduceMotion}','Pause campaign video','Play campaign video',"method:'HEAD'",'content-type','setFailed(true)','posterFailed'])assert.ok(source.includes(required),required);
 assert.ok(source.includes('/assets/campaign/52_dates_hero_optimized.mp4'));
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
 for(const part of ['aspect-ratio:16/9','object-fit:contain','#781e36','#172b50','#fff9ed','#c6a05e'])assert.ok(css.includes(part),part);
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
