// Phone audit: opens every screen on a 390px touch viewport and reports inputs under 16px (iOS Safari zooms on those) and horizontal overflow.
// Run with the app up:  node scripts/mobile-audit.mjs   (BASE=http://localhost:3000 by default; needs Google Chrome on macOS)
import { spawn } from "node:child_process"; import fs from "node:fs";
const C = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const BASE = process.env.BASE ?? "http://localhost:3000";
const p = spawn(C, ["--headless=new","--disable-gpu","--remote-debugging-port=9360","--window-size=390,844","--user-data-dir=/private/tmp/claude-501/s/518123139091/scratchpad/prof6","about:blank"],{stdio:"ignore"});
await new Promise(r=>setTimeout(r,5000));
const tabs = await (await fetch("http://localhost:9360/json")).json();
const ws = new WebSocket(tabs.find(t=>t.type==="page").webSocketDebuggerUrl); await new Promise(r=>ws.onopen=r);
let id=0; const pend={};
ws.onmessage=e=>{const m=JSON.parse(e.data); if(m.id&&pend[m.id]) pend[m.id](m.result)};
const send=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}))});
const ev=async(x)=>{const r=await send("Runtime.evaluate",{expression:x,awaitPromise:true,returnByValue:true}); return r.result?.value};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:2,mobile:true});
await send("Emulation.setTouchEmulationEnabled",{enabled:true});
const go=async(u,ms=3500)=>{await send("Page.navigate",{url:BASE+u}); await wait(ms);};
const click=(t,sel="button")=>ev(`(()=>{const b=[...document.querySelectorAll(${JSON.stringify(sel)})].find(b=>b.textContent.trim().startsWith(${JSON.stringify(t)})); if(!b) return false; b.click(); return true})()`);

const probe = `(() => {
  const W = window.innerWidth;
  const vis = e => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const small = [...document.querySelectorAll('input,select,textarea')].filter(e => vis(e) && !['checkbox','radio','range','file','color','hidden'].includes(e.type)).map(e => ({ el: e.tagName.toLowerCase() + (e.type?'['+e.type+']':'') + (e.getAttribute('aria-label')?' "'+e.getAttribute('aria-label')+'"':e.placeholder?' "'+e.placeholder+'"':''), px: parseFloat(getComputedStyle(e).fontSize) })).filter(x => x.px < 16);
  const total = [...document.querySelectorAll('input,select,textarea')].filter(vis).length;
  const over = document.documentElement.scrollWidth > W + 1 ? [...document.querySelectorAll('body *')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > W + 1 && vis(e) && !e.closest('[class*="overflow-x-auto"], [class*="overflow-hidden"], [class*="marquee"], [class*="no-scrollbar"], .fixed, svg'); }).slice(0, 4).map(e => e.tagName.toLowerCase() + '.' + String(e.className).split(' ').slice(0, 4).join('.') + ' right=' + Math.round(e.getBoundingClientRect().right)) : [];
  return { inputs: total, small, scrollW: document.documentElement.scrollWidth, W, over };
})()`;
const results = [];
const check = async (name) => { const r = await ev(probe); results.push([name, r]); };

await go("/"); await check("home");
await go("/features"); await check("features");
await go("/pricing"); await check("pricing");
await go("/faq"); await check("faq");

// setup wizard, every step
await go("/setup"); await check("setup step 1");
await click("Continue"); await wait(500); await check("setup step 2 (details)");
await ev(`(()=>{const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; document.querySelectorAll('input').forEach((i,n)=>{set.call(i, n===0?'My Cafe':'0241112222'); i.dispatchEvent(new Event('input',{bubbles:true}));})})()`);
await click("Continue"); await wait(500); await check("setup step 3 (branding)");
await click("Continue"); await wait(500); await check("setup step 4 (menu)");

// storefront + product modal + checkout
await go("/s/a-plus-restaurant"); await check("storefront");
await ev(`[...document.querySelectorAll('.nb-lift')].find(e=>e.textContent.includes('Banku'))?.click()`); await wait(600); await check("product modal");
await ev(`localStorage.setItem('subapos:cart:a-plus-restaurant', JSON.stringify({m3:1}))`);
await go("/s/a-plus-restaurant/checkout"); await check("checkout");

// dashboard
await go("/dashboard"); await check("terminal");
await click("Add discount"); await wait(300); await check("terminal + discount form");
await click("No shift"); await wait(300); await check("terminal + shift float");
await ev(`document.querySelector('[aria-label="Quick add Banku"]')?.click()`); await wait(200);
await click("Request payment"); await wait(100);
await ev(`[...document.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith('MoMo'))?.click()`);
for (const [u, n] of [["/dashboard/kitchen","kitchen"],["/dashboard/tables","tables"],["/dashboard/pickup","pickup"],["/dashboard/reports","reports"],["/dashboard/payments","payments"],["/dashboard/builder","builder"],["/dashboard/qr","qr"]]) { await go(u); await check(n); }

let bad = 0;
for (const [name, r] of results) {
  const issues = [];
  if (r.small.length) issues.push(`${r.small.length} input(s) under 16px: ` + r.small.slice(0, 3).map((x) => `${x.el} ${x.px}px`).join("; "));
  if (r.over.length) issues.push(`horizontal overflow (page ${r.scrollW}px > screen ${r.W}px): ` + r.over.join(" | "));
  if (issues.length) bad++;
  console.log(`${issues.length ? "ISSUE" : "ok   "}  ${name.padEnd(26)} inputs:${String(r.inputs).padStart(2)}  ${issues.join("  //  ")}`);
}
console.log(`\n${results.length - bad}/${results.length} screens clean`);
p.kill(); process.exit(0);
