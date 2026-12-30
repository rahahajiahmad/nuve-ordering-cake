import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir, readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {extname,resolve,sep} from 'node:path';
import {initial,change,encode,bill} from '../product.js';

const root=process.argv[2] && resolve(process.argv[2]);
const server=createServer(async(req,res)=>{
  try{
    const path=new URL(req.url,'http://localhost').pathname;
    assert.ok(path.startsWith('/nuve/'));
    const file=resolve(root,decodeURIComponent(path.slice(6))||'index.html');
    assert.ok(file.startsWith(root+sep));
    const type={'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.woff2':'font/woff2'}[extname(file)];
    const data=await readFile(file);
    res.writeHead(200,{'Content-Type':type||'application/octet-stream'}).end(data);
  }catch{res.writeHead(404).end()}
});
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try{
 if(root)await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 const base=root?'http://127.0.0.1:'+server.address().port+'/nuve/':'http://127.0.0.1:4180/';
 const out=root?'review/public':'review/studio';
 await mkdir(out,{recursive:true});
 const sizes=[[320,568],[390,844],[430,932],[768,1024],[1366,844],[844,390]];
 const p=await browser.newPage({hasTouch:true,reducedMotion:'reduce',viewport:{width:320,height:568}});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
 p.on('requestfailed',r=>{if(r.failure().errorText!=='net::ERR_ABORTED')errors.push(r.url())});
 const el=k=>p.locator('[data-control="'+k+'"]');
 const design=()=>new URL(p.url()).searchParams.get('design');
 const shot=async(name,list=sizes)=>{
   for(const [width,height] of list){
     await p.setViewportSize({width,height});
     await p.waitForTimeout(320);
     await p.screenshot({path:out+'/'+width+'-'+name+'.png'});
     const issues=await p.evaluate(()=>{
       const problems=[];
       for(const s of ['html','.studio-options','dialog[open]','.sheet-body']){
         const e=document.querySelector(s);
         if(e&&e.scrollWidth>e.clientWidth+1)problems.push(s+' overflow');
       }
       for(const c of ['next','edit-again','close','restart']){
         const e=document.querySelector('[data-control="'+c+'"]');
         if(!e||!e.getClientRects().length)continue;
         const r=e.getBoundingClientRect();
         if(r.y<0||r.bottom>innerHeight+1||r.height<44||r.width<44)problems.push([c,r.x,r.y,r.width,r.height]);
       }
       return problems;
     });
     if(issues.length)errors.push([width,name,issues]);
   }
   console.log(name,errors.length);
 };
 function config(tiers,box){
   const d=initial();
   change(d,{tiers,weight:3,box,items:[0,0,0,1,1,1,2,2,2,2].map(id=>({id})),
     flavors:[0,1,2].map(base=>({base,cream:1,mix:[0,1,2,6]}))});
   assert.equal(d.items.length,10);assert.equal(d.tiers,tiers);
   return d;
 }
 const d=config(2,1);
 const visit=async(step,d,review=false)=>{
   await p.goto(base+'?demo=studio&step='+step+'&design='+encodeURIComponent(encode(d))+(review?'&review=bill':''));
   await el('next').waitFor();
   assert.equal(await p.locator('body').getAttribute('data-page'),String(step));
   // V8 builds can differ at the last bit of trigonometric coordinates.
   const parse=str=>JSON.parse(str.slice(3),(_,v)=>typeof v==='number'?Math.round(v*1e12)/1e12:v);
   assert.equal(design().slice(0,3),'v3.');
   assert.deepEqual(parse(design()),parse(encode(d)));
   const total=d.info.price.toLocaleString('fa-IR').replaceAll('٬',',');
   assert.equal(bill(d).reduce((n,row)=>n+row[1],0),d.info.price);
   assert.ok((await el('price-details').innerText()).includes(total));
   if(review)assert.ok((await p.locator('.receipt-total').innerText()).includes(total));
 };
 for(let i=0;i<=4;i++){
   await visit(i,d);
   if(i===0){
     await p.evaluate(()=>document.fonts.ready);
     const fonts=await p.evaluate(()=>[...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family));
     console.log(fonts);
     if(root)assert.match(fonts.join(),/vazirmatn/i);
     await p.locator('canvas.stage').press('ArrowUp');
     assert.equal(await el('view').getAttribute('aria-pressed'),'true');
     await p.locator('canvas.stage').press('ArrowDown');
   }
   await shot(['size','taste','cream','decor','box'][i]);
   if(i===3){
     await p.setViewportSize({width:320,height:568});
     await el('price-details').press('Enter');
     await shot('price',[sizes[0],sizes[1],sizes[4],sizes[5]]);
     assert.equal(await p.locator('.fee-total strong').last().innerText(),await el('price-details').locator('span').first().innerText());
     await p.keyboard.press('Escape');
     assert.equal(await p.evaluate(()=>document.activeElement.dataset.control),'price-details');
     await p.setViewportSize({width:320,height:568});
     await el('add-item-3').scrollIntoViewIfNeeded();
     await el('add-item-3').tap({trial:true});
   }
 }
 await visit(4,d,true);await shot('bill');
 const saved=design();await el('back').tap();assert.equal(design(),saved);
 for(const tiers of [1,3])for(const box of [0,1]){
   const cake=config(tiers,box);
   await visit(4,cake,true);
   const original=design();await el('next').tap();await el('gift').waitFor();
   const label='end-'+tiers+'-'+box;
   await shot(label);
   const r=await el('gift').boundingBox();
   await el('flip-card').tap();await p.waitForTimeout(720);
   assert.deepEqual(await el('gift').boundingBox(),r);
   await shot(label+'-back',[sizes[5],sizes[1],sizes[4]]);
   await el('edit-again').tap();assert.equal(design(),original);
 }
 await p.goto(base+'?gallery');await p.locator('.quantity').first().waitFor();
 await shot('gallery',[sizes[1],sizes[4]]);
 assert.deepEqual(errors,[]);
}finally{server.close();await browser.close()}
