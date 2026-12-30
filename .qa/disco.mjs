import {chromium} from 'playwright-core';
import {initial,change,encode} from '../product.js';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
await mkdir('review',{recursive:true});
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try{for(const w of process.argv.slice(2).map(Number)){
 const p=await b.newPage({viewport:{width:w,height:w===390?844:870}});
 const err=[];p.on('pageerror',e=>{err.push(e.message);console.log(e.message)});p.setDefaultTimeout(14000);
 const el=k=>p.locator('[data-control="'+k+'"]'),click=k=>el(k).click();
 const shot=async(n,t=650)=>{await p.waitForTimeout(t);await p.screenshot({path:'review/disco-'+w+'-'+n+'.png'});console.log(w,n);assert.deepEqual(err,[])};
 const d=initial();change(d,{tiers:2,weight:2.5,colors:Array(3).fill('#1b2aaa'),flavors:Array(3).fill({base:0,cream:0,mix:[0,2,3]})});
 await p.goto('http://127.0.0.1:4180/?demo=studio&step=1&design='+encodeURIComponent(encode(d)));
 await click('ingredient1');await shot('swap');await click('replace0');await click('next');await shot('seam',1200);
 await click('next');for(let i=0;i<3;i++)await click('add-item-'+i);
 const rect=await p.locator('canvas.stage').boundingBox();
 await p.mouse.move(rect.x+rect.width*.5,rect.y+10);await p.mouse.down();await p.mouse.move(rect.x+rect.width*.5,rect.y+rect.height*.88,{steps:4});await p.mouse.up();
 await shot('ring');await click('decoration-group2');await click('add-item-10');await shot('truffle');
 await click('decoration-group3');await click('add-item-14');await shot('center');
 await click('next');await click('box1');await click('next');await click('next');
 await shot('turn',850);await shot('pop',1450);await shot('end',2500);
 const card=await el('gift').boundingBox();await click('gift');await shot('reverse',850);
 assert.deepEqual(await el('gift').boundingBox(),card);
 await click('edit-again');await click('decoration-group0');await el('add-item-0').waitFor();await p.close();
}}finally{await b.close()}
