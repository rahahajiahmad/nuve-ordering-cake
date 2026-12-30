import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {initial,change,encode} from '../product.js';
import {mkdir} from 'node:fs/promises';
await mkdir('review',{recursive:true});
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try{
const p=await b.newPage({viewport:{width:1012,height:680}});
const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
const d=initial();
change(d,{shape:2,colors:[4,4,4],finishes:[5,5,5],borders:[1,0,0],flavors:[0,1,2].map(i=>({base:i,cream:1,mix:[0,5]})),items:[9,1,4,8].map(id=>({id})),autoDensity:true,rebalance:true,box:1});
const el=k=>p.locator('[data-control="'+k+'"]');
const shot=async(label,ms=350)=>{await p.waitForTimeout(ms);await p.screenshot({path:'review/delivery-'+label+'.png'});console.log(label)};
await p.goto('http://127.0.0.1:4180/?demo=studio&step=4&design='+encodeURIComponent(encode(d)));
await el('next').click();await el('next').click();
await shot('start',450);await shot('sleeve',850);await shot('ribbon',900);await shot('arrival',550);
await el('edit-again').waitFor();await shot('1012');
for(const [width,height] of [[1366,844],[768,680],[390,844],[320,568]]){
 await p.setViewportSize({width,height});await shot(width);
 const r=await el('gift').boundingBox();const a=await el('edit-again').boundingBox();
 assert.ok(r.y>=0&&a.y+a.height<=height+1);
 await el('gift').click();await shot(width+'-back',720);
 assert.match(await p.locator('.gift-back').innerText(),/کرم شکلاتی/);
 assert.ok(await p.locator('.gift-back').evaluate(el=>el.scrollHeight<=el.clientHeight+1));
 assert.deepEqual(await el('gift').boundingBox(),r);
 await el('flip-card').click();await p.waitForTimeout(680);
}
assert.deepEqual(errors,[]);
}finally{await b.close()}
