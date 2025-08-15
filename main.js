import { Store, nextThursdayISO, getDteFraction } from './store.js';
import { optionPrice, greeks } from './bs.js';
import { buildPresets, applyPreset } from './presets.js';
import { computeGrids, summarizePnL } from './pnl.js';
import { renderPayoffChart, renderOIChart } from './chart.js';
import { renderPnLTable, renderGreeksTable, downloadCSV } from './table.js';
import { computeMaxPain, computePCR } from './maxpain.js';

const qs = (s) => document.querySelector(s);
const qsa = (s) => Array.from(document.querySelectorAll(s));

function initDefaults() {
  const s = Store.getState();
  // Defaults
  if (!s.expiryISO) Store.update('expiryISO', nextThursdayISO());

  // Apply stored theme
  if (s.ui?.theme === 'light') {
    document.documentElement.setAttribute('data-theme', 'light');
  } else {
    document.documentElement.removeAttribute('data-theme');
  }

  qs('#inp-symbol').value = s.market.symbol;
  qs('#inp-spot').value = String(s.market.spot);
  qs('#inp-dte').value = String(s.ui.dteDays);
  qs('#lbl-dte').textContent = `${s.ui.dteDays}d`;
  qs('#inp-global-iv').value = String(s.strategy.globalIvPct);
  qs('#inp-r').value = String(s.strategy.riskFreePct);
  qs('#inp-q').value = String(s.strategy.dividendPct);
  qs('#inp-lot').value = String(s.strategy.lotSize);
  if (s.market.strike) qs('#inp-strike').value = String(s.market.strike);
  // Ensure only lot size OR multiplier is in use (we keep only lot size for simplicity)

  buildPresets(qs('#preset-grid'));
  renderLegs();
  renderOI();
}

function renderLegs() {
  const s = Store.getState();
  const tbody = qs('#legs-tbody');
  tbody.innerHTML = '';
  s.legs.forEach((leg, idx) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>
        <select data-k="side">
          <option value="B" ${leg.side === 'B' ? 'selected' : ''}>Buy</option>
          <option value="S" ${leg.side === 'S' ? 'selected' : ''}>Sell</option>
        </select>
      </td>
      <td>
        <select data-k="type">
          <option value="CE" ${leg.type === 'CE' ? 'selected' : ''}>CE</option>
          <option value="PE" ${leg.type === 'PE' ? 'selected' : ''}>PE</option>
        </select>
      </td>
      <td><input data-k="expiryISO" type="date" value="${leg.expiryISO}" /></td>
      <td><input data-k="strike" type="number" step="1" value="${leg.strike}" /></td>
      <td><input data-k="lots" type="number" step="1" value="${leg.lots}" /></td>
      <td><input data-k="ivPct" type="number" step="0.1" value="${leg.ivPct ?? ''}" placeholder="auto" /></td>
      <td><input data-k="priceOverride" type="number" step="0.05" value="${leg.priceOverride ?? ''}" placeholder="auto" /></td>
      <td>
        <button data-act="dup" class="btn btn-sm" title="Duplicate">Copy</button>
        <button data-act="del" class="btn btn-sm btn-danger" title="Delete">Delete</button>
      </td>
    `;
    tr.querySelectorAll('select, input').forEach((el) => {
      el.addEventListener('change', (e) => onLegEdit(idx, e));
    });
    tr.querySelector('[data-act="dup"]').addEventListener('click', () => dupLeg(idx));
    tr.querySelector('[data-act="del"]').addEventListener('click', () => delLeg(idx));
    tbody.appendChild(tr);
  });
  updateNetPremiumLabel();
}

function onLegEdit(idx, e) {
  const key = e.target.getAttribute('data-k');
  const value = e.target.type === 'number' ? (e.target.value === '' ? undefined : Number(e.target.value)) : e.target.value;
  const s = Store.getState();
  const legs = s.legs.slice();
  legs[idx] = { ...legs[idx], [key]: value };
  Store.update('legs', legs);
  scheduleRecompute();
}

function dupLeg(idx) {
  const s = Store.getState();
  const legs = s.legs.slice();
  legs.splice(idx + 1, 0, { ...legs[idx] });
  Store.update('legs', legs.slice(0, 10));
  renderLegs();
  scheduleRecompute();
}

function delLeg(idx) {
  const s = Store.getState();
  const legs = s.legs.slice();
  legs.splice(idx, 1);
  Store.update('legs', legs);
  renderLegs();
  scheduleRecompute();
}

function renderOI() {
  const s = Store.getState();
  const tbody = qs('#oi-tbody');
  tbody.innerHTML = '';
  s.oi.forEach((row, idx) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><input data-k="strike" type="number" step="1" value="${row.strike}" /></td>
      <td><input data-k="callOI" type="number" step="1" value="${row.callOI}" /></td>
      <td><input data-k="putOI" type="number" step="1" value="${row.putOI}" /></td>
      <td><button data-act="del" class="btn">✕</button></td>
    `;
    tr.querySelectorAll('input').forEach((el) => el.addEventListener('change', (e) => onOIEdit(idx, e)));
    tr.querySelector('[data-act="del"]').addEventListener('click', () => delOI(idx));
    tbody.appendChild(tr);
  });
}

