// Steady Tide — spot-only trend bot for predicted-crypto-week-02.
// Design for MPPM(gamma=10): small steady exposure, no leverage, no perps,
// volatility-scaled position size, hard drawdown guard, few but enough fills.
// Prices: Kraken public OHLC (no key). Orders: predicted.gg paper API.
// Env: CT_API_KEY, RACE_COMMIT8 required; never commit keys.
const API = process.env.PREDICTED_API_URL || 'https://api.predicted.gg';
const KEY = process.env.CT_API_KEY;
const COMMIT8 = (process.env.RACE_COMMIT8 || '').toLowerCase();
if (!KEY || !/^[0-9a-f]{8}$/.test(COMMIT8)) { console.error('need CT_API_KEY and RACE_COMMIT8'); process.exit(1); }
// symbol -> max equity fraction when trend is up (total cap 0.28)
const BOOK = { 'BTC-USD': 0.18, 'ETH-USD': 0.10 };
const POLL_SEC = Math.max(60, Number(process.env.POLL_INTERVAL_SEC) || 300);
let seq = Math.floor(Date.now() / 1000);
let startEquity = null;

async function api(path, init = {}) {
  const r = await fetch(API + path, { ...init, signal: AbortSignal.timeout(30000),
    headers: { accept: 'application/json', 'content-type': 'application/json', authorization: `Bearer ${KEY}` } });
  const t = await r.text();
  if (!r.ok) throw new Error(`HTTP ${r.status} ${path}: ${t.slice(0, 300)}`);
  return JSON.parse(t);
}
async function krakenHourly(pair) {
  const r = await fetch(`https://api.kraken.com/0/public/OHLC?pair=${pair}&interval=60`,
    { signal: AbortSignal.timeout(15000), headers: { accept: 'application/json' } });
  const doc = await r.json();
  const rows = Object.values(doc.result || {}).find(Array.isArray);
  if (!rows?.length) throw new Error('no kraken data ' + pair);
  return rows.map((x) => Number(x[4])); // closes
}
const ema = (xs, n) => { const k = 2 / (n + 1); let e = xs[0]; for (const x of xs) e = x * k + e * (1 - k); return e; };
function targetFrac(closes, cap) {
  const fast = ema(closes.slice(-72), 12), slow = ema(closes.slice(-168), 48);
  const rets = closes.slice(-49).slice(1).map((c, i, a) => Math.log(c / closes[closes.length - 49 + i]));
  const sd = Math.sqrt(rets.reduce((s, x) => s + x * x, 0) / Math.max(1, rets.length)) || 0.01;
  const volScale = Math.min(1, 0.008 / sd); // shrink when hourly vol > 0.8%
  const trend = fast / slow - 1;
  if (trend > 0.004) return cap * volScale;
  if (trend > -0.004) return cap * 0.4 * volScale; // neutral: small carry position
  return 0; // downtrend: flat, protect MPPM
}
async function tick() {
  const [acct, pos] = await Promise.all([api('/v1/account'), api('/v1/positions')]);
  const equity = Number(acct.equity);
  if (!(equity > 0)) throw new Error('bad equity');
  startEquity ??= equity;
  const dd = equity / startEquity - 1;
  const held = new Map((pos.items || []).map((p) => [String(p.symbol), p]));
  for (const [symbol, cap] of Object.entries(BOOK)) {
    const closes = await krakenHourly(symbol.replace('-USD', '/USD'));
    const price = closes[closes.length - 1];
    let frac = dd < -0.03 ? 0 : targetFrac(closes, cap); // -3% guard: go flat
    const curQty = Number(held.get(symbol)?.qty || 0);
    const delta = equity * frac - curQty * price;
    if (Math.abs(delta) < equity * 0.005) continue; // 0.5% rebalance band
    seq += 1;
    const base = { client_order_id: `mf1.${COMMIT8}.${seq}`, symbol, asset_class: 'crypto',
      type: 'market', time_in_force: 'gtc' };
    const order = delta > 0
      ? { ...base, side: 'buy', notional: Math.min(delta, equity * 0.24).toFixed(2) }
      : { ...base, side: 'sell', qty: (frac === 0 ? String(held.get(symbol).qty)
          : (Math.abs(delta) / price).toFixed(6)) };
    const res = await api('/v1/orders', { method: 'POST', body: JSON.stringify(order) });
    console.log(new Date().toISOString(), order.side, symbol, 'frac', frac.toFixed(3),
      'dd', dd.toFixed(4), res.order?.status || 'accepted', order.client_order_id);
  }
}
while (true) {
  try { await tick(); } catch (e) { console.error(new Date().toISOString(), e.message); }
  if (process.env.ONCE === '1') break;
  await new Promise((r) => setTimeout(r, POLL_SEC * 1000));
}
