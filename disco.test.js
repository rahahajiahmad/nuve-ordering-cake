import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,encode,bill} from './product.js';
test('tier reduction stays possible for empty, sparse and saturated cakes across all shapes',()=>{
 for(let shape=0;shape<4;shape++)for(const count of [0,1,12]){
  const d=initial();
  change(d,{shape,tiers:3,weight:6});
  assert.equal(d.tiers,3);
  for(const id of count===1?[0]:[16,14,0,1,2,3,4,5,6,7,8,10])
    for(let i=0;i<count;i++)change(d,{add:id});
  const saved=encode(d),before=d.items.length;
  const notice=change(d,{tiers:1,weight:1});
  assert.equal(d.tiers,1);
  assert.ok(d.items.every(p=>p.tier===0));
  if(count<2)assert.equal(d.items.length,count);
  else {assert.ok(d.items.length<before);assert.match(notice,/واگرد/);assert.ok(d.items.some(p=>p.id===16))}
  assert.equal(d.info.price,bill(d).reduce((n,row)=>n+row[1],0));
  for(const design of [saved,encode(d)])assert.equal(encode(initial(new URLSearchParams({design}))),design);
 }
});
test('changing piping never alters weight, dimensions or decoration positions',()=>{
 const d=initial();
 change(d,{tiers:3,items:[0,1,2,14].map(id=>({id})),autoDensity:true,rebalance:true});
 const items=structuredClone(d.items),weight=d.info.finished,dims=d.info.dimensions;
 assert.ok(items.length>4);
 for(let i=0;i<8;i++){
   change(d,{pipes:[[i,i,i,0],[i,i,i,i],[i,i,i,i]]});
   assert.equal(d.pipes[0][0],i);
   assert.deepEqual(d.items,items);
   assert.deepEqual(d.info.dimensions,dims);
   assert.equal(d.info.finished,weight);
 }
});
test('ring covers opposite ledges and leaves celebration picks centered',()=>{
  const d=initial();
  assert.equal(d.pattern,1);
  change(d,{tiers:2,weight:2.5,items:[0,1,2].map(id=>({id})),autoDensity:true,rebalance:true});
  const lower=d.items.filter(p=>p.tier===0);
  for(const axis of ['x','z'])for(const sign of [-1,1])assert.ok(lower.some(p=>p[axis]*sign>.4));
  change(d,{add:14});
  const picks=()=>d.items.filter(p=>p.id>=12);
  assert.equal(picks()[0].x,0);
  change(d,{add:15});
  assert.equal(picks().length,2);
  assert.ok(Math.abs(picks()[0].x+picks()[1].x)<.001);
  change(d,{remove:14});
  assert.equal(picks()[0].x,0);
});
