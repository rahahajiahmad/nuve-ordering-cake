import test from 'node:test';
import assert from 'node:assert/strict';
import {change,initial,encode} from './product.js';
import {decorationPatch,decorationLimit,relocateDecorations} from './service.js';
import {footprints} from './arrange.js';
import {diameters} from './party.js';
import {distribute} from './filling.js';

const reload=d=>initial(new URLSearchParams({design:encode(d)}));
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
