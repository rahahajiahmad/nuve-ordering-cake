import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,encode,bill,hasCoating} from './product.js';
import {flavorPatch} from './choices.js';
import {pin} from './arrange.js';
import {decorationPatch} from './service.js';

test('explicit vanilla coating persists independently of legacy colors and prices', () => {
  const d = initial();
  change(d, { tiers: 3, weight: 4, colors: [0, 4, 0] });
  const price = d.info.price;
  const read = design => initial(new URLSearchParams({ design }));
  const legacy = JSON.parse(encode(d).slice(3)).slice(0, -1);
  const old = read('v3.' + JSON.stringify(legacy));
  assert.deepEqual([0, 1, 2].map(i => hasCoating(old, i)), [false, true, false]);
  change(d, { coatingMask: 4 });
  const saved = read(encode(d));
  assert.deepEqual([0, 1, 2].map(i => hasCoating(saved, i)), [false, true, true]);
  assert.equal(saved.info.price, price);
});

test('a shared ingredient fills missing tiers and only replaces on full tiers',()=>{
  const d=initial();
  change(d,{tiers:2,flavors:[[0,5],[1,2,3,5],[4,6]].map(mix=>({base:0,cream:0,mix}))});
  assert.equal(flavorPatch(d,null,0),null);
  change(d,flavorPatch(d,null,0,1));
  assert.deepEqual(d.flavors.map(f=>f.mix),[[0,5],[2,3,5,0],[4,6]]);
  change(d,flavorPatch(d,null,0));
  assert.deepEqual(d.flavors.map(f=>f.mix),[[5],[2,3,5],[4,6]]);
});

test('one service charge survives stepping, then disappears with the last ingredient',()=>{
  const d=initial(),base=d.info.price;
  change(d,decorationPatch(d,0));
  change(d,decorationPatch(d,0,null,1));
  assert.equal(d.info.price,base+90000);
  change(d,{density:2,fixedCounts:[],rebalance:true});
  assert.equal(d.info.price,base+180000);
  change(d,decorationPatch(d,0));
  assert.equal(d.info.price,base);
  change(d,{box:1});
  assert.equal(d.info.price,base+115000);
  assert.equal(bill(d).reduce((sum,row)=>sum+row[1],0),d.info.price);
});

test('a valid hand placement survives a shape change, candles and a URL round trip',()=>{
  const d=initial();change(d,{weight:3,add:1});
  change(d,{items:pin(d,0,0,.38,.11)});
  const original=d.items[0];assert.ok(original.pinned);
  for(const digit of [0,99]){
    change(d,{digit,shape:3,...(digit===0?{add:16}:{})});
    const loaded=initial(new URLSearchParams({design:encode(d)}));
    assert.equal(loaded.digit,digit);
    assert.equal(loaded.items.filter(p=>p.id===16).length,1);
    assert.deepEqual(loaded.items[0],original);
  }
});

test('incomplete and out-of-range links recover to a usable blank cake',()=>{
  const data=JSON.parse(encode(initial()).slice(3));
  data[8]=[[1,0,0,12]];
  for(const design of ['','v3.[','v3.'+JSON.stringify(data)]){
    const d=initial(new URLSearchParams({design}));
    assert.ok(d.notice);assert.equal(d.items.length,0);assert.equal(d.tiers,1);
    assert.equal(change(d,{weight:2}),'');
  }
});
