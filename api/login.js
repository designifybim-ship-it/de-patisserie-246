// Owner PIN login. 5 wrong tries locks it for 15 minutes.
import { readJSON, writeJSON, hmac, makeToken, body, send } from './_lib.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
  if (!process.env.AUTH_SECRET) return send(res, 500, { error: 'Not set up' });
  const pin = String(body(req).pin || '');
  const auth = (await readJSON('book/auth.json')) || {};
  const now = Date.now();
  if (auth.lockUntil && auth.lockUntil > now) return send(res, 429, { error: 'locked', minutes: Math.ceil((auth.lockUntil - now) / 60000) });
  const want = auth.pinHash || (process.env.OWNER_PIN ? hmac('pin:' + process.env.OWNER_PIN) : '');
  if (want && /^\d{4,8}$/.test(pin) && hmac('pin:' + pin) === want) {
    if (auth.fails || auth.lockUntil) { auth.fails = 0; auth.lockUntil = 0; await writeJSON('book/auth.json', auth); }
    return send(res, 200, { token: makeToken(12) });
  }
  auth.fails = (auth.fails || 0) + 1;
  if (auth.fails >= 5) { auth.fails = 0; auth.lockUntil = now + 15 * 60e3; }
  await writeJSON('book/auth.json', auth);
  await new Promise(r => setTimeout(r, 600));
  return send(res, 401, { error: 'wrong', left: auth.lockUntil > now ? 0 : 5 - auth.fails });
}
