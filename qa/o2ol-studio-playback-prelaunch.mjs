import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const origin = 'https://one2onelove-preview.hwy99signs.workers.dev';
assert.equal(process.env.PREVIEW_URL, origin, 'Refuse to test any non-preview host');
const fixture = readFileSync(process.env.STUDIO_FIXTURE);
const episodes = [1, 2].map(n => ({
  id: 'season-1-episode-' + n, season: 1, episode: n,
  title: n === 1 ? 'Who Should Apologize First?' : 'Who Pays for the First Date?',
  canWatch: true, publicAvailable: true, mediaReady: true, freeForever: true,
  mediaPath: '/studio-media/season-1-episode-' + n + '.mp4',
}));
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});
const selector = 'video[data-o2ol-studio-player]';
try {
  for (const viewport of [{width:1280,height:800}, {width:390,height:844}]) {
    const context = await browser.newContext({viewport, serviceWorkers:'block'});
    // No production traffic: only preview requests and intercepted test media.
    await context.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname === '/api/studio/episodes') {
        return route.fulfill({json:{episodes}});
      }
      if (/^\/studio-media\/season-1-episode-[12]\.mp4$/.test(url.pathname)) {
        const range = route.request().headers().range?.match(/^bytes=(\d+)-(\d*)$/);
        if (range) {
          const start = Number(range[1]);
          const end = Math.min(range[2] ? Number(range[2]) : fixture.length-1, fixture.length-1);
          if (start > end) return route.fulfill({status:416,headers:{'content-range':'bytes */'+fixture.length}});
          return route.fulfill({status:206,contentType:'video/webm',headers:{
            'accept-ranges':'bytes','content-range':'bytes '+start+'-'+end+'/'+fixture.length,
            'content-length':String(end-start+1)
          },body:fixture.subarray(start,end+1)});
        }
        return route.fulfill({contentType:'video/webm',headers:{'accept-ranges':'bytes'},body:fixture});
      }
      return route.continue();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    const count = async n => page.waitForFunction(([sel,n])=>document.querySelectorAll(sel).length===n,[selector,n]);
    const play = async i => {
      await page.locator(selector).nth(i).evaluate(async el => { el.volume=0.2; await el.play(); });
      await page.waitForFunction(([sel,i])=>{const el=document.querySelectorAll(sel)[i];return el&&!el.paused&&el.currentTime>0.2;},[selector,i]);
    };
    const assertOnly = async i => {
      await page.waitForFunction(([sel,i])=>[...document.querySelectorAll(sel)].every((el,n)=>n===i?!el.paused:el.paused),[selector,i]);
    };
    const remember = async () => page.evaluate(sel=>{window.__studioPrevious=[...document.querySelectorAll(sel)];},selector);
    const assertStopped = async () => {
      await page.waitForFunction(()=>window.__studioPrevious?.every(el=>el.paused));
      const t = await page.evaluate(()=>window.__studioPrevious.map(el=>el.currentTime));
      await page.waitForTimeout(400);
      assert.deepEqual(await page.evaluate(()=>window.__studioPrevious.map(el=>el.currentTime)),t,'Detached video time continued advancing');
    };

    await page.goto(origin+'/O2OLStudio/Episodes');
    await count(2);
    await play(0); await assertOnly(0);
    await play(1); await assertOnly(1);
    await play(0); await assertOnly(0);
    console.log(viewport.width+'px: PASS episode 1 -> 2 -> 1, exclusive playback');

    await remember();
    await page.locator('a[href="/O2OLStudio?episode=season-1-episode-2"]').first().click();
    await count(1); await assertStopped();
    await play(0); await remember();
    await page.locator('header a[href="/home" i]').first().click();
    await page.waitForURL(/\/Home(?:[?#]|$)/i);
    await assertStopped();
    console.log(viewport.width+'px: PASS episode list -> player -> Home, old media paused and clock stopped');

    await page.goBack();
    await count(1);
    assert.equal(await page.locator(selector).evaluate(el=>el.paused),true,'Back unexpectedly resumed playback');
    await play(0); await remember();
    // Change episode on the same React route without a document reload.
    await page.evaluate(()=>{history.pushState({},'', '/O2OLStudio?episode=season-1-episode-1');window.dispatchEvent(new PopStateEvent('popstate'));});
    await page.waitForFunction(sel=>document.querySelector(sel)?.getAttribute('src')?.includes('episode-1'),selector);
    await assertStopped();
    await play(0); await remember();
    await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide')));
    await assertStopped();
    console.log(viewport.width+'px: PASS browser back, episode URL switch, pagehide');
    await context.close();
  }
  console.log('STUDIO_PLAYBACK_BROWSER_QA=PASS (synthetic media; real browser, deployed prelaunch)');
} finally {
  await browser.close();
}