function seedOIIfEmpty() {
  const s = Store.getState();
  if (s.oi && s.oi.length > 0) return;
  const mid = Math.round(s.market.spot / 50) * 50;
  const rows = [];
  for (let d = -200; d <= 200; d += 50) {
    rows.push({ strike: mid + d, callOI: 0, putOI: 0 });
  }
  Store.update('oi', rows);
  renderOI();
}

function onOIEdit(idx, e) {
  const key = e.target.getAttribute('data-k');
  const value = Number(e.target.value);
  const s = Store.getState();
  const arr = s.oi.slice();
  arr[idx] = { ...arr[idx], [key]: value };
  Store.update('oi', arr);
  scheduleRecompute();
}

function delOI(idx) {
  const s = Store.getState();
  const arr = s.oi.slice();
  arr.splice(idx, 1);
  Store.update('oi', arr);
  renderOI();
  scheduleRecompute();
}

function addOIRow() {
  const s = Store.getState();
  const mid = Math.round(s.market.spot / 50) * 50;
  const arr = s.oi.slice();
  arr.push({ strike: mid, callOI: 0, putOI: 0 });
  Store.update('oi', arr);
  renderOI();
}

// Debounced recompute
let recomputeTimer = null;
function scheduleRecompute() {
  if (recomputeTimer) clearTimeout(recomputeTimer);
  recomputeTimer = setTimeout(recomputeAll, 50);
}

function updateNetPremiumLabel() {
  const s = Store.getState();
  const T0 = Math.max(1e-6, getDteFraction(s.expiryISO, new Date().toISOString().slice(0, 10)));
  let net = 0;
  for (const leg of s.legs) {
    const qty = (leg.side === 'B' ? 1 : -1) * leg.lots * s.strategy.lotSize;
    const iv = (leg.ivPct ?? s.strategy.globalIvPct) / 100;
    const pr = leg.priceOverride ?? optionPrice(leg.type, s.market.spot, leg.strike, s.strategy.riskFreePct / 100, s.strategy.dividendPct / 100, iv, T0);
    net += qty * pr;
  }
  qs('#lbl-net-premium').textContent = `Net Premium: ${net.toFixed(2)}`;
  qs('#chip-net').textContent = net >= 0 ? `Net Credit: ${net.toFixed(2)}` : `Net Debit: ${(-net).toFixed(2)}`;
}

