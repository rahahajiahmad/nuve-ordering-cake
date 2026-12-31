import test from 'node:test';
import assert from 'node:assert/strict';
import {change,initial,encode,noDecorationSpace} from './product.js';
import {pipingPatch} from './choices.js';
import {decorationPatch,decorationLimit,relocateDecorations} from './service.js';
import {footprints,fillSurface} from './arrange.js';
import {restrictSharedDecorations,flavorSurcharge} from './service.js';
import {restrictSharedPiping} from './choices.js';
import {rules} from './product.js';
import {diameters} from './party.js';
import {distribute} from './filling.js';

const reload=d=>initial(new URLSearchParams({design:encode(d)}));
test('each tier of a one-kilo stacked cake has its own usable surface',()=>{
  for(const shape of [0,1,2,3]){
    const d=initial();
    change(d,{shape,tiers:3,weight:1,autoDensity:true});
    for(const target of [0,1,2]){
      const previous=d.items.slice();
      const items=fillSurface(d,1,target);
      assert.ok(items.length>previous.length);
      assert.ok(items.slice(previous.length).every(p=>p.tier===target));
      change(d,{items});
      assert.deepEqual(d.items.slice(0,previous.length),previous);
    }
  }
});
test('narrowing shared placements preserves explicitly placed decorations',()=>{
  const d=initial();
  change(d,{tiers:3,weight:5,items:[{id:1},{id:1},{id:1},{id:2,target:1},{id:12}]});
  const patch=restrictSharedDecorations(d,0);
  assert.ok(patch.items.some(p=>p.id===1&&p.tier===0));
  assert.ok(patch.items.filter(p=>p.id===1).every(p=>p.tier===0));
  assert.deepEqual(patch.items.filter(p=>p.id!==1),d.items.filter(p=>p.id!==1));
});
test('shared piping narrows to the selected tier and only at the current position',()=>{
  const d=initial();
  change(d,{tiers:3,pipes:[[2,1,0,0],[2,0,0,0],[2,0,0,0]]});
  const patch=restrictSharedPiping(d,1,0);
  assert.deepEqual(patch.pipes.map(row=>row[0]),[0,2,0]);
  assert.equal(patch.pipes[0][1],1);
});
test('only vanilla sponge is included in the base price',()=>{
  const d=initial();
  for(const base of [0,1,2,3]){
    change(d,{flavors:d.flavors.map(f=>({...f,base}))});
    assert.equal(flavorSurcharge(d,rules,0),base===0?0:Math.round(d.weight*80000));
  }
});
test('fill uses the exposed surface and switching scope preserves each tier',()=>{
  for(const shape of [0,1,2,3]){
    const d=initial();
    change(d,{shape,tiers:3,weight:5,autoDensity:true});
    const lower=fillSurface(d,6,0);
    assert.ok(lower.length>0&&lower.every(p=>p.tier===0));
    change(d,{items:lower,fixedCounts:[6]});
    change(d,{decorScope:1});
    const middle=fillSurface(d,1,1);
    assert.ok(middle.length>lower.length);
    change(d,{items:middle,fixedCounts:[1,6]});
    change(d,{decorScope:-1});
    assert.deepEqual(d.items,middle);
    assert.equal(encode(reload(d)),encode(d));
    const all=fillSurface(d,1);
    assert.ok(all.some(p=>p.tier===2));
    change(d,{items:all});
    assert.deepEqual(fillSurface(d,1),all);
    assert.equal(encode(reload(d)),encode(d));
  }
});
test('piping colors belong to the tier, location and style across reloads',()=>{
  let d=initial();
  change(d,{tiers:3,weight:8});
  change(d,pipingPatch(d,[0],0,1));
  change(d,pipingPatch(d,[0],0,undefined,2));
  change(d,pipingPatch(d,[1],0,5));
  change(d,pipingPatch(d,[1],0,undefined,'#ffcc44'));
  change(d,pipingPatch(d,[0],0,3));
  change(d,pipingPatch(d,[0],0,undefined,4));
  change(d,{tiers:2});
  d=reload(d);
  change(d,pipingPatch(d,[0],0,1));
  assert.deepEqual(d.pipes.map(row=>row[0]),[1,5,0]);
  assert.deepEqual(d.pipeColors.map(row=>row[0]),[2,'#ffcc44',null]);
  change(d,pipingPatch(d,[0],0,3));
  assert.equal(d.pipeColors[0][0],4);
});
test('one decoration can use the shared space and full additions leave the design intact',()=>{
  const d=initial();
  change(d,{weight:2.5});
  const limit=decorationLimit(d,0,8);
  for(let n=0;n<=limit;n++)adjust(d,0,undefined,1);
  assert.ok(d.items.length>limit);
  while(true){
    const snapshot=encode(d);
    const message=change(d,decorationPatch(d,0,undefined,1));
    if(!message)continue;
    assert.equal(message,noDecorationSpace);
    assert.equal(encode(d),snapshot);
    break;
  }
  adjust(d,0,undefined,-1);
  adjust(d,0,undefined,1);
  assert.equal(encode(reload(d)),encode(d));
});
test('usable surface controls counts and the chosen tier survives resizing',()=>{
  const d=initial();
  const small=decorationLimit(d,1,20);
  change(d,{weight:3.5});
  assert.ok(decorationLimit(d,1,20)>small);
  change(d,{tiers:3,weight:6,items:Array.from({length:9},()=>({id:1}))});
  assert.ok(decorationLimit(d,1,20)>20);
  change(d,relocateDecorations(d,1));
  change(d,{tiers:2});
  assert.ok(d.items.length>0);
  assert.ok(d.items.every(p=>p.tier===1));
  assert.equal(reload(d).decorScope,1);
});
function adjust(d,id,tier,step){
  const before=d.info;
  const reason=change(d,decorationPatch(d,id,tier,step));
  assert.notEqual(d.info,before,reason);
}
test('shared edible decorations reach every exposed tier on all four shapes',()=>{
  for(const tiers of [2,3])for(let shape=0;shape<4;shape++){
    const d=initial();
    change(d,{tiers,shape});
    for(const id of [0,1,2])adjust(d,id);
    for(const [tier,dim] of d.info.dimensions.entries()){
      const row=d.items.filter(p=>p.tier===tier);
      assert.deepEqual(new Set(row.map(p=>p.id)),new Set([0,1,2]));
      const clearance=r=>p=>footprints[shape].signed(p.x/r,p.z/r)*r;
      const above=d.info.dimensions[tier+1]?.radius;
      const size=p=>diameters[p.id]*(p.scale??1)/2;
      for(const [i,p] of row.entries()){
        assert.ok(clearance(dim.radius)(p)>=size(p));
        if(above)assert.ok(clearance(above)(p)<=-size(p));
        for(const q of row.slice(i+1))assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>size(p)+size(q));
      }
    }
    assert.equal(encode(reload(d)),encode(d));
  }
});
test('a tier step changes one piece without touching other tiers, price or saved counts',()=>{
  const d=initial();change(d,{tiers:2});
  adjust(d,0);
  const price=d.info.price;
  const top=()=>d.items.filter(p=>p.tier===1);
  const original=top();
  const lower=()=>d.items.filter(p=>p.tier===0&&p.id===0).length;
  const n=lower();
  adjust(d,0,0,1);assert.equal(lower(),n+1);assert.deepEqual(top(),original);
  assert.equal(d.info.price,price);
  const saved=reload(d);
  adjust(saved,1);
  assert.equal(saved.items.filter(p=>p.tier===0&&p.id===0).length,n+1);
  adjust(d,0,0,-1);assert.equal(lower(),n);assert.deepEqual(top(),original);
  adjust(d,0,0);assert.equal(lower(),0);assert.deepEqual(top(),original);
  adjust(d,1);assert.equal(lower(),0);
});
test('the mixed circular border spaces fruit by its edges, not its centre',()=>{
  const d=initial();change(d,{tiers:2});
  for(const id of [0,1,2])adjust(d,id);
  const radius=p=>diameters[p.id]*(p.scale??1)/2;
  for(const tier of [0,1]){
    const ring=d.items.filter(p=>p.tier===tier).sort((a,b)=>Math.atan2(a.z,a.x)-Math.atan2(b.z,b.x));
    const gaps=ring.map((p,i)=>{
      const q=ring[(i+1)%ring.length];
      return Math.hypot(p.x-q.x,p.z-q.z)-radius(p)-radius(q);
    });
    assert.ok(Math.max(...gaps)-Math.min(...gaps)<.01);
  }
});
test('filling coverage is repeatable, separated and independent of ingredient order',()=>{
  for(let shape=0;shape<4;shape++)for(const radius of [.65,1,1.3]){
    const ids=[0,1,2,5];
    const spots=distribute(ids,shape,radius);
    assert.deepEqual(new Set(spots.map(p=>p.id)),new Set(ids));
    assert.deepEqual(spots,distribute([...ids].reverse(),shape,radius));
    const r=radius*.954;
    for(const [i,p] of spots.entries()){
      assert.ok(footprints[shape].signed(p.x/r,p.z/r)*r>p.size/2);
      for(const q of spots.slice(i+1))assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>(p.size+q.size)/2);
    }
  }
});
