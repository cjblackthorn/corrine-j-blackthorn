import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';

const require = createRequire(import.meta.url);
const [baseline,candidate,out] = process.argv.slice(2);
const dirs = {baseline,candidate};
const write = (name,data) => fs.writeFileSync(path.join(out,name),JSON.stringify(data,null,2)+'\n');
const issues = [], audits = {}, visual = [], accessibility = [];
let advisoryDelta = null;
const repeats = [];
const flag = (message) => { issues.push(message); console.log('REVIEW: '+message); };
function command(cwd,cmd,args, capture=false) {
  const r=spawnSync(cmd,args,{cwd,encoding:'utf8',stdio:capture?'pipe':'inherit',maxBuffer:32*1024*1024});
  if(r.error) throw r.error;
  return r;
}
function must(cwd,cmd,args) {
  const r=command(cwd,cmd,args);
  if(r.status!==0) throw Error(cmd+' '+args.join(' ')+' failed: '+r.status);
}
function captureJson(cwd,label,args,allowAudit=false) {
  const r=command(cwd,'npm',args,true);
  let data;
  try { data=JSON.parse(r.stdout); } catch { data={error:'Invalid or absent JSON',exitCode:r.status}; }
  write('security/'+label+'.json',data);
  if (data.error || (allowAudit ? ![0,1].includes(r.status) || !data.metadata?.vulnerabilities || !data.vulnerabilities : r.status!==0)) {
    flag(label+' incomplete or failed'); return null;
  }
  return data;
}
function uniqueAdvisories(report,label) {
  const result={};
  for(const [name,v] of Object.entries(report||{})){
    for(const entry of v.via||[]){
      if(typeof entry==='string')continue;
      const id=entry.url?.match(/GHSA-[a-z0-9-]+/i)?.[0] || (entry.source!=null?'npm:'+entry.source:null);
      if(!id){flag(label+' advisory has no stable identifier: '+name);continue;}
      const old=result[id];
      result[id]={id,package:entry.name||name,title:entry.title,severity:entry.severity||v.severity,url:entry.url,range:entry.range,affectedEntries:[...new Set([...(old?.affectedEntries||[]),name])]};
    }
  }
  for(const [name,v] of Object.entries(report||{})) {
    for(const via of v.via||[])if(typeof via==='string'&&!report[via])flag(label+' unresolved inherited advisory: '+name+' -> '+via);
  }
  if(Object.keys(report||{}).length&&!Object.keys(result).length)flag(label+' has vulnerability entries but no identifiable direct advisories');
  return result;
}
function compareAdvisories(a,b,label) {
  const baseline=uniqueAdvisories(a,label+' baseline'),candidate=uniqueAdvisories(b,label+' candidate');
  const introduced=Object.keys(candidate).filter(k=>!baseline[k]);
  const resolved=Object.keys(baseline).filter(k=>!candidate[k]);
  const retained=Object.keys(candidate).filter(k=>baseline[k]);
  for(const id of introduced)flag('New underlying '+label+' advisory: '+id+' ('+candidate[id].severity+')');
  for(const [id,v] of Object.entries(candidate))if(!['low','info'].includes(v.severity))flag('Candidate '+label+' '+v.severity+' advisory requires remediation or explicit risk acceptance: '+id+' '+v.package);
  return {baseline,candidate,introduced,resolved,retained};
}
async function stabilize(page) {
  await page.evaluate(async()=>{
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    await document.fonts.ready;
    for(const image of document.images)image.loading='eager';
    // Exercise lazy-loading and intersection-based reveal at the actual viewport.
    const step=Math.max(1,Math.floor(innerHeight*0.7));
    for(let y=0;y<document.documentElement.scrollHeight;y+=step){window.scrollTo(0,y);await frame();await frame();}
    for(const image of document.images){
      if(!image.currentSrc)await frame();
      if(image.currentSrc && new URL(image.currentSrc,location.href).origin!==location.origin && !image.currentSrc.startsWith('data:'))continue;
      await image.decode();
      if(!image.complete||!image.naturalWidth)throw Error('Local image failed to render: '+image.getAttribute('src'));
    }
    window.scrollTo(0,0);
    await document.fonts.ready;
    await frame();await frame();await frame();
  });
  await page.waitForLoadState('networkidle',{timeout:15000});
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
}
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.xml':'application/xml','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.avif':'image/avif','.woff':'font/woff','.woff2':'font/woff2','.ico':'image/x-icon','.gif':'image/gif','.txt':'text/plain'};
function serve(root) {
  const server=http.createServer((req,res)=>{
    try {
      const url=new URL(req.url,'http://localhost');
      const pathname=decodeURIComponent(url.pathname);
      let file=path.resolve(root,'.'+pathname);
      if(file!==root&&!file.startsWith(root+path.sep)) {res.writeHead(403).end();return;}
      if(fs.existsSync(file)&&fs.statSync(file).isDirectory()) file=path.join(file,'index.html');
      if(!fs.existsSync(file)&&fs.existsSync(file+'.html')) file+='.html';
      if(!fs.existsSync(file)||!fs.statSync(file).isFile()) {res.writeHead(404).end();return;}
      res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});
      fs.createReadStream(file).pipe(res);
    } catch {res.writeHead(400).end();}
  });
  return new Promise(resolve=>server.listen(0,'127.0.0.1',()=>resolve({server,origin:'http://127.0.0.1:'+server.address().port})));
}
function routes(root) {
  const files=fs.readdirSync(root,{recursive:true}).filter(p=>p.endsWith('.html'));
  return files.map(p=>p==='index.html'?'/':'/'+p.replace(/\/index\.html$/,'/')).sort();
}
const viewports=[{name:'desktop',width:1440,height:900},{name:'tablet',width:768,height:1024},{name:'mobile',width:390,height:844}];
const axePath=require.resolve('axe-core/axe.min.js');
const summarizeAxe=r=>({violations:r.violations.map(v=>({id:v.id,impact:v.impact,help:v.help,helpUrl:v.helpUrl,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))})),incomplete:r.incomplete.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}))});
async function inspect(browser,origin,route,vp,key,label) {
  const context=await browser.newContext({viewport:{width:vp.width,height:vp.height},deviceScaleFactor:1,locale:'en-US',timezoneId:'America/Los_Angeles',colorScheme:'light',reducedMotion:'reduce',serviceWorkers:'block'});
  const page=await context.newPage(), errors=[], external=new Set();
  await context.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin===origin||['data:','blob:'].includes(u.protocol))return r.continue();external.add(u.origin);return r.abort('blockedbyclient');});
  page.on('pageerror',e=>errors.push('pageerror: '+e.message));
  page.on('response',r=>{if(r.url().startsWith(origin)&&r.status()>=400)errors.push('HTTP '+r.status()+' '+new URL(r.url()).pathname);});
  page.on('requestfailed',r=>{if(r.url().startsWith(origin))errors.push('requestfailed: '+new URL(r.url()).pathname);});
  page.on('console',m=>{if(m.type()==='error'&&!/ERR_BLOCKED_BY_CLIENT/.test(m.text()))errors.push('console: '+m.text().replaceAll(origin,'LOCAL'));});
  try {
    await page.goto(origin+route,{waitUntil:'load',timeout:30000});
    await stabilize(page);
    const facts=await page.evaluate(()=>({
      title:document.title, text:document.body.innerText, canonical:document.querySelector('link[rel=canonical]')?.getAttribute('href')||null,
      og:document.querySelector('meta[property="og:url"]')?.content||null,
      links:[...document.querySelectorAll('a[href]')].map(a=>[a.innerText,a.getAttribute('href')]),
      images:[...document.images].map(i=>({alt:i.alt,width:i.naturalWidth,height:i.naturalHeight,broken:!i.complete||!i.naturalWidth,external:!!i.currentSrc&&new URL(i.currentSrc,location.href).origin!==location.origin})),
      overflow:document.documentElement.scrollWidth>innerWidth+1
    }));
    const file=path.join(out,'visual',label+'-'+key+'.png');
    await page.screenshot({path:file,fullPage:true,animations:'disabled',caret:'hide'});
    await page.addScriptTag({path:axePath});
    const axe=summarizeAxe(await page.evaluate(()=>window.axe.run()));
    const keyboard=[];
    for(let i=0;i<5;i++){await page.keyboard.press('Tab');keyboard.push(await page.evaluate(()=>({tag:document.activeElement?.tagName,label:document.activeElement?.getAttribute('aria-label')||document.activeElement?.textContent?.trim().slice(0,100),focusVisible:document.activeElement?.matches(':focus-visible')})));}
    let menu=null;
    if(vp.name==='mobile') {
      const toggle=page.locator('button[aria-expanded]:visible').first();
      if(await toggle.count()){
        const before=await toggle.getAttribute('aria-expanded');
        await toggle.click();const after=await toggle.getAttribute('aria-expanded');
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
        await page.screenshot({path:path.join(out,'visual',label+'-'+key+'-menu.png'),fullPage:true,animations:'disabled',caret:'hide'});
        menu={before,after};await toggle.press('Enter');menu.keyboardAfter=await toggle.getAttribute('aria-expanded');
      }
    }
    return {file,facts,axe,keyboard,menu,errors:[...new Set(errors)],external:[...external].sort()};
  } finally {await context.close();}
}
function diff(a,b,name) {
  const x=PNG.sync.read(fs.readFileSync(a)),y=PNG.sync.read(fs.readFileSync(b));
  const width=Math.max(x.width,y.width),height=Math.max(x.height,y.height);
  function pad(img){const p=new PNG({width,height});p.data.fill(255);PNG.bitblt(img,p,0,0,img.width,img.height,0,0);return p;}
  const px=pad(x),py=pad(y),d=new PNG({width,height});
  const changed=pixelmatch(px.data,py.data,d.data,width,height,{threshold:0.1,includeAA:true});
  fs.writeFileSync(path.join(out,'visual','diff-'+name+'.png'),PNG.sync.write(d));
  return {pixels:changed,percent:changed/(width*height)*100,dimensionsEqual:x.width===y.width&&x.height===y.height};
}
function nodeKeys(axe){return new Set(axe.violations.flatMap(v=>v.nodes.map(n=>v.id+' '+JSON.stringify(n.target))));}
let browser, servers=[];
try {
  for(const [label,cwd] of Object.entries(dirs)){
    must(cwd,'npm',['ci','--no-audit','--no-fund']);
    const tree=captureJson(cwd,label+'-tree',['ls','--all','--json']);
    const full=captureJson(cwd,label+'-audit',['audit','--json'],true);
    const prod=captureJson(cwd,label+'-audit-production',['audit','--omit=dev','--json'],true);
    const internals=captureJson(cwd,label+'-internals',['ls','@astrojs/internal-helpers','@astrojs/runtime','--json']);
    const native=command(cwd,'node',['--input-type=module','-e',"import sharp from 'sharp'; console.log(JSON.stringify(sharp.versions))"],true);
    if(native.status!==0) flag(label+' Sharp native version inspection failed');
    else write('security/'+label+'-sharp-native.json',JSON.parse(native.stdout));
    audits[label]={full:full?.metadata?.vulnerabilities??null,production:prod?.metadata?.vulnerabilities??null,advisories:full?.vulnerabilities??null,productionAdvisories:prod?.vulnerabilities??null};
    if(label==='candidate'&&full){
      const lock=JSON.parse(fs.readFileSync(path.join(cwd,'package-lock.json'),'utf8'));
      const helpers=Object.entries(lock.packages).filter(([k])=>k.endsWith('/@astrojs/internal-helpers')).map(([,v])=>v.version);
      if(helpers.some(v=>v!=='0.13.3'))flag('Unexpected Astro internal helper version: '+helpers.join(','));
    }
    must(cwd,'npm',['run','build']);must(cwd,'node',['scripts/check-seo.mjs']);
  }
  if(audits.baseline?.advisories&&audits.candidate?.advisories&&audits.baseline?.productionAdvisories&&audits.candidate?.productionAdvisories){
    advisoryDelta={full:compareAdvisories(audits.baseline.advisories,audits.candidate.advisories,'full'),production:compareAdvisories(audits.baseline.productionAdvisories,audits.candidate.productionAdvisories,'production')};
    write('security/unique-advisory-comparison.json',advisoryDelta);
    console.log('ADVISORY_DELTA '+JSON.stringify(advisoryDelta));
  }else flag('Incomplete advisory comparison');
  const a=routes(path.join(baseline,'dist')),b=routes(path.join(candidate,'dist'));
  if(JSON.stringify(a)!==JSON.stringify(b)||a.length!==11)flag('Route inventory mismatch or unexpected baseline count: '+a.length+'/'+b.length);
  servers=await Promise.all(Object.values(dirs).map(cwd=>serve(path.join(cwd,'dist'))));
  browser=await chromium.launch({headless:true});
  for(const route of a.filter(r=>b.includes(r)))for(const vp of viewports){
    const key=(route==='/'?'home':route.replace(/[^a-zA-Z0-9]+/g,'-').replace(/^-|-$/g,''))+'-'+vp.name;
    try{
      const x=await inspect(browser,servers[0].origin,route,vp,key,'baseline');
      const y=await inspect(browser,servers[1].origin,route,vp,key,'candidate');
      const d=diff(x.file,y.file,key);
      const prior=nodeKeys(x.axe),added=[...nodeKeys(y.axe)].filter(k=>!prior.has(k));
      accessibility.push({route,viewport:vp.name,baseline:x.axe,candidate:y.axe,newViolations:added});
      const factsEqual=JSON.stringify(x.facts)===JSON.stringify(y.facts);
      const broken=y.facts.images.filter(i=>i.broken&&!i.external).length;
      const newErrors=y.errors.filter(e=>!x.errors.includes(e));
      let menuDiff=null;
      if(x.menu&&y.menu)menuDiff=diff(path.join(out,'visual','baseline-'+key+'-menu.png'),path.join(out,'visual','candidate-'+key+'-menu.png'),key+'-menu');
      const result={route,viewport:vp.name,...d,factsEqual,broken,newErrors,baselineErrors:x.errors,candidateErrors:y.errors,overflow:y.facts.overflow,newViolations:added,externalBlocked:{baseline:x.external,candidate:y.external},keyboardEqual:JSON.stringify(x.keyboard)===JSON.stringify(y.keyboard),menuEqual:JSON.stringify(x.menu)===JSON.stringify(y.menu),menuDiff};
      visual.push(result);
      if(d.pixels>0||!d.dimensionsEqual)flag('Visual difference '+key+': '+d.percent.toFixed(4)+'%'+(!d.dimensionsEqual?' (dimensions differ)':''));
      if(menuDiff&&(menuDiff.pixels>0||!menuDiff.dimensionsEqual))flag('Mobile menu screenshot difference '+key);
      if(!factsEqual||broken||newErrors.length||y.errors.length||y.facts.overflow||added.length||!result.keyboardEqual||!result.menuEqual)flag('Functional/accessibility review '+key);
      console.log('REGRESSION_RESULT '+JSON.stringify({route,viewport:vp.name,pixels:d.pixels,percent:d.percent,dimensionsEqual:d.dimensionsEqual,newViolations:added.length,broken,newErrors:newErrors.length,factsEqual,overflow:y.facts.overflow,menuDiff}));
    }catch(e){flag('Test failed '+key+': '+e.message);}
  }
  if(visual.length!==33)flag('Incomplete visual coverage: '+visual.length+'/33');
  const vp=viewports.find(v=>v.name==='tablet');
  for(let n=1;n<=3;n++){
    const key='music-tablet-repeat-'+n;
    try {
      const x=await inspect(browser,servers[0].origin,'/music/',vp,key,'baseline');
      const y=await inspect(browser,servers[1].origin,'/music/',vp,key,'candidate');
      const d=diff(x.file,y.file,key);
      repeats.push({key,...d,factsEqual:JSON.stringify(x.facts)===JSON.stringify(y.facts),baselineErrors:x.errors,candidateErrors:y.errors});
      if(d.pixels||!d.dimensionsEqual||!repeats.at(-1).factsEqual||x.errors.length||y.errors.length)flag('Repeated music tablet comparison requires review: '+key);
      console.log('MUSIC_REPEAT '+JSON.stringify(repeats.at(-1)));
    }catch(e){flag('Music tablet repeat failed: '+e.message);}
  }
  if(repeats.length!==3)flag('Incomplete targeted repeat coverage');
} catch(e){flag('Validation execution failed: '+e.message);}
finally {
  if(browser)await browser.close();
  for(const s of servers)await new Promise(r=>s.server.close(r));
  write('security/audit-comparison.json',audits);
  write('visual/comparison.json',visual);
  write('visual/music-tablet-repeats.json',repeats);
  write('accessibility-report.json',accessibility);
  const summary={baseline:'2565029f79b572dcc87d2127260efbf2af86eed7',candidate:process.env.VALIDATION_CANDIDATE_SHA||'unknown',experiment:process.env.VALIDATION_EXPERIMENT||null,audits:Object.fromEntries(Object.entries(audits).map(([k,v])=>[k,{full:v.full,production:v.production}])),uniqueAdvisories:advisoryDelta?Object.fromEntries(Object.entries(advisoryDelta).map(([k,v])=>[k,{baseline:Object.keys(v.baseline),candidate:Object.keys(v.candidate),introduced:v.introduced,resolved:v.resolved,retained:v.retained}])):null,musicTabletRepeats:repeats,comparisons:visual.length,changedScreenshots:visual.filter(v=>v.pixels||!v.dimensionsEqual).length,newAccessibilityFindings:accessibility.reduce((n,v)=>n+v.newViolations.length,0),issues};
  console.log('VALIDATION_SUMMARY '+JSON.stringify(summary));
  const report='# Dependency validation\n\n'+JSON.stringify(summary,null,2)+'\n';
  fs.writeFileSync(path.join(out,'validation-summary.md'),report);
  if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,report);
  if(issues.length)process.exitCode=1;
}