function wireHeader() {
  qs('#inp-symbol').addEventListener('change', (e) => Store.update('market.symbol', e.target.value));
  qs('#inp-spot').addEventListener('change', (e) => {
    const v = Number(e.target.value);
    if (!Number.isFinite(v) || v <= 0) return; // ignore invalid
    Store.update('market.spot', v); scheduleRecompute();
  });
  qs('#inp-strike').addEventListener('change', (e) => { const v = Number(e.target.value); if (!Number.isFinite(v) || v <= 0) return; Store.update('market.strike', v); scheduleRecompute(); });
  qs('#inp-dte').addEventListener('input', (e) => { const v = Number(e.target.value); if (!Number.isFinite(v)) return; Store.update('ui.dteDays', v); qs('#lbl-dte').textContent = `${v}d`; scheduleRecompute(); });
  qs('#inp-global-iv').addEventListener('change', (e) => { const v = Number(e.target.value); if (!Number.isFinite(v) || v <= 0) return; Store.update('strategy.globalIvPct', v); scheduleRecompute(); });
  qs('#inp-r').addEventListener('change', (e) => { const v = Number(e.target.value); if (!Number.isFinite(v)) return; Store.update('strategy.riskFreePct', v); scheduleRecompute(); });
  qs('#inp-q').addEventListener('change', (e) => { const v = Number(e.target.value); if (!Number.isFinite(v)) return; Store.update('strategy.dividendPct', v); scheduleRecompute(); });
  qs('#inp-lot').addEventListener('change', (e) => { const v = Number(e.target.value); if (!Number.isFinite(v) || v <= 0) return; Store.update('strategy.lotSize', v); scheduleRecompute(); });

  qs('#btn-reset-prices').addEventListener('click', resetPrices);
  qs('#btn-export').addEventListener('click', () => download(JSON.stringify(Store.getState(), null, 2), 'strategy.json', 'application/json'));
  qs('#btn-import').addEventListener('click', () => qs('#file-import').click());
  qs('#file-import').addEventListener('change', importJSON);
  qs('#btn-theme').addEventListener('click', toggleTheme);
}

function toggleTheme() {
  const s = Store.getState();
  const next = s.ui.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next === 'light' ? 'light' : '');
  Store.update('ui.theme', next);
  // re-render chart for theme colors
  scheduleRecompute();
  // Rebuild preset thumbnails to match theme
  const activeTabBtn = document.querySelector('#preset-tabs button.active');
  const cat = activeTabBtn ? activeTabBtn.dataset.tab : 'bullish';
  buildPresets(qs('#preset-grid'), cat);
}

function resetPrices() {
  const s = Store.getState();
  const todayISO = new Date().toISOString().slice(0, 10);
  const legs = s.legs.map((leg) => {
    const iv = (leg.ivPct ?? s.strategy.globalIvPct) / 100;
    let Tleg = getDteFraction(leg.expiryISO || s.expiryISO, todayISO);
    if (!Number.isFinite(Tleg) || Tleg <= 0) Tleg = 1 / 365; // fallback 1 day if invalid/expired
    const pr = optionPrice(leg.type, s.market.spot, leg.strike, s.strategy.riskFreePct / 100, s.strategy.dividendPct / 100, iv, Tleg);
    return { ...leg, priceOverride: pr };
  });
  Store.update('legs', legs);
  renderLegs();
  scheduleRecompute();
}

function addDraft() {
  const s = Store.getState();
  const drafts = s.drafts.slice();
  drafts.push({ name: s.strategy.name || 'Draft', legs: s.legs, lotSize: s.strategy.lotSize, riskFreePct: s.strategy.riskFreePct, dividendPct: s.strategy.dividendPct });
  Store.update('drafts', drafts);
}

function download(content, filename, mime) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type: mime }));
  a.download = filename;
  a.click();
}

