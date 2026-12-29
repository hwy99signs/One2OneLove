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
 assert.ok(home.includes('<CampaignReelHero compact language={currentLanguage}/>'));
 assert.ok(home.indexOf('<CampaignReelHero compact')<home.indexOf('aria-label="One2OneLove logo animation"'));
 for(const id of ['home-hero-love-language','home-hero-love-notes','home-hero-podcasts','home-hero-date-ideas','home-hero-games'])assert.ok(home.includes(id));
});
