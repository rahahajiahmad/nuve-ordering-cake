import test from 'node:test';
import assert from 'node:assert/strict';
import { initial, change, encode, maxima } from './product.js';
import { footprints } from './arrange.js';
import { diameters } from './ornaments.js';
test('dimensions, half-kg steps, recipe densities, clear box and supported weight range', () => {
  const d = initial();
  let count = 0;
  for (let shape = 0; shape < 4; shape++)
    for (let tiers = 1; tiers <= 3; tiers++)
      for (let recipe = 0; recipe < 6; recipe++)
        for (let base = 0; base < 2; base++) {
          change(d, { shape, tiers, recipe, base, items: [] });
          const { min, max } = d.info;
          for (let weight = min; weight <= max; weight += 0.5) {
            assert.equal(change(d, { weight }), '');
            const { dimensions, side, clearance } = d.info;
            assert.equal(dimensions.length, tiers);
            assert.ok(Math.abs(d.info.weight - weight) < 0.06);
            for (const [i, t] of dimensions.entries()) {
              assert.ok(side >= Math.max(t.width, t.depth) + 3.9);
              assert.ok(clearance >= t.height * tiers + 5.9);
              if (i) assert.ok(t.radius < dimensions[i - 1].radius);
            }
            count++;
          }
        }
  assert.ok(count > 500);
  for (const patch of [
    { tiers: 0 },
    { tiers: 4 },
    { weight: 1.2 },
    { weight: 6.5 },
    { base: 2 },
    { recipe: 6 },
    { box: 2 },
  ])
    assert.ok(change(d, patch));
});
test('fixed spacing, edges, removal, URL round-trip and incompatible resize', () => {
  for (let shape = 0; shape < 4; shape++) {
    const d = initial();
    change(d, { shape, items: [], borders: [1, 0, 0], weight: 1 });
    for (let k = 0; k < 30; k++) {
      const prev = encode(d);
      const id = [0, 1, 4, 6, 7, 2][k % 6];
      const snapshot = structuredClone(d.items);
      if (change(d, { add: id })) {
        assert.equal(encode(d), prev);
        break;
      }
      assert.deepEqual(d.items.slice(0, -1), snapshot);
    }
    const r = d.info.dimensions[0].radius;
    for (const [i, a] of d.items.entries()) {
      assert.ok(footprints[shape].distance(a.x / r, a.z / r) * r >= diameters[a.id] / 2 + 0.18);
      for (const b of d.items.slice(i + 1))
        assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > (diameters[a.id] + diameters[b.id]) / 2);
    }
    const stored = encode(d);
    assert.equal(encode(initial(new URLSearchParams({ design: stored }))), stored);
    assert.ok(change(d, { tiers: 3, borders: [1, 1, 1] }));
    assert.equal(encode(d), stored);
    const kept = d.items.slice(0, -1);
    change(d, { remove: d.items.at(-1).id });
    assert.deepEqual(d.items, kept);
  }
});
test('all maxima, zero and independent tiers', () => {
  const d = initial();
  for (let id = 0; id < 11; id++) {
    change(d, { weight: 3.5, borders: [0, 0, 0], items: [] });
    assert.ok(change(d, { remove: id }));
    for (let i = 0; i < maxima[id]; i++) assert.equal(change(d, { add: id }), '');
    assert.ok(change(d, { add: id }));
  }
  change(d, { items: [], tiers: 3, colors: [0, 1, 2], finishes: [1, 0, 2], drizzle: true });
  change(d, { tiers: 1 });
  change(d, { tiers: 3 });
  assert.deepEqual(d.colors, [0, 1, 2]);
  assert.deepEqual(d.finishes, [1, 0, 2]);
  assert.equal(d.drizzle, true);
});
test('blank start, itemized receipt and saved custom cake', async () => {
  const { bill, rules } = await import('./product.js');
  const d = initial();
  assert.deepEqual(d.items, []);
  assert.deepEqual(d.borders, [0, 0, 0]);
  assert.equal(d.drizzle, false);
  const cost = d.info.price;
  change(d, { add: 0 });
  change(d, { add: 0 });
  change(d, { drizzle: true, box: 1 });
  assert.equal(
    d.info.price,
    cost + 90000 + rules.pack[1] - rules.pack[0],
  );
  assert.equal(
    bill(d).reduce((sum, [, v]) => sum + v, 0),
    d.info.price,
  );
  assert.deepEqual(initial(new URLSearchParams({ design: encode(d) })).items, d.items);
});
test('party decorations retain footprint, price and packed headroom', async () => {
  const { diameters, heights, ornament } = await import('./party.js');
  const { Box3 } = await import('three');
  for (const id of [12, 13, 14, 15]) {
    const d = initial();
    const original = d.info.price;
    for (let n = 0; n < maxima[id]; n++) assert.equal(change(d, { add: id }), '');
    assert.ok(change(d, { add: id }));
    assert.equal(d.info.price,original+45000);
    const obj = ornament(id, 0, false);
    const bounds = new Box3().setFromObject(obj, true);
    assert.ok(bounds.max.y <= heights[id - 12]);
    assert.ok(Math.abs(bounds.min.y) < 0.001);
    assert.ok(d.info.clearance - d.info.dimensions[0].height >= bounds.max.y * 10 + 1.9);
    assert.ok(bounds.max.x - bounds.min.x <= diameters[id]);
    assert.deepEqual(initial(new URLSearchParams({ design: encode(d) })).items, d.items);
  }
});