async function importJSON(e) {
  const file = e.target.files[0];
  if (!file) return;
  const txt = await file.text();
  try {
    const obj = JSON.parse(txt);
    Store.replace({ ...obj });
    // apply theme from imported state
    if (obj?.ui?.theme === 'light') {
      document.documentElement.setAttribute('data-theme', 'light');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    initDefaults();
    scheduleRecompute();
  } catch {}
}

function wireLeft() {
  qs('#btn-add-leg').addEventListener('click', () => {
    const s = Store.getState();
    const mid = Math.round(s.market.spot / 50) * 50;
    const legs = s.legs.slice();
    legs.push({ side: 'B', type: 'CE', strike: mid, lots: 1, expiryISO: s.expiryISO });
    Store.update('legs', legs.slice(0, 10));
    renderLegs();
    scheduleRecompute();
  });
  qs('#preset-tabs').addEventListener('click', (e) => {
    if (e.target.tagName !== 'BUTTON') return;
    qsa('#preset-tabs button').forEach((b) => b.classList.remove('active'));
    e.target.classList.add('active');
    buildPresets(qs('#preset-grid'), e.target.dataset.tab);
  });
  qs('#preset-grid').addEventListener('click', (e) => {
    const card = e.target.closest('.preset-card');
    if (!card) return;
    applyPreset(card.dataset.key);
    renderLegs();
    scheduleRecompute();
  });
  qs('#btn-oi-add').addEventListener('click', () => addOIRow());
  const seed = document.getElementById('btn-oi-seed');
  if (seed) seed.addEventListener('click', seedOIIfEmpty);
  const clr = document.getElementById('btn-oi-clear');
  if (clr) clr.addEventListener('click', () => { Store.update('oi', []); renderOI(); scheduleRecompute(); });
}

function wireTabs() {
  qs('#main-tabs').addEventListener('click', (e) => {
    if (e.target.tagName !== 'BUTTON') return;
    qsa('#main-tabs button').forEach((b) => b.classList.remove('active'));
    e.target.classList.add('active');
    const tab = e.target.dataset.tab;
    qsa('.tab-body').forEach((el) => {
      el.classList.toggle('hidden', el.getAttribute('data-tab') !== tab);
    });
    if (tab === 'oi') seedOIIfEmpty();
    scheduleRecompute();
  });
  qs('#btn-export-csv').addEventListener('click', () => {
    const s = Store.getState();
    const res = computeGrids();
    const csv = res.csv;
    downloadCSV(csv, 'pnl.csv');
  });
  qs('#toggle-expiry').addEventListener('change', () => scheduleRecompute());
  qs('#toggle-target').addEventListener('change', () => scheduleRecompute());
}

function recomputeAll() {
  const s = Store.getState();
  updateNetPremiumLabel();

  const res = computeGrids();
  const { gridS, pnlExpiry, pnlTarget, breakevens, maxProfit, maxLoss, csv, greeksNow } = res;

  // Summary chips
  qs('#chip-maxp').textContent = `Max Profit: ${maxProfit.toFixed(2)}`;
  qs('#chip-maxl').textContent = `Max Loss: ${maxLoss.toFixed(2)}`;
  qs('#chip-bes').textContent = `BE: ${breakevens.map((x) => x.toFixed(2)).join(', ') || '-'}`;
  qs('#chip-pop').textContent = `POP: ${(res.pop * 100).toFixed(1)}%`;

  // OI analytics
  if (s.oi.length > 0) {
    const mp = computeMaxPain(s.oi);
    const pcr = computePCR(s.oi);
    qs('#chip-maxpain').textContent = `Max Pain: ${mp.maxPainStrike ?? '-'}`;
    qs('#chip-pcr').textContent = `PCR: ${pcr.toFixed(2)}`;
  } else {
    qs('#chip-maxpain').textContent = 'Max Pain: -';
    qs('#chip-pcr').textContent = 'PCR: -';
  }

  // Render chart/tab content
  const activeTab = qs('#main-tabs button.active').dataset.tab;
  if (activeTab === 'payoff') {
    const showExpiry = qs('#toggle-expiry').checked;
    const showTarget = qs('#toggle-target').checked;
    renderPayoffChart({ gridS, pnlExpiry, pnlTarget, breakevens, showExpiry, showTarget, spot: s.market.spot, oiBars: s.oi, strikePrice: s.market.strike });
  } else if (activeTab === 'pnl') {
    renderPnLTable(res);
  } else if (activeTab === 'greeks') {
    renderGreeksTable(res);
  } else if (activeTab === 'oi') {
    const mp = s.oi.length ? computeMaxPain(s.oi) : { maxPainStrike: null };
    const pcr = s.oi.length ? computePCR(s.oi) : null;
    renderOIChart(s.oi, mp.maxPainStrike, pcr);
  }
}

// Init
initDefaults();
wireHeader();
wireLeft();
wireTabs();
scheduleRecompute();


