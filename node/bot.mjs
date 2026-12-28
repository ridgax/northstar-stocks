// Northstar Stocks — small long-only momentum bot for predicted-stocks-week-01.
//
// Only the 29–30 Dec NYSE sessions remain, and MPPM(gamma=10) punishes
// variance, so sizing is tiny: each run (every 6h via cron; orders outside
// market hours are simply refused) ranks a liquid large-cap basket by
// 5-day momentum from Yahoo hourly closes, holds the top names long at a
// fixed small slice of equity each, and trims names that fall out of the
// top set. No shorts, no leverage, no lottery tickets.
//
// Env: CT_API_KEY, RACE_COMMIT8. Optional: TARGET_FRAC (default 0.03),
// TOP_N (default 5). Every order is tagged mf1.<commit8>.<n>.

const API = (process.env.PREDICTED_API_URL || 'https://api.predicted.gg').replace(/\/+$/, '');
const KEY = process.env.CT_API_KEY?.trim();
const COMMIT8 = process.env.RACE_COMMIT8?.trim().toLowerCase();
if (!KEY) throw new Error('CT_API_KEY missing');
if (!/^[0-9a-f]{8}$/.test(COMMIT8 || '')) throw new Error('RACE_COMMIT8 must be 8 hex chars');

const TARGET_FRAC = Number(process.env.TARGET_FRAC || '0.03');
const TOP_N = Number(process.env.TOP_N || '5');
const BASKET = ['SPY', 'QQQ', 'AAPL', 'MSFT', 'NVDA', 'AMZN', 'GOOGL', 'META', 'AVGO', 'BRK-B'];
let seq = Math.floor(Date.now() / 1000);

async function api(path, init = {}) {
  // The venue API stalls intermittently; retry reads, never blind-retry orders.
  const attempts = init.method === 'POST' ? 1 : 4;
  let lastErr;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const res = await fetch(API + path, {
        ...init,
        signal: AbortSignal.timeout(45000),
        headers: { accept: 'application/json', 'content-type': 'application/json', authorization: `Bearer ${KEY}` },
      });
      const body = await res.text();
      if (!res.ok) throw new Error(`HTTP ${res.status} ${path}: ${body.slice(0, 300)}`);
      return JSON.parse(body);
    } catch (err) {
      lastErr = err;
      if (attempt + 1 < attempts) await new Promise((r) => setTimeout(r, 5000 * (attempt + 1)));
    }
  }
  throw lastErr;
}

// 5-day momentum and last price from Yahoo's public hourly chart.
async function momentum(symbol) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=5d&interval=1h`;
  const res = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { accept: 'application/json', 'user-agent': 'Mozilla/5.0' } });
  if (!res.ok) throw new Error(`yahoo HTTP ${res.status} ${symbol}`);
  const doc = await res.json();
  const closes = (doc.chart?.result?.[0]?.indicators?.quote?.[0]?.close ?? []).filter((c) => Number.isFinite(c) && c > 0);
  if (closes.length < 10) throw new Error(`not enough closes for ${symbol}`);
  const first = closes[0], last = closes[closes.length - 1];
  return { symbol, price: last, mom: last / first - 1 };
}

async function order(req) {
  seq += 1;
  const body = { client_order_id: `mf1.${COMMIT8}.${seq}`, asset_class: 'stock', type: 'market', time_in_force: 'day', ...req };
  try {
    const r = await api('/v1/orders', { method: 'POST', body: JSON.stringify(body) });
    console.log(`${body.side} ${body.symbol} ${body.notional ? '$' + body.notional : body.qty} status=${r.order?.status ?? 'accepted'} id=${body.client_order_id}`);
    return true;
  } catch (err) {
    console.error(`${body.side} ${body.symbol} refused: ${err.message}`);
    return false;
  }
}

async function main() {
  const account = await api('/v1/account');
  const equity = Number(account.equity);
  if (!(equity > 0)) throw new Error('equity unavailable');
  const posList = await api('/v1/positions');
  const held = new Map((posList.items ?? [])
    .filter((p) => Number(p.qty) > 0)
    .map((p) => [String(p.symbol), { qty: Number(p.qty), qtyText: String(p.qty), value: Number(p.market_value ?? 0) }]));

  const ranked = [];
  for (const symbol of BASKET) {
    try { ranked.push(await momentum(symbol)); }
    catch (err) { console.error(err.message); }
  }
  ranked.sort((a, b) => b.mom - a.mom);
  const top = ranked.slice(0, TOP_N).filter((r) => r.mom > 0);
  const topSet = new Set(top.map((r) => r.symbol));
  console.log('ranking:', ranked.map((r) => `${r.symbol} ${(r.mom * 100).toFixed(2)}%`).join(' '));

  // Trim names that dropped out of the top set.
  for (const [symbol, pos] of held) {
    if (!topSet.has(symbol)) await order({ symbol, side: 'sell', qty: pos.qtyText });
  }

  // Top up each winner to the target slice; skip dust adjustments.
  const target = equity * TARGET_FRAC;
  for (const { symbol, price } of top) {
    const pos = held.get(symbol);
    const current = pos ? (pos.value > 0 ? pos.value : pos.qty * price) : 0;
    const delta = target - current;
    if (delta > equity * 0.005) {
      await order({ symbol, side: 'buy', notional: delta.toFixed(2) });
    } else if (delta < -equity * 0.01 && pos) {
      const sellQty = Math.min(pos.qty, Math.abs(delta) / price);
      await order({ symbol, side: 'sell', qty: sellQty.toFixed(4) });
    }
  }
  console.log(`done equity=${equity.toFixed(2)} top=${[...topSet].join(',') || 'none (all momentum negative)'}`);
}

main().catch((err) => { console.error(err.message); process.exit(1); });
