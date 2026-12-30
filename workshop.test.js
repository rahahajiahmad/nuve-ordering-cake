import test from 'node:test';
import assert from 'node:assert/strict';
import {change,initial,encode} from './product.js';
import {pin} from './arrange.js';
const reload=d=>initial(new URLSearchParams({design:encode(d)}));
test('three independent sponges, four fillings, four piping sites survive reload',()=>{
 const d=initial(),flavors=[{base:2,cream:3,mix:[0,1,5]},{base:3,cream:4,mix:[0,2,5,9]},{base:1,cream:1,mix:[]}];
 const pipes=[[1,2,3,0],[4,5,6,7],[0,3,1,4]];
 change(d,{tiers:3,flavors,pipes,finishes:[3,4,5]});
 assert.deepEqual(reload(d).flavors,flavors);
 assert.deepEqual(reload(d).pipes,pipes);
 assert.equal(reload(d).info.price,d.info.price);
 for(const patch of [{flavors:flavors.map(f=>({...f,mix:[0,1,2,3]}))},{flavors:flavors.map(f=>({...f,mix:[0,1,2,5,6]}))},{pattern:5},{pipes:[[8,0,0,0],...pipes.slice(1)]},{flavors:[{base:4,cream:0,mix:[]},...flavors.slice(1)]}]){
   const before=encode(d);assert.ok(change(d,patch));assert.equal(encode(d),before);
 }
});
test('manual placements persist across patterns, reload and tier removal',()=>{
 for(let shape=0;shape<4;shape++){
 const d=initial();change(d,{tiers:2,weight:3,shape,add:1});
 const items=pin(d,0,1,.08,.03);assert.ok(items);change(d,{items});
 for(const pattern of [3,4,1,0,2]){
 change(d,{pattern,add:2});assert.equal(d.pattern,pattern);assert.deepEqual(reload(d).items[0],items[0]);
 }
 change(d,{tiers:1});assert.equal(d.tiers,1);assert.ok(d.items.every(p=>p.tier===0));
 }
});
test('ingredient swap respects both caps and candle, tint and pin survive reload',async()=>{
 const {flavorPatch,portionPatch}=await import('./choices.js');
 const d=initial();
 for(const id of [0,1,2,6]) change(d,flavorPatch(d,null,id));
 assert.equal(flavorPatch(d,null,3),null);
 assert.equal(flavorPatch(d,null,3,6),null);
 change(d,flavorPatch(d,null,3,0));
 assert.deepEqual(d.flavors[0].mix,[1,2,6,3]);
 const before=d.info.price;
 change(d,{colors:['#cb5832',0,0],borderColors:['#bbcc00',0,0],digit:99,add:16});
 change(d,portionPatch(d,0,null,3));
 assert.equal(d.items.length,4);
 assert.equal(encode(reload(d)),encode(d));
 assert.equal(d.info.price,before+65000+90000);
});
test('cherries have a complete red vertex tint, and all slider extremes are valid sRGB',async()=>{
 const {ornament}=await import('./party.js');
 const {icingColor}=await import('./palette.js');
 const {position,color}=ornament(3).children[0].geometry.attributes;
 assert.equal(color.count,position.count);assert.ok(color.getX(0)>color.getY(0));
 for(let h=0;h<=360;h+=15)for(const s of [0,100])for(const l of [31,96])assert.match(icingColor(h,s,l),/^#[a-f0-9]{6}$/);
});
test('area allocation preserves pins and charges per selection group only',()=>{
 const d=initial();change(d,{weight:3,items:[{id:0},{id:1}],rebalance:true,density:0});
 const base=d.info.price,n=d.items.length;
 const p=d.items[0];change(d,{items:pin(d,0,0,p.x,p.z)});
 change(d,{density:2,rebalance:true});
 assert.ok(d.items.length>n);assert.equal(d.info.price,base+180000);
 assert.equal(d.items.find(q=>q.pinned).x,p.x);
 change(d,{boost:1,rebalance:true});
 assert.equal(d.info.price,base+180000);
 assert.equal(encode(reload(d)),encode(d));
 change(d,{items:[]});assert.equal(d.info.price,base);
});
test('ordinary candles share one total limit, never emit light by default',async()=>{
 const {ornament}=await import('./party.js');
 const d=initial();change(d,{weight:3});
 for(let i=0;i<12;i++)assert.equal(change(d,{add:12+i%2}),'');
 assert.ok(change(d,{add:12}));assert.equal(d.items.length,12);
 for(const id of [12,13,16])ornament(id).traverse(o=>assert.ok(!o.isLight&&!o.isSprite));
});
test('premium surcharge scales by tier and is billed once per service',()=>{
 const d=initial();change(d,{tiers:2,weight:3});
 const amount=d.info.price;
 change(d,{flavors:[d.flavors[0],{base:3,cream:1,mix:[0,1,5]},d.flavors[2]],pipes:[[5,0,0,0],[5,0,0,0],[0,0,0,0]]});
 assert.equal(d.info.price,amount+120000+[80000,60000,70000].reduce((s,n)=>s+Math.round(3*n*.49/1.49),0));
});
