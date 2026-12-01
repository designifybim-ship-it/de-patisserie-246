// Shared helpers for De' Patisserie's order book API (private Vercel Blob storage)
import { put, get, list, del } from '@vercel/blob';
import crypto from 'node:crypto';

const SECRET = process.env.AUTH_SECRET || '';

export async function readJSON(pathname) {
  try {
    const r = await get(pathname, { access: 'private', useCache: false });
    if (!r || r.statusCode !== 200 || !r.stream) return null;
    return JSON.parse(await new Response(r.stream).text());
  } catch (e) {
    if (e && /not.?found/i.test(String(e.name) + String(e.message))) return null;
    throw e;
  }
}
export async function writeJSON(pathname, obj) {
  await put(pathname, JSON.stringify(obj), { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json' });
}
export async function remove(pathname) { try { await del(pathname); } catch (e) { /* already gone */ } }
export async function listPaths(prefix) {
  const out = []; let cursor;
  do { const r = await list({ prefix, cursor, limit: 1000 }); r.blobs.forEach(b => out.push(b.pathname)); cursor = r.hasMore ? r.cursor : undefined; } while (cursor);
  return out;
}

export function hmac(s) { return crypto.createHmac('sha256', SECRET).update(String(s)).digest('base64url'); }
export function makeToken(hours) { const p = Buffer.from(JSON.stringify({ exp: Date.now() + hours * 3600e3 })).toString('base64url'); return p + '.' + hmac(p); }
export function authed(req) {
  if (!SECRET) return false;
  const h = req.headers['authorization'] || ''; const t = h.replace(/^Bearer\s+/i, '');
  const [p, sig] = t.split('.'); if (!p || !sig) return false;
  const good = hmac(p); if (sig.length !== good.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return false;
  try { return JSON.parse(Buffer.from(p, 'base64url').toString()).exp > Date.now(); } catch (e) { return false; }
}
export function body(req) { if (req.body && typeof req.body === 'object') return req.body; try { return JSON.parse(req.body || '{}'); } catch (e) { return {}; } }
export function send(res, code, obj) { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(obj)); }
export const ID_RE = /^[a-z0-9]{6,24}$/;
export function str(v, max) { return String(v == null ? '' : v).slice(0, max); }
export function newId() { return Date.now().toString(36) + crypto.randomBytes(3).toString('hex'); }
