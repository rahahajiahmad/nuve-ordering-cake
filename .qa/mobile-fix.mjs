import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {preview} from 'vite';
import {initial,change,encode} from '../product.js';
const server=await preview({preview:{host:'127.0.0.1',port:0}});
const url='http://127.0.0.1:'+server.httpServer.address().port+'/?demo=studio';
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try{
 for(const width of [360,1366]){
  const p=await b.newPage({viewport:{width,height:width===360?660:880},hasTouch:width===360,reducedMotion:'reduce'});
  const el=k=>p.locator('[data-control="'+k+'"]'), state=()=>initial(new URL(p.url()).searchParams);
  const errors=[];p.on('pageerror',err=>errors.push(err.message));
  await p.goto(url);
  const preview=await p.locator('.studio-preview').boundingBox();
  assert.ok(preview.height>=p.viewportSize().height*.30);
  await p.screenshot({path:'review/mobile-fix-size-'+width+'.png'});
  await el('weight-more').scrollIntoViewIfNeeded();
  const weight=await el('weight-more').boundingBox();
  const footer=await el('next').boundingBox();
  assert.ok(weight && weight.y+weight.height<footer.y);
  const visible=await el('weight-more').evaluate(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.bottom-2))});
  assert.ok(visible,'Weight control clipped: '+JSON.stringify({weight,footer}));
  assert.ok(weight.height>=44);
  const d=initial();change(d,{shape:2,tiers:3,weight:2,finishes:[2,5,2],colors:[5,3,'#d9baff'],borderColors:[0,2,0],pipes:[[0,1,0,0],[0,3,0,0],[6,0,0,0]]});
  await p.goto(url+'&step=2&design='+encodeURIComponent(encode(d)));
  await el('scope').selectOption('2');
  await el('finish-scope').selectOption('0');
  await el('finish1').click();
  assert.deepEqual(state().finishes,[1,5,2]);
  assert.equal(await el('scope').inputValue(),'2');
  await el('finish-scope').selectOption('1');
  await el('position2').click();
  const wall=await el('border6').locator('img').getAttribute('src');
  await el('position0').click();
  assert.notEqual(await el('border6').locator('img').getAttribute('src'),wall);
  await el('position2').click();await el('pipe-scope').selectOption('0');await el('border6').click();await el('edge1').click();
  assert.deepEqual(state().pipes.map(row=>row[2]),[6,0,0]);
  assert.equal(state().pipeColors[0][2],1);
  assert.equal(state().borderColors[1],2);
  await el('glaze3').click();
  assert.equal(state().borderColors[1],3);
  assert.equal(state().pipeColors[0][2],1);
  assert.equal(state().pipeColors[1][1],2);
  await p.reload();await el('pipe-scope').waitFor();
  assert.equal(state().pipeColors[0][2],1);
  await el('border6').scrollIntoViewIfNeeded();
  await p.screenshot({path:'review/mobile-fix-piping-'+width+'.png'});
  assert.deepEqual(errors,[]);await p.close();console.log(width,'passed');
 }
}finally{await b.close();await server.close()}

