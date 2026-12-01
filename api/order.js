// Public: the website order form sends a copy of each order here.
import { writeJSON, body, send, str, newId } from './_lib.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
  const b = body(req);
  if (JSON.stringify(b).length > 20000) return send(res, 413, { error: 'Too large' });
  if (b.hp) return send(res, 200, { ok: true }); // honeypot: quietly ignore bots
  const items = Array.isArray(b.items) ? b.items.slice(0, 40).map(it => ({
    name: str(it.name, 80), menuId: str(it.menuId, 60), flavour: str(it.flavour, 40),
    qty: Math.max(1, Math.min(300, parseInt(it.qty, 10) || 1)), price: Math.max(0, Math.min(5000, parseFloat(it.price) || 0))
  })).filter(it => it.name) : [];
  if (!items.length || !str(b.name, 80).trim() || !str(b.phone, 30).trim()) return send(res, 400, { error: 'Missing order details' });
  const o = {
    id: newId(), no: 0, created: new Date().toISOString(), status: 'new', source: 'website',
    name: str(b.name, 80), phone: str(b.phone, 30), method: b.method === 'Delivery' ? 'Delivery' : 'Pickup',
    date: /^\d{4}-\d{2}-\d{2}$/.test(b.date) ? b.date : '', time: str(b.time, 20), parish: str(b.parish, 40), area: str(b.area, 120),
    items, colours: str(b.colours, 200), message: str(b.message, 120), notes: str(b.notes, 500),
    deliveryFee: b.deliveryFee ? Math.max(0, Math.min(100, parseFloat(b.deliveryFee) || 0)) : '', rushFee: '', discount: '', paid: '', internal: '',
    raw: str(b.raw, 6000)
  };
  try { await writeJSON('orders/' + o.id + '.json', o); } catch (e) { console.error('save failed', e); return send(res, 500, { error: 'Could not save' }); }
  return send(res, 200, { ok: true });
}
