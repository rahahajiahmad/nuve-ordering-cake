import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {initial,change,encode} from '../product.js';
import {preview} from 'vite';
const server=await preview({preview:{host:'127.0.0.1',port:0}});
const base='http://127.0.0.1:'+server.httpServer.address().port+'/';
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try{
 const p=await b.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 const el=k=>p.locator('[data-control="'+k+'"]'), state=()=>initial(new URL(p.url()).searchParams);
 const d=initial();change(d,{tiers:3,weight:5,items:[1,1,1,1,1,1,2,12].map(id=>({id}))});
 await p.goto(base+'?demo=studio&step=3&design='+encodeURIComponent(encode(d)));
 await el('scope').selectOption('0');
 assert.ok(state().items.filter(x=>x.id===1).every(x=>x.tier===0));
 assert.equal(state().items.find(x=>x.id===12).tier,2);
 await el('scope').selectOption('-1');
 assert.ok(new Set(state().items.filter(x=>x.id===1).map(x=>x.tier)).size>1);
 await el('undo').click();assert.equal(state().decorScope,0);
 await el('step-2').click();await el('border2').click();await el('pipe-scope').selectOption('2');
 assert.deepEqual(state().pipes.map(row=>row[0]),[0,0,2]);
 await el('position2').click();await el('border1').click();await el('pipe-scope').selectOption('0');
 assert.deepEqual(state().pipes.map(row=>row[0]),[0,0,2]);assert.deepEqual(state().pipes.map(row=>row[2]),[1,0,0]);
 await el('step-3').click();assert.equal(await el('scope').inputValue(),'0');
 await p.reload();await el('scope').waitFor();assert.equal(await el('scope').inputValue(),'0');
 await p.evaluate(()=>document.fonts.ready);
 assert.match(await p.evaluate(()=>[...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family).join()),/Vazirmatn/i);
 await p.screenshot({path:'review/tier-scope.png'});assert.deepEqual(errors,[]);
 console.log('scope, undo, piping, reload and font passed');
}finally{await b.close();await server.close()}

