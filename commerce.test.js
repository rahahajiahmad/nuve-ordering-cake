import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { initial, change, encode, bill, rules } from './product.js';
import { dates, digits, times, validContact, slotText } from './pickup-times.js';
import { orders } from './demo-orders.js';

const restore = (design) => initial(new URLSearchParams({ design }));

function apply(d, patch) {
  const previous = d.info;
  const notice = change(d, patch);
  assert.notEqual(previous, d.info, notice || JSON.stringify(patch));
}

test('every supported half-kilo step preserves or increases every tier dimension', () => {
  for (let shape = 0; shape < 4; shape++)
    for (let tiers = 1; tiers <= 3; tiers++)
      for (let base = 0; base <= 1; base++)
        for (let recipe = 0; recipe < 6; recipe++) {
          const d = initial();
          apply(d, { shape, tiers, base, recipe });
          const { min, max } = d.info;
          assert.equal(min,1);
          assert.equal(max,rules.maxWeight);
          let previous;
          for (let weight = min; weight <= max; weight += 0.5) {
            apply(d, { weight });
            assert.equal(d.weight, weight);
            assert.equal(d.info.weight, weight);
            assert.equal(d.info.dimensions.length, tiers);
            if (previous) {
              for (const [i, tier] of d.info.dimensions.entries()) {
                for (const key of ['width', 'depth', 'radius', 'height']) {
                  assert.ok(
                    tier[key]+1e-10 >= previous.dimensions[i][key],
                    JSON.stringify({ shape, tiers, base, recipe, weight, i, key }),
                  );
                }
              }
              assert.ok(d.info.price > previous.price);
              assert.ok(d.info.side >= previous.side && d.info.clearance >= previous.clearance);
              assert.ok(d.info.platterRadius >= previous.platterRadius);
              if(weight>3)assert.ok(d.info.platterRadius>1.65);
            }
            previous = d.info;
          }
        }
});

test('three-tier recipe detour retains original intent and reverses the price, even after reload', () => {
  const d = initial();
  apply(d, { tiers: 3, weight: 3 });
  const before = encode(d);
  const original = d.info.price;
  apply(d, { recipe: 5 });
  assert.equal(d.requested, 3);
  assert.equal(d.weight, 3);
  assert.equal(d.info.price, original+3*60000);
  const reloaded = restore(encode(d));
  apply(reloaded, { recipe: 0 });
  assert.equal(encode(reloaded), before);
  assert.equal(reloaded.info.price, original);
  apply(d, { weight: 4 });
  apply(d, { recipe: 0 });
  assert.equal(d.weight, 4, 'a later explicit weight supersedes the original request');
});

test('active-tier finish, border, color, lettering and food mass match the receipt', () => {
  const d = initial();
  const startingPrice = d.info.price;
  apply(d, { finishes: [1, 2, 0], colors: [3, 4, "#aaccff"], borders: [1, 1, 1], inscription: 'تولدت مبارک' });
  assert.equal(d.info.grams, 0);
  assert.equal(d.info.finished,d.weight);
  assert.equal(
    d.info.price,
    startingPrice,
  );
  apply(d, { add: 0, drizzle: true });
  apply(d, { add: 0 });
  apply(d, { add: 12 });
  const grams = 2 * rules.grams[0] + rules.grams[11];
  assert.equal(d.info.grams, grams);
  assert.equal(d.info.finished, d.weight + grams / 1000);
  assert.equal(
    bill(d).reduce((sum, [, amount]) => sum + amount, 0),
    d.info.price,
  );
  apply(d, { tiers: 2, weight: 3 });
  assert.equal(bill(d).filter(([label]) => label.startsWith('پوشش')).length, 0);
  assert.equal(
    d.info.price,
    3 * rules.kg +
      rules.tier +
      rules.pack[0]+90000+45000,
  );
});

test('snapshots restore positions, styling and numeric candle exactly across undo and redo', () => {
  const d = initial();
  apply(d, { borderColors: [2, 4, 0], borders: [1, 0, 0], inscription: 'آوا', box: 1 });
  for (const id of [0, 1, 1, 2, 16]) apply(d, { add: id });
  const snapshots = [];
  for (const pattern of [0, 1, 2]) {
    apply(d, { pattern, digit: [0,10,99][pattern] });
    snapshots.push(encode(d));
    assert.equal(bill(d).length, d.tiers>1 ? 5 : 4);
    assert.equal(restore(encode(d)).digit,d.digit);
  }
  assert.equal(new Set(snapshots.map((s) => JSON.stringify(restore(s).items))).size, 3);
  for (const i of [1, 0, 1, 2]) {
    const restored = restore(snapshots[i]);
    assert.equal(encode(restored), snapshots[i]);
    assert.equal(restored.info.price, d.info.price);
  }
  const last = encode(d);
  for (const invalid of [
    { digit: 100 },
    { digit: -1 },
    { pattern: 5 }, { pattern: -1 },
    { add: 16 },
    { add: 11 },
    { borderColors: [1, 9, 2] },
    { inscription: 'a'.repeat(23) },
  ]) {
    assert.ok(change(d, invalid));
    assert.equal(encode(d), last);
  }
});

