import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Box3 } from 'three';
import { layout, footprints } from './arrange.js';
import { heights, diameters, ornament, tickParty, drizzle } from './party.js';

test('three repeatable compositions preserve placed items, edges and capacity on four shapes', () => {
  for (const shape of [0, 1, 2, 3]) {
    const positions = new Set();
    for (const pattern of [0, 1, 2]) {
      const d = { pattern, shape, tiers: 1, borders: [1], info: { dimensions: [{ radius: 1.23 }] } };
      const request = [0, 0, 1, 1, 2, 2, 5, 7, 12, 13, 14, 16].map((id) => ({ id }));
      const points = layout(d, request);
      assert.ok(points);
      positions.add(JSON.stringify(points));
      assert.deepEqual(layout(d, request), points);
      const extra = layout(d, [...points, { id: 7 }]);
      assert.deepEqual(extra.slice(0, -1), points);
      for (const [i, p] of points.entries()) {
        assert.ok(
          footprints[shape].distance(p.x / 1.23, p.z / 1.23) * 1.23 >= diameters[p.id] / 2 + 0.18,
        );
        for (const q of points.slice(0, i))
          assert.ok(Math.hypot(q.x - p.x, q.z - p.z) >= (diameters[p.id] + diameters[q.id]) / 2 + 0.013);
      }
      const syrup = drizzle(shape, 1.23, points, 1);
      assert.ok(syrup.children.length);
      assert.strictEqual(
        layout(
          d,
          Array.from({ length: 55 }, () => ({ id: 16 })),
        ),
        null,
      );
    }
    assert.equal(positions.size, 3);
  }
});

test('numeral candles from 0 to 9 seat on the cake and fit the box, unlit', () => {
  for (let i = 0; i <= 9; i++) {
    const model = ornament(16, 0, false, i);
    const box = new Box3().setFromObject(model, true);
    assert.ok(Math.abs(box.min.y) < 0.00001);
    assert.ok(box.max.y <= heights[4]);
    assert.ok(Math.max(Math.abs(box.min.x), box.max.x) < diameters[16] / 2);
    assert.equal(tickParty(model, 3), false);
  }
});

test('flame wavers independently with one soft local light, removed on last candle', () => {
  const root = new Group();
  for (const [i, id] of [12, 13, 16].entries()) {
    const part = ornament(id, 0, true, 7);
    part.position.set(i * 0.25, 1, 0);
    root.add(part);
  }
  assert.ok(tickParty(root, 0.2));
  const old = root.getObjectByName('candle-flame').scale.y;
  tickParty(root, 0.34);
  assert.notEqual(old, root.getObjectByName('candle-flame').scale.y);
  assert.equal(root.children.filter((m) => m.isPointLight).length, 1);
  root.remove(...root.children.filter((m) => !m.isPointLight));
  assert.equal(tickParty(root, 0.5), false);
  assert.equal(root.children.length, 0);
});
