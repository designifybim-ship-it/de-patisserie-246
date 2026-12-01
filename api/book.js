// Owner-only: load and save the order book.
import { readJSON, writeJSON, remove, listPaths, authed, body, send, hmac, ID_RE } from './_lib.js';

export default async function handler(req, res) {
  const type = (req.query && req.query.type) || '';
  if (type === 'health') { // lets us confirm storage works without exposing anything
    try { await writeJSON('health/ping.json', { t: Date.now() }); const r = await readJSON('health/ping.json'); return send(res, 200, { ok: !!(r && r.t) }); }
    catch (e) { return send(res, 500, { ok: false, error: String(e.message || e).slice(0, 200) }); }
  }
  if (!authed(req)) return send(res, 401, { error: 'login' });
  try {
    if (req.method === 'GET') {
      const paths = await listPaths('orders/');
      const orders = (await Promise.all(paths.map(p => readJSON(p)))).filter(Boolean);
      const data = (await readJSON('book/data.json')) || null;
      return send(res, 200, { orders, data });
    }
    const b = body(req);
    if (type === 'order' && req.method === 'PUT') {
      if (!b || !ID_RE.test(b.id || '')) return send(res, 400, { error: 'bad id' });
      if (JSON.stringify(b).length > 60000) return send(res, 413, { error: 'too large' });
      await writeJSON('orders/' + b.id + '.json', b); return send(res, 200, { ok: true });
    }
    if (type === 'order' && req.method === 'DELETE') {
      const id = String((req.query && req.query.id) || ''); if (!ID_RE.test(id)) return send(res, 400, { error: 'bad id' });
      await remove('orders/' + id + '.json'); return send(res, 200, { ok: true });
    }
    if (type === 'data' && req.method === 'PUT') {
      if (JSON.stringify(b).length > 400000) return send(res, 413, { error: 'too large' });
      await writeJSON('book/data.json', { ingredients: b.ingredients || [], recipes: b.recipes || {}, settings: b.settings || {}, seq: b.seq || 1, invSeq: b.invSeq || 0 });
      return send(res, 200, { ok: true });
    }
    if (type === 'pin' && req.method === 'POST') {
      if (!/^\d{6}$/.test(String(b.pin || ''))) return send(res, 400, { error: 'PIN must be 6 numbers' });
      const auth = (await readJSON('book/auth.json')) || {}; auth.pinHash = hmac('pin:' + b.pin); auth.fails = 0; auth.lockUntil = 0;
      await writeJSON('book/auth.json', auth); return send(res, 200, { ok: true });
    }
    return send(res, 404, { error: 'unknown' });
  } catch (e) { console.error(e); return send(res, 500, { error: 'server' }); }
}
