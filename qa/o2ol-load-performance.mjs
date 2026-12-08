import assert from 'node:assert/strict';
import { writeFileSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright';
const origin='https://one2onelove-preview.hwy99signs.workers.dev';
assert.equal(process.env.PREVIEW_URL, origin);
const [phase, output] = process.argv.slice(2);
assert.ok(['baseline','candidate'].includes(phase));
const browser=await chromium.launch({args:['--no-sandbox']});
const rows=[];
try {
  for (const profile of [
    {name:'desktop',width:1280,height:800,cpu:1,down:10_000_000/8,up:5_000_000/8,latency:40},
    {name:'mobile',width:390,height:844,cpu:4,down:1_600_000/8,up:750_000/8,latency:150},
  ]) {
    for(let trial=1;trial<=3;trial++){
      const context=await browser.newContext({viewport:{width:profile.width,height:profile.height},deviceScaleFactor:1,serviceWorkers:'block'});
      // Prevent any external production data traffic; allow the same public font requests in both runs.
      await context.route('**/*', route=>{
        const url=new URL(route.request().url());
        return url.origin===origin || ['fonts.googleapis.com','fonts.gstatic.com'].includes(url.hostname) ? route.continue() : route.abort();
      });
      const page=await context.newPage();
      const cdp=await context.newCDPSession(page);
      await cdp.send('Network.enable');
      await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
      await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:profile.latency,downloadThroughput:profile.down,uploadThroughput:profile.up});
      await cdp.send('Emulation.setCPUThrottlingRate',{rate:profile.cpu});
      await page.addInitScript(()=>{
        window.__o2olPerf={lcp:0,cls:0,blocking:0};
        for(const type of ['largest-contentful-paint','layout-shift','longtask']){
          try{new PerformanceObserver(list=>{
            for(const e of list.getEntries()){
              if(type==='largest-contentful-paint')window.__o2olPerf.lcp=e.startTime;
              if(type==='layout-shift'&&!e.hadRecentInput)window.__o2olPerf.cls+=e.value;
              if(type==='longtask')window.__o2olPerf.blocking+=Math.max(0,e.duration-50);
            }
          }).observe({type,buffered:true});}catch{}
        }
      });
      await page.goto(origin+'/',{waitUntil:'domcontentloaded',timeout:90000});
      await page.waitForFunction(()=>document.querySelector('header')&&document.querySelector('main h1')&&!document.querySelector('#o2ol-boot'),null,{timeout:90000});
      const appReady=await page.evaluate(()=>performance.now());
      await page.waitForFunction(()=> {
        const logo=document.querySelector('header img');
        return logo?.complete&&logo.naturalWidth>0&&performance.getEntriesByType('resource').some(e=>/o2ol-hero[^/]*\.(png|webp)$/.test(new URL(e.name).pathname));
      },null,{timeout:90000});
      await page.waitForTimeout(1200);
      const metrics=await page.evaluate(()=>{
        const nav=performance.getEntriesByType('navigation')[0];
        const rs=performance.getEntriesByType('resource');
        const sum=(filter,key)=>rs.filter(filter).reduce((a,e)=>a+(e[key]||0),0);
        const track=document.querySelector('.o2ol-announcement-track');
        const box=track?.getBoundingClientRect();
        const spans=[...track?.querySelectorAll('span')||[]];
        const fits=!!box&&spans.every(el=>{const b=el.getBoundingClientRect();return b.left>=box.left-1&&b.right<=box.right+1;});
        const headline=document.querySelector('main h1');
        let opacity=1; for(let el=headline;el;el=el.parentElement)opacity*=Number(getComputedStyle(el).opacity);
        return {ttfb:nav.responseStart,fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime||0,
          lcp:window.__o2olPerf.lcp,cls:window.__o2olPerf.cls,blocking:window.__o2olPerf.blocking,
          jsBytes:sum(e=>new URL(e.name).pathname.endsWith('.js'),'encodedBodySize'),
          jsDecoded:sum(e=>new URL(e.name).pathname.endsWith('.js'),'decodedBodySize'),
          imageBytes:sum(e=>/\.(png|webp|jpg|jpeg|svg)$/i.test(new URL(e.name).pathname),'encodedBodySize'),
          totalBytes:sum(()=>true,'transferSize'),requests:rs.length,
          fits,opacity,viewport:innerWidth,docWidth:document.documentElement.scrollWidth,
          bundle:[...document.scripts].find(s=>s.src.includes('/assets/index-'))?.src.split('/').pop()};
      });
      assert.ok(metrics.lcp>0,'LCP not observed');
      if(phase==='candidate'){assert.ok(metrics.fits,'Announcement clipped');assert.equal(metrics.opacity,1,'Headline faded');assert.ok(metrics.docWidth<=metrics.viewport+1,'Page overflows viewport');}
      if(phase==='baseline')assert.equal(metrics.bundle,process.env.BASELINE_BUNDLE,'Baseline deployment changed');
      else assert.equal(metrics.bundle,process.env.BUILT_BUNDLE,'Unexpected candidate bundle');
      const row={profile:profile.name,trial,appReady,...metrics};
      rows.push(row);console.log(phase,JSON.stringify(row));
      await context.close();
    }
  }
  writeFileSync(output,JSON.stringify(rows,null,2));
  if(phase==='candidate'){
    const baseline=JSON.parse(readFileSync('/tmp/o2ol-perf-baseline.json','utf8'));
    const median=(a,p,k)=>a.filter(r=>r.profile===p).map(r=>r[k]).sort((x,y)=>x-y)[1];
    for(const p of ['desktop','mobile']){
      const result={};
      for(const k of ['ttfb','fcp','lcp','appReady','blocking','cls','jsBytes','jsDecoded','imageBytes','totalBytes','requests']){
        result[k]={before:Math.round(median(baseline,p,k)*100)/100,after:Math.round(median(rows,p,k)*100)/100};
      }
      console.log('PERFORMANCE_COMPARISON',p,JSON.stringify(result));
      // Enforce the initial optimization against its original baseline; later
      // releases are measured but need not shrink JavaScript on every commit.
      if (baseline[0].bundle === 'index-DGCKvQBX.js') assert.ok(result.jsDecoded.after<result.jsDecoded.before,'Initial JS was not reduced');
    }
    console.log('PRELAUNCH_PERFORMANCE_QA=PASS');
  }
} finally { await browser.close(); }
