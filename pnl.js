import { optionPrice, greeks } from './bs.js';
import { Store, getDteFraction } from './store.js';

export function computeGrids() {
  const s = Store.getState();
  const spot = s.market.spot;
  const span = s.ui.chart.spanPct / 100;
  const minS = spot * (1 - span);
  const maxS = spot * (1 + span);
  const step = Math.max(1, Math.round((spot * 0.005) / 1) * 1);
  const gridS = [];
  for (let x = minS; x <= maxS + 1e-6; x += step) gridS.push(Math.round(x));

  const todayISO = new Date().toISOString().slice(0, 10);
  const Ttar = Math.max(0, s.ui.dteDays) / 365;
  const r = s.strategy.riskFreePct / 100;
  const q = s.strategy.dividendPct / 100;

  const pnlExpiry = new Array(gridS.length).fill(0);
  const pnlTarget = new Array(gridS.length).fill(0);
  const greeksNow = { delta: 0, gamma: 0, theta: 0, vega: 0, rho: 0 };

  // Precompute entry premiums per leg using each leg's expiry
  const entry = s.legs.map((leg) => {
    const iv = (leg.ivPct ?? s.strategy.globalIvPct) / 100;
    const Tleg = Math.max(1e-6, getDteFraction(leg.expiryISO || s.expiryISO, todayISO));
    const price = leg.priceOverride ?? optionPrice(leg.type, spot, leg.strike, r, q, iv, Tleg);
    return price;
  });

  const lot = s.strategy.lotSize; // single quantity control
  s.legs.forEach((leg, j) => {
    const signQty = (leg.side === 'B' ? 1 : -1) * leg.lots * lot;
    const iv = (leg.ivPct ?? s.strategy.globalIvPct) / 100;
    for (let i = 0; i < gridS.length; i++) {
      const S = gridS[i];
      const valE = leg.type === 'CE' ? Math.max(0, S - leg.strike) : Math.max(0, leg.strike - S);
      const valT = optionPrice(leg.type, S, leg.strike, r, q, iv, Math.max(1e-6, Ttar));
      pnlExpiry[i] += signQty * (valE - entry[j]);
      pnlTarget[i] += signQty * (valT - entry[j]);
    }
    const g = greeks(leg.type, spot, leg.strike, r, q, iv, Math.max(1e-6, Ttar));
    greeksNow.delta += signQty * g.delta;
    greeksNow.gamma += signQty * g.gamma;
    greeksNow.theta += signQty * g.theta;
    greeksNow.vega += signQty * g.vega;
    greeksNow.rho += signQty * g.rho;
  });

  // Breakevens on expiry curve
  const breakevens = [];
  for (let i = 1; i < gridS.length; i++) {
    const y1 = pnlExpiry[i - 1]; const y2 = pnlExpiry[i];
    if ((y1 <= 0 && y2 >= 0) || (y1 >= 0 && y2 <= 0)) {
      // linear interpolate
      const x1 = gridS[i - 1]; const x2 = gridS[i];
      const t = y2 === y1 ? 0 : (-y1) / (y2 - y1);
      breakevens.push(x1 + t * (x2 - x1));
    }
  }

  // Extrema
  let maxProfit = -Infinity, maxLoss = Infinity;
  for (let i = 0; i < gridS.length; i++) {
    maxProfit = Math.max(maxProfit, pnlExpiry[i], pnlTarget[i]);
    maxLoss = Math.min(maxLoss, pnlExpiry[i], pnlTarget[i]);
  }

  // POP approx using normal on log returns (risk-neutral)
  const mu = (r - q) * Ttar;
  const sigma = (s.strategy.globalIvPct / 100) * Math.sqrt(Ttar);
  let popCount = 0, total = 0;
  for (let i = 0; i < gridS.length; i++) {
    const lnS = Math.log(gridS[i] / spot);
    const z = (lnS - mu) / (sigma || 1e-9);
    const w = Math.exp(-0.5 * z * z);
    total += w;
    if (pnlTarget[i] >= 0) popCount += w;
  }
  const pop = total ? popCount / total : 0;

  // CSV
  const rows = ['Spot,PNL_Expiry,PNL_Target'];
  for (let i = 0; i < gridS.length; i++) rows.push(`${gridS[i]},${pnlExpiry[i]},${pnlTarget[i]}`);
  const csv = rows.join('\n');

  return { gridS, pnlExpiry, pnlTarget, breakevens, maxProfit, maxLoss, greeksNow, pop, csv };
}

export function summarizePnL() {}


