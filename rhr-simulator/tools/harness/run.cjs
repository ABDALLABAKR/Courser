// Dev-only harness runner: serves the project through Playwright routing and screenshots.
const {chromium}=require('playwright');const fs=require('fs'),path=require('path');
const ROOT=path.resolve(__dirname,'../..');
(async()=>{const [page,jobsJson,outPrefix]=process.argv.slice(2);
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1200,height:800}});
p.on('pageerror',e=>console.log('PAGEERR',e.message));p.on('console',m=>{if(['error','warning'].includes(m.type()))console.log('CONSOLE',m.text())});
await p.route('http://app.test/**',r=>{let u=decodeURIComponent(new URL(r.request().url()).pathname);let f=path.join(ROOT,u);
 if(u.startsWith('/harness/'))f=path.join(__dirname,u.slice(9));
 if(!fs.existsSync(f)){r.fulfill({status:404,body:'nf '+u});return}
 const ct=f.endsWith('.js')?'application/javascript':f.endsWith('.html')?'text/html':f.endsWith('.css')?'text/css':'application/octet-stream';r.fulfill({body:fs.readFileSync(f),contentType:ct})});
await p.goto('http://app.test/harness/'+page);await p.waitForFunction('window.ok',null,{timeout:120000});
const jobs=JSON.parse(jobsJson);let i=0;
for(const j of jobs){const out=await p.evaluate(j.js);if(out!==undefined)console.log(i,JSON.stringify(out));await p.evaluate(v=>window.view(...v),j.cam);await p.screenshot({path:`${outPrefix}${i++}.png`})}
await b.close()})();
