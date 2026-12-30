import { DatabaseSync } from 'node:sqlite';

import { dates, times, validContact } from './pickup-times.js';
import { initial, encode } from './product.js';

// Local simulated orders only. No merchant credentials or bank information.
export function orders(filename = ':memory:', capacity = 4) {
  const db = new DatabaseSync(filename);
  db.exec(
    'CREATE TABLE IF NOT EXISTS demo(id TEXT PRIMARY KEY, slot TEXT, name TEXT, mobile TEXT, design TEXT, total INTEGER, created TEXT)',
  );
  const count = db.prepare('SELECT count(*) AS n FROM demo WHERE slot=?');
  const find = db.prepare('SELECT id,slot,design,total,created FROM demo WHERE id=?');
  function slots() {
    return dates()
      .flatMap((date) => times.map((time) => date + 'T' + time))
      .filter((slot) => count.get(slot).n < capacity);
  }
  function submit({ name, mobile, slot, design, total, id }) {
    if (
      !validContact(name, mobile) ||
      typeof design !== 'string' ||
      typeof id !== 'string' ||
      !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id)
    )
      return { error: 'اطلاعات تماس یا طرح معتبر نیست.' };
    const prev = find.get(id);
    if (prev)
      return prev.design === design &&
        prev.slot === slot &&
        prev.total === total &&
        db.prepare('SELECT 1 FROM demo WHERE id=? AND name=? AND mobile=?').get(id, name, mobile)
        ? prev
        : { error: 'شناسه تکراری است.' };
    const cake = initial(new URLSearchParams({ design }));
    if (encode(cake) !== design || cake.info.price !== total)
      return { error: 'قیمت یا طرح تغییر کرده است. دوباره مرور کنید.' };
    db.exec('BEGIN IMMEDIATE');
    try {
      if (!slots().includes(slot)) return { error: 'این زمان دیگر آزاد نیست. زمان دیگری انتخاب کنید.' };
      db.prepare('INSERT INTO demo VALUES (?,?,?,?,?,?,?)').run(
        id,
        slot,
        name,
        mobile,
        design,
        total,
        new Date().toISOString(),
      );
      return find.get(id);
    } finally {
      db.exec('COMMIT');
    }
  }
  return { slots, submit, find: (id) => find.get(id), close: () => db.close() };
}
export function install(server) {
  const api = orders('.nuve-demo.sqlite');
  server.httpServer?.once('close', api.close);
  server.middlewares.use('/api/nuve', async (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    const send = (body, status = 200) => {
      res.statusCode = status;
      res.end(JSON.stringify(body));
    };
    try {
      if (req.method === 'GET' && req.url === '/slots') return send(api.slots());
      if (
        req.method !== 'POST' ||
        !req.headers['content-type']?.startsWith('application/json') ||
        req.headers['sec-fetch-site'] === 'cross-site'
      )
        return send({ error: 'درخواست نامعتبر است.' }, 400);
      let body = '';
      req.setEncoding('utf8');
      for await (const part of req) {
        body += part;
        if (body.length > 32000) return send({}, 413);
      }
      const input = JSON.parse(body);
      const result =
        req.url === '/orders' ? api.submit(input) : req.url === '/track' ? api.find(input.id) : null;
      if (!result) return send({ error: 'سفارش آزمایشی پیدا نشد.' }, 404);
      send(result, result.error ? 409 : 200);
    } catch {
      send({ error: 'درخواست قابل ثبت نیست.' }, 400);
    }
  });
}