test('Tehran pickup window crosses midnight and year end, contact uses canonical local digits', () => {
  const before = dates(Date.parse('2026-12-31T20:29:59Z'));
  const after = dates(Date.parse('2026-12-31T20:30:00Z'));
  assert.equal(before[0], '2027-01-01');
  assert.equal(after[0], '2027-01-02');
  assert.equal(after.at(-1), '2027-01-15');
  assert.equal(new Set(after).size, 14);
  assert.match(slotText(after[0] + 'T15:00'), /۱۵:۰۰/);
  for (const raw of ['۰۹۱۲۳۴۵۶۷۸۹', '٠٩١٢٣٤٥٦٧٨٩', '09123456789']) {
    assert.equal(digits(raw), '09123456789');
    assert.ok(validContact('مشتری تست', digits(raw)));
  }
  for (const mobile of ['0912345678', '091234567890', '08123456789', '0912345678a', null])
    assert.equal(validContact('تست', mobile), false);
  for (const name of ['   ', 'ا', 'آ'.repeat(53), null])
    assert.equal(validContact(name, '09123456789'), false);
});

function fixture(t, capacity = 2) {
  const api = orders(':memory:', capacity);
  t.after(() => api.close());
  const d = initial();
  apply(d, { add: 0, weight: 2, recipe: 3 });
  const request = {
    name: 'مشتری تست',
    mobile: '09123456789',
    slot: api.slots()[1],
    design: encode(d),
    total: d.info.price,
    id: randomUUID(),
  };
  return { api, request };
}

test('invalid dates, contacts, design and price cannot reserve a slot', (t) => {
  const { api, request } = fixture(t, 1);
  const slots = api.slots();
  assert.deepEqual(
    slots,
    dates().flatMap((date) => times.map((time) => date + 'T' + time)),
  );
  for (const patch of [
    { name: ' ' },
    { mobile: 'not-a-phone' },
    { slot: '1987-02-15T11:00' },
    { slot: dates()[0] + 'T00:01' },
    { total: request.total - 1 },
    { total: String(request.total) },
    { design: 'v2.[]' },
    { design: encode(initial()) },
    { id: '' },
  ]) {
    assert.ok(api.submit({ ...request, ...patch }).error, JSON.stringify(patch));
    assert.equal(api.find(request.id), undefined);
    assert.deepEqual(api.slots(), slots);
  }
});

test('invalid 36-character identifiers cannot reserve capacity', (t) => {
  const { api, request } = fixture(t, 1);
  const id = '-'.repeat(36);
  assert.ok(api.submit({ ...request, id }).error);
  assert.equal(api.find(id), undefined);
  assert.ok(api.slots().includes(request.slot));
});

test('an idempotency key is bound to the entire submitted request', (t) => {
  const { api, request } = fixture(t);
  const first = api.submit(request);
  assert.equal(first.id, request.id);
  const mismatches = [
    { slot: api.slots()[2] },
    { name: 'فرد دیگر' },
    { mobile: '09999999999' },
    { total: 0 },
    { design: encode(initial()) },
  ];
  const accepted = mismatches.filter((patch) => !api.submit({ ...request, ...patch }).error);
  assert.deepEqual(accepted, []);
  assert.deepEqual(api.find(request.id), first);
});

test('idempotent submission, per-slot capacity and private tracking', (t) => {
  const { api, request } = fixture(t);
  const first = api.submit(request);
  assert.equal(first.id, request.id);
  assert.equal(first.design, request.design);
  assert.equal(first.total, request.total);
  assert.ok(Number.isFinite(Date.parse(first.created)));
  assert.deepEqual(api.submit(request), first);
  assert.deepEqual(api.find(request.id), first);
  assert.equal(api.find(randomUUID()), undefined);
  assert.ok(!JSON.stringify(first).includes(request.mobile));
  assert.ok(!JSON.stringify(first).includes(request.name));
  assert.ok(!('name' in first) && !('mobile' in first));
  assert.ok(api.slots().includes(request.slot));
  const second = api.submit({ ...request, id: randomUUID() });
  assert.equal(second.slot, request.slot);
  assert.ok(!api.slots().includes(request.slot));
  assert.deepEqual(api.submit(request), first, 'retry works even after the slot filled');
  assert.ok(api.submit({ ...request, id: randomUUID() }).error);
  const next = api.slots()[0];
  assert.equal(api.submit({ ...request, id: randomUUID(), slot: next }).slot, next);
});
