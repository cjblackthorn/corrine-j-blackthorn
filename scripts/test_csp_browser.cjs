"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const ROOT = path.resolve("dist");
const ORIGIN = "http://127.0.0.1:4173";
const CSP = "default-src 'self'; script-src 'self'; script-src-attr 'none'; style-src 'self' https://fonts.googleapis.com; style-src-attr 'none'; font-src 'self' https://fonts.gstatic.com; img-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-src 'none'; form-action 'none'";
function htmlFiles(dir) {
  return fs.readdirSync(dir, {withFileTypes:true}).flatMap(e => {
    const p = path.join(dir,e.name);
    return e.isDirectory() ? htmlFiles(p) : (e.name.endsWith(".html") ? [p] : []);
  });
}
const routes = htmlFiles(ROOT).map(p => "/" + path.relative(ROOT,p).replaceAll(path.sep,"/").replace(/index\.html$/,"")).sort();
assert.ok(routes.length >= 10 && routes.includes("/") && routes.includes("/contact/"), "Expected generated site routes");
const navScript = fs.readFileSync(path.join(ROOT,"scripts/site-navigation.js"),"utf8");
function attr(tag,name) {
  return tag.match(new RegExp("(?:^|\\s)"+name+'=["\\x27]([^"\\x27]+)["\\x27]',"i"))?.[1];
}
// Reconstruct the prior inline delivery mode using the exact generated CSS and
// equivalent navigation module. The control is local, never deployed.
function inlineControl(html, url) {
  let scripts = 0, styles = 0;
  html = html.replace(/<script\b[^>]*>\s*<\/script>/gi, tag => {
    if (attr(tag,"src") !== "/scripts/site-navigation.js") return tag;
    scripts++;
    return '<script type="module">'+navScript+'</script>';
  });
  html = html.replace(/<link\b[^>]*>/gi, tag => {
    if (attr(tag,"rel") !== "stylesheet") return tag;
    const href = attr(tag,"href");
    if (!href) return tag;
    const asset = new URL(href,url);
    if (asset.origin !== ORIGIN) return tag;
    const file = path.resolve(ROOT, "."+decodeURIComponent(asset.pathname));
    assert.ok(file.startsWith(ROOT+path.sep));
    styles++;
    return "<style>"+fs.readFileSync(file,"utf8")+"</style>";
  });
  assert.equal(scripts,1,"Missing external navigation module");
  assert.ok(styles>0,"No generated stylesheet");
  return html;
}
async function context(browser,width,control) {
  const ctx = await browser.newContext({viewport:{width,height:850},reducedMotion:"reduce",serviceWorkers:"block"});
  await ctx.addInitScript(() => {
    window.__violations=[];
    document.addEventListener("securitypolicyviolation",e=>window.__violations.push(e.violatedDirective+": "+e.blockedURI));
  });
  await ctx.route("**/*",async route=>{
    const url=new URL(route.request().url());
    if (url.origin !== ORIGIN) {
      // Same deterministic font fallback in both cases; no external requests.
      if(url.origin==="https://fonts.googleapis.com") return route.fulfill({status:200,contentType:"text/css",body:""});
      return route.abort();
    }
    if(route.request().resourceType()!=="document") return route.continue();
    const response=await route.fetch();
    if(control) {
      const headers={...response.headers(),"content-type":"text/html; charset=utf-8"};
      delete headers["content-length"];
      delete headers["content-encoding"];
      return route.fulfill({response,body:inlineControl(await response.text(),url),headers});
    }
    return route.fulfill({response,headers:{...response.headers(),"content-security-policy":CSP}});
  });
  return ctx;
}
async function measure(page) {
  await page.locator("[data-site-header].has-menu-js").waitFor({state:"attached"});
  await page.evaluate(()=>document.fonts.ready);
  return page.evaluate(()=>{
    const rect=el=>{const r=el.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(x=>Math.round(x*10)/10);};
    const styles=el=>{const s=getComputedStyle(el);return [s.display,s.color,s.backgroundColor,s.fontFamily,s.fontSize,s.fontWeight,s.lineHeight,s.padding,s.margin];};
    return {title:document.title,
      headings:[...document.querySelectorAll("h1,h2,h3")].map(e=>e.textContent.trim()),
      links:[...document.querySelectorAll("a")].map(e=>[e.getAttribute("href"),e.textContent.trim()]),
      scrollWidth:document.documentElement.scrollWidth,
      layout:[...document.querySelectorAll("header,nav,main,footer,h1,.nav-toggle")].map(e=>[rect(e),styles(e)])};
  });
}
async function verifyCandidate(page,route,width) {
  assert.equal(await page.locator('script[src="/scripts/site-navigation.js"]').count(),1);
  const inline = await page.evaluate(()=>({
    scripts:[...document.scripts].filter(e=>!e.src && !["application/ld+json","application/json"].includes(e.type) && e.textContent.trim()).length,
    styles:document.querySelectorAll("style,[style]").length,
    events:[...document.querySelectorAll("*")].filter(e=>[...e.attributes].some(a=>/^on/i.test(a.name))).length,
    sheets:[...document.querySelectorAll('link[rel="stylesheet"]')].filter(e=>e.sheet).length
  }));
  assert.deepEqual([inline.scripts,inline.styles,inline.events],[0,0,0],route+" unexpected inline code");
  assert.ok(inline.sheets>0,route+" CSS did not load");
  const toggle=page.locator(".nav-toggle"), nav=page.locator("#site-primary-nav");
  if(width<=860) {
    assert.ok(await toggle.isVisible());
    assert.equal(await toggle.getAttribute("aria-expanded"),"false");
    await toggle.click();
    assert.equal(await toggle.getAttribute("aria-expanded"),"true");
    assert.ok(await nav.locator('a[href="/contact/"]').isVisible());
    await page.keyboard.press("Escape");
    assert.equal(await toggle.getAttribute("aria-expanded"),"false");
    assert.ok(await toggle.evaluate(e=>document.activeElement===e));
    await toggle.press("Enter");
    assert.equal(await toggle.getAttribute("aria-expanded"),"true");
    await page.locator("main").click({position:{x:5,y:5}});
    assert.equal(await toggle.getAttribute("aria-expanded"),"false");
  } else {
    assert.equal(await toggle.isVisible(),false);
    assert.ok(await nav.locator('a[href="/contact/"]').isVisible());
  }
  assert.deepEqual(await page.evaluate(()=>window.__violations),[],route+" CSP violation");
}
async function main() {
  const browser=await chromium.launch({headless:true});
  try {
    for(const width of [390,860,861,1440]) {
      const base=await context(browser,width,true), candidate=await context(browser,width,false);
      const a=await base.newPage(), b=await candidate.newPage();
      const errors=[];
      b.on("pageerror",e=>errors.push(String(e)));
      for(const route of routes) {
        const [ra,rb]=await Promise.all([a.goto(ORIGIN+route,{waitUntil:"load"}),b.goto(ORIGIN+route,{waitUntil:"load"})]);
        assert.equal(ra.status(),200,route);assert.equal(rb.status(),200,route);
        assert.equal(rb.headers()["content-security-policy"],CSP);
        const [m1,m2]=await Promise.all([measure(a),measure(b)]);
        assert.deepEqual(m2,m1,route+" visual/layout or content regression at "+width);
        await verifyCandidate(b,route,width);
        console.log("PASS "+width+"px "+route+" external CSS/module, matched inline reference, nav, no CSP violations");
      }
      // Actual navigation stays on the local server; never activate external links.
      if(width<=860) await b.locator(".nav-toggle").click();
      await b.locator('#site-primary-nav a[href="/contact/"]').click();
      await b.waitForURL(ORIGIN+"/contact/");
      assert.deepEqual(errors,[]);
      assert.deepEqual(await b.evaluate(()=>window.__violations),[]);
      await base.close();await candidate.close();
    }
    console.log("PASS: "+routes.length+" generated routes x 4 widths; isolated inline-reference comparisons and strict CSP; no external requests");
  } finally {await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
