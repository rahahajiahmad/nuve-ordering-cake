import {chromium} from "playwright-core";
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
await mkdir("review",{recursive:true});
const browser=await chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader"]});
const p=await browser.newPage({viewport:{width:390,height:844},reducedMotion:"reduce"});
const errors=[];p.on("pageerror",e=>{console.log(e.message);errors.push(e.message)});
const el=k=>p.locator('[data-control="'+k+'"]'),click=k=>el(k).click();
p.setDefaultTimeout(22000);
async function shot(name,selector='.studio-panel'){
 await p.waitForTimeout(220);
 const issues=await p.evaluate(()=>{
   const problems=[];
   for(const svg of document.querySelectorAll('svg.tool-icon')){
    const box=svg.getBoundingClientRect(),node=svg.parentElement,r=node.getBoundingClientRect();
    if(!box.width||node.classList.contains("studio-tile")) continue;
    const dx=Math.abs(box.x+box.width/2-r.x-r.width/2);
    const dy=Math.abs(box.y+box.height/2-r.y-r.height/2);
    if(dy>.51 || (!node.textContent.trim()&&!node.querySelector('select')&&dx>.51)) problems.push([node.dataset.control||node.className,dx,dy]);
   }
   return problems;
 });
 assert.deepEqual(issues,[],name);
 await p.locator(selector).first().screenshot({path:'review/icons-'+name+'.png'});
}
try{
 await p.goto('http://127.0.0.1:4180/?demo=studio');await el('weight-more').waitFor();await p.evaluate(()=>document.fonts.ready);
 await click('weight-more');await click('tier1');await shot('size');
 await click('step-1');await shot('flavor');await click('recipes');await click('recipe1');
 await click('step-2');await shot('cream');
 await click('step-3');await el("layouts").locator("svg").waitFor();await shot('decor');await click('layouts');await shot('patterns','dialog');await click('pattern1');
 for(const width of [320,1366,390]){await p.setViewportSize({width,height:844});await shot(width)}
 await click('decoration-group3');await click('add-item-16');await click('digit-up0');await shot('number','dialog');await click('digit-apply');
 await click('step-4');await shot('box');await click('next');await shot('bill');
 const spec=p.locator('.spec summary');
 await spec.click();await shot('details','.spec summary');await spec.click();
 await click('next');await el('gift').waitFor();await click('flip-card');await shot('card','.delivery');
 await p.goto('http://127.0.0.1:4180/?gallery');await shot('gallery','header');await shot('quantity','.quantity');
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
