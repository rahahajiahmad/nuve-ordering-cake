import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
await mkdir('review',{recursive:true});
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try{for(const width of process.argv.slice(2).map(Number)){
 const p=await b.newPage({viewport:{width,height:width===390?844:870}});
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack?.slice(0,300))});p.setDefaultTimeout(12000);
 const el=k=>p.locator('[data-control="'+k+'"]'),click=k=>el(k).click();
 const shot=async(n,t=750)=>{await p.waitForTimeout(t);await p.screenshot({path:'review/show-'+width+'-'+n+'.png'});console.log(width,n);assert.deepEqual(errors,[])};
 await p.goto('http://127.0.0.1:4180/?demo=studio');
 await shot('start',1480);await click('tools-menu');await click('audio');await click('tools-menu');await click('next');await click('recipes');await click('recipe1');await shot('taste',2000);
 await click('next');await p.waitForTimeout(1200);await click('swatch5');await click('finish5');await click('border2');await click('edge0');await shot('rose',1200);await click('view');await shot('rose-top');
 const r=await p.locator('canvas.stage').boundingBox();
 const x=r.x+r.width*.5;await p.mouse.move(x,r.y+14);await p.mouse.down();await p.mouse.move(x,r.y+r.height-20,{steps:4});await p.mouse.up();
 await p.mouse.move(x,r.y+r.height-20);await p.mouse.down();await p.mouse.move(x,r.y+14,{steps:4});await p.mouse.up();await p.mouse.wheel(0,1800);await shot('low');
 await p.mouse.dblclick(x,r.y+r.height/2);
 await click('next');await click('add-item-0');await click('add-item-1');await shot('fruit');
 await click('decoration-group3');await click('add-item-16');await click('digit-up0');await shot('wheel');await click('digit-apply');await shot('candle');assert.match(await el('add-item-16').innerText(),/۱۱/);
 await click('price-details');await shot('price');await click('close');await click('next');await shot('classic');await click('box1');await shot('box');
 await click('next');await shot('bill');await click('next');await shot('wrap',1750);await shot('done',3100);await click('gift');await shot('card');await click('restart');await p.close();
}}finally{await b.close()}
