import { Store, nextThursdayISO } from './store.js';
import { optionPrice } from './bs.js';

const Presets = [
  { key: 'buy-call', name: 'Buy Call', cat: 'bullish', note: 'ATM', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [{ side: 'B', type: 'CE', strike: atm, lots: 1, expiryISO: s.expiryISO }];
  } },
  { key: 'sell-put', name: 'Sell Put', cat: 'bullish', note: 'ATM', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [{ side: 'S', type: 'PE', strike: atm, lots: 1, expiryISO: s.expiryISO }];
  } },
  { key: 'covered-call', name: 'Covered Call', cat: 'bullish', note: '≈ Short Put @ ATM', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    // Covered Call payoff equals Short Put at same strike
    return [{ side: 'S', type: 'PE', strike: atm, lots: 1, expiryISO: s.expiryISO }];
  } },
  { key: 'protective-put', name: 'Protective Put', cat: 'bullish', note: '≈ Long Call @ ATM', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    // Protective Put payoff equals Long Call at same strike
    return [{ side: 'B', type: 'CE', strike: atm, lots: 1, expiryISO: s.expiryISO }];
  } },
  { key: 'buy-put', name: 'Buy Put', cat: 'bearish', note: 'ATM', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [{ side: 'B', type: 'PE', strike: atm, lots: 1, expiryISO: s.expiryISO }];
  } },
  { key: 'bull-call', name: 'Bull Call Spread', cat: 'bullish', note: 'Buy ATM, Sell +100', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [
      { side: 'B', type: 'CE', strike: atm, lots: 1, expiryISO: s.expiryISO },
      { side: 'S', type: 'CE', strike: atm + 100, lots: 1, expiryISO: s.expiryISO },
    ];
  } },
  { key: 'bull-put', name: 'Bull Put Spread', cat: 'bullish', note: 'Sell ATM, Buy -100', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [
      { side: 'S', type: 'PE', strike: atm, lots: 1, expiryISO: s.expiryISO },
      { side: 'B', type: 'PE', strike: atm - 100, lots: 1, expiryISO: s.expiryISO },
    ];
  } },
  { key: 'call-ratio-back', name: 'Call Ratio Back Spread', cat: 'bullish', note: 'Sell 1 ATM, Buy 2 +100', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [
      { side: 'S', type: 'CE', strike: atm, lots: 1, expiryISO: s.expiryISO },
      { side: 'B', type: 'CE', strike: atm + 100, lots: 2, expiryISO: s.expiryISO },
    ];
  } },
  { key: 'call-ratio', name: 'Call Ratio Spread', cat: 'others', note: 'Buy 1 ATM, Sell 2 +100', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [
      { side: 'B', type: 'CE', strike: atm, lots: 1, expiryISO: s.expiryISO },
      { side: 'S', type: 'CE', strike: atm + 100, lots: 2, expiryISO: s.expiryISO },
    ];
  } },
  { key: 'put-ratio', name: 'Put Ratio Spread', cat: 'others', note: 'Buy 1 ATM, Sell 2 -100', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [
      { side: 'B', type: 'PE', strike: atm, lots: 1, expiryISO: s.expiryISO },
      { side: 'S', type: 'PE', strike: atm - 100, lots: 2, expiryISO: s.expiryISO },
    ];
  } },
  { key: 'strip', name: 'Strip', cat: 'others', note: '1 Call + 2 Puts (ATM)', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [
      { side: 'B', type: 'CE', strike: atm, lots: 1, expiryISO: s.expiryISO },
      { side: 'B', type: 'PE', strike: atm, lots: 2, expiryISO: s.expiryISO },
    ];
  } },
  { key: 'strap', name: 'Strap', cat: 'others', note: '2 Calls + 1 Put (ATM)', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [
      { side: 'B', type: 'CE', strike: atm, lots: 2, expiryISO: s.expiryISO },
      { side: 'B', type: 'PE', strike: atm, lots: 1, expiryISO: s.expiryISO },
    ];
  } },
  { key: 'bear-call-credit', name: 'Bear Call Credit', cat: 'bearish', note: 'ATM/+100', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [
      { side: 'S', type: 'CE', strike: atm, lots: 1, expiryISO: s.expiryISO },
      { side: 'B', type: 'CE', strike: atm + 100, lots: 1, expiryISO: s.expiryISO },
    ];
  } },
  { key: 'sell-call', name: 'Sell Call', cat: 'bearish', note: 'ATM', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [{ side: 'S', type: 'CE', strike: atm, lots: 1, expiryISO: s.expiryISO }];
  } },
  { key: 'bear-call-spread', name: 'Bear Call Spread', cat: 'bearish', note: 'Sell ATM, Buy +100', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [
      { side: 'S', type: 'CE', strike: atm, lots: 1, expiryISO: s.expiryISO },
      { side: 'B', type: 'CE', strike: atm + 100, lots: 1, expiryISO: s.expiryISO },
    ];
  } },
  { key: 'bear-put-spread', name: 'Bear Put Spread', cat: 'bearish', note: 'Buy ATM, Sell -100', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [
      { side: 'B', type: 'PE', strike: atm, lots: 1, expiryISO: s.expiryISO },
      { side: 'S', type: 'PE', strike: atm - 100, lots: 1, expiryISO: s.expiryISO },
    ];
  } },
  { key: 'put-ratio-back', name: 'Put Ratio Back Spread', cat: 'bearish', note: 'Sell 1 ATM, Buy 2 -100', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [
      { side: 'S', type: 'PE', strike: atm, lots: 1, expiryISO: s.expiryISO },
      { side: 'B', type: 'PE', strike: atm - 100, lots: 2, expiryISO: s.expiryISO },
    ];
  } },
  { key: 'calendar-put-bear', name: 'Long Calendar (Puts)', cat: 'bearish', note: 'ATM; next/next+1wk', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    const near = s.expiryISO;
    const far = nextThursdayISO(new Date(new Date(near).getTime() + 7 * 24 * 3600 * 1000));
    return [
      { side: 'S', type: 'PE', strike: atm, lots: 1, expiryISO: near },
      { side: 'B', type: 'PE', strike: atm, lots: 1, expiryISO: far },
    ];
  } },
  { key: 'bear-condor', name: 'Bear Condor', cat: 'bearish', note: 'Skewed Iron Condor', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [
      // Call credit spread closer to spot
      { side: 'S', type: 'CE', strike: atm + 50, lots: 1, expiryISO: s.expiryISO },
      { side: 'B', type: 'CE', strike: atm + 150, lots: 1, expiryISO: s.expiryISO },
      // Put debit spread farther OTM
      { side: 'B', type: 'PE', strike: atm - 150, lots: 1, expiryISO: s.expiryISO },
      { side: 'S', type: 'PE', strike: atm - 250, lots: 1, expiryISO: s.expiryISO },
    ];
  } },
  { key: 'bear-butterfly', name: 'Bear Put Butterfly', cat: 'bearish', note: 'L @ATM, -2 @-100, U @-200', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [
      { side: 'B', type: 'PE', strike: atm, lots: 1, expiryISO: s.expiryISO },
      { side: 'S', type: 'PE', strike: atm - 100, lots: 2, expiryISO: s.expiryISO },
      { side: 'B', type: 'PE', strike: atm - 200, lots: 1, expiryISO: s.expiryISO },
    ];
  } },
  { key: 'risk-reversal-bear', name: 'Risk Reversal (Bearish)', cat: 'bearish', note: 'Long Put -100, Short Call +100', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [
      { side: 'B', type: 'PE', strike: atm - 100, lots: 1, expiryISO: s.expiryISO },
      { side: 'S', type: 'CE', strike: atm + 100, lots: 1, expiryISO: s.expiryISO },
    ];
  } },
  { key: 'sell-future', name: 'Sell Future (Synthetic)', cat: 'bearish', note: 'Sell Call ATM + Buy Put ATM', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [
      { side: 'S', type: 'CE', strike: atm, lots: 1, expiryISO: s.expiryISO },
      { side: 'B', type: 'PE', strike: atm, lots: 1, expiryISO: s.expiryISO },
    ];
  } },
  { key: 'synthetic-future-short', name: 'Short Synthetic Future', cat: 'bearish', note: 'Sell Call + Buy Put @ ATM', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [
      { side: 'S', type: 'CE', strike: atm, lots: 1, expiryISO: s.expiryISO },
      { side: 'B', type: 'PE', strike: atm, lots: 1, expiryISO: s.expiryISO },
    ];
  } },
  { key: 'long-straddle', name: 'Long Straddle', cat: 'neutral', note: 'ATM±0', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [
      { side: 'B', type: 'CE', strike: atm, lots: 1, expiryISO: s.expiryISO },
      { side: 'B', type: 'PE', strike: atm, lots: 1, expiryISO: s.expiryISO },
    ];
  } },
  { key: 'short-straddle', name: 'Short Straddle', cat: 'neutral', note: 'ATM±0', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [
      { side: 'S', type: 'CE', strike: atm, lots: 1, expiryISO: s.expiryISO },
      { side: 'S', type: 'PE', strike: atm, lots: 1, expiryISO: s.expiryISO },
    ];
  } },
  { key: 'long-strangle', name: 'Long Strangle', cat: 'neutral', note: '±100', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [
      { side: 'B', type: 'CE', strike: atm + 100, lots: 1, expiryISO: s.expiryISO },
      { side: 'B', type: 'PE', strike: atm - 100, lots: 1, expiryISO: s.expiryISO },
    ];
  } },
  { key: 'long-iron-condor', name: 'Long Iron Condor', cat: 'neutral', note: 'Buy wings, Sell inner', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [
      { side: 'B', type: 'CE', strike: atm + 200, lots: 1, expiryISO: s.expiryISO },
      { side: 'S', type: 'CE', strike: atm + 100, lots: 1, expiryISO: s.expiryISO },
      { side: 'S', type: 'PE', strike: atm - 100, lots: 1, expiryISO: s.expiryISO },
      { side: 'B', type: 'PE', strike: atm - 200, lots: 1, expiryISO: s.expiryISO },
    ];
  } },
  { key: 'short-strangle', name: 'Short Strangle', cat: 'neutral', note: '±100', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [
      { side: 'S', type: 'CE', strike: atm + 100, lots: 1, expiryISO: s.expiryISO },
      { side: 'S', type: 'PE', strike: atm - 100, lots: 1, expiryISO: s.expiryISO },
    ];
  } },
  { key: 'iron-condor', name: 'Iron Condor', cat: 'neutral', note: '±100/±200', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [
      { side: 'S', type: 'CE', strike: atm + 100, lots: 1, expiryISO: s.expiryISO },
      { side: 'B', type: 'CE', strike: atm + 200, lots: 1, expiryISO: s.expiryISO },
      { side: 'S', type: 'PE', strike: atm - 100, lots: 1, expiryISO: s.expiryISO },
      { side: 'B', type: 'PE', strike: atm - 200, lots: 1, expiryISO: s.expiryISO },
    ];
  } },
  { key: 'short-iron-condor', name: 'Short Iron Condor', cat: 'neutral', note: '±100/±200', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [
      { side: 'S', type: 'CE', strike: atm + 100, lots: 1, expiryISO: s.expiryISO },
      { side: 'B', type: 'CE', strike: atm + 200, lots: 1, expiryISO: s.expiryISO },
      { side: 'S', type: 'PE', strike: atm - 100, lots: 1, expiryISO: s.expiryISO },
      { side: 'B', type: 'PE', strike: atm - 200, lots: 1, expiryISO: s.expiryISO },
    ];
  } },
  { key: 'batman', name: 'Batman', cat: 'neutral', note: 'Double long butterflies', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [
      // Call butterfly around +150
      { side: 'B', type: 'CE', strike: atm + 100, lots: 1, expiryISO: s.expiryISO },
      { side: 'S', type: 'CE', strike: atm + 150, lots: 2, expiryISO: s.expiryISO },
      { side: 'B', type: 'CE', strike: atm + 200, lots: 1, expiryISO: s.expiryISO },
      // Put butterfly around -150
      { side: 'B', type: 'PE', strike: atm - 100, lots: 1, expiryISO: s.expiryISO },
      { side: 'S', type: 'PE', strike: atm - 150, lots: 2, expiryISO: s.expiryISO },
      { side: 'B', type: 'PE', strike: atm - 200, lots: 1, expiryISO: s.expiryISO },
    ];
  } },
  { key: 'double-plateau', name: 'Double Plateau', cat: 'neutral', note: 'Two short condors', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [
      // Inner condor ±100/±200
      { side: 'S', type: 'CE', strike: atm + 100, lots: 1, expiryISO: s.expiryISO },
      { side: 'B', type: 'CE', strike: atm + 200, lots: 1, expiryISO: s.expiryISO },
      { side: 'S', type: 'PE', strike: atm - 100, lots: 1, expiryISO: s.expiryISO },
      { side: 'B', type: 'PE', strike: atm - 200, lots: 1, expiryISO: s.expiryISO },
      // Outer condor ±150/±300 (smaller size for plateau shape)
      { side: 'S', type: 'CE', strike: atm + 150, lots: 1, expiryISO: s.expiryISO },
      { side: 'B', type: 'CE', strike: atm + 300, lots: 1, expiryISO: s.expiryISO },
      { side: 'S', type: 'PE', strike: atm - 150, lots: 1, expiryISO: s.expiryISO },
      { side: 'B', type: 'PE', strike: atm - 300, lots: 1, expiryISO: s.expiryISO },
    ];
  } },
  { key: 'jade-lizard', name: 'Jade Lizard', cat: 'neutral', note: 'Short Put + Short Call Spread', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [
      { side: 'S', type: 'PE', strike: atm - 100, lots: 1, expiryISO: s.expiryISO },
      { side: 'S', type: 'CE', strike: atm + 100, lots: 1, expiryISO: s.expiryISO },
      { side: 'B', type: 'CE', strike: atm + 200, lots: 1, expiryISO: s.expiryISO },
    ];
  } },
  { key: 'reverse-jade-lizard', name: 'Reverse Jade Lizard', cat: 'neutral', note: 'Short Call + Long Put Spread', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [
      // Short call
      { side: 'S', type: 'CE', strike: atm + 100, lots: 1, expiryISO: s.expiryISO },
      // Long put debit spread (bearish): Buy higher strike put, Sell lower strike put
      { side: 'B', type: 'PE', strike: atm - 100, lots: 1, expiryISO: s.expiryISO },
      { side: 'S', type: 'PE', strike: atm - 200, lots: 1, expiryISO: s.expiryISO },
    ];
  } },
  { key: 'bull-condor', name: 'Bull Condor', cat: 'bullish', note: 'Skewed Iron Condor', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [
      // Put credit spread closer to spot
      { side: 'S', type: 'PE', strike: atm - 50, lots: 1, expiryISO: s.expiryISO },
      { side: 'B', type: 'PE', strike: atm - 150, lots: 1, expiryISO: s.expiryISO },
      // Call debit spread farther OTM
      { side: 'B', type: 'CE', strike: atm + 150, lots: 1, expiryISO: s.expiryISO },
      { side: 'S', type: 'CE', strike: atm + 250, lots: 1, expiryISO: s.expiryISO },
    ];
  } },
  { key: 'bull-butterfly', name: 'Bull Call Butterfly', cat: 'bullish', note: 'L @ATM, -2 @+100, U @+200', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [
      { side: 'B', type: 'CE', strike: atm, lots: 1, expiryISO: s.expiryISO },
      { side: 'S', type: 'CE', strike: atm + 100, lots: 2, expiryISO: s.expiryISO },
      { side: 'B', type: 'CE', strike: atm + 200, lots: 1, expiryISO: s.expiryISO },
    ];
  } },
  { key: 'range-forward', name: 'Range Forward (Collar)', cat: 'bullish', note: 'Short Put -100, Long Call +100', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [
      { side: 'S', type: 'PE', strike: atm - 100, lots: 1, expiryISO: s.expiryISO },
      { side: 'B', type: 'CE', strike: atm + 100, lots: 1, expiryISO: s.expiryISO },
    ];
  } },
  { key: 'synthetic-future-long', name: 'Buy Future (Synthetic)', cat: 'bullish', note: 'Buy Call ATM + Sell Put ATM', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [
      { side: 'B', type: 'CE', strike: atm, lots: 1, expiryISO: s.expiryISO },
      { side: 'S', type: 'PE', strike: atm, lots: 1, expiryISO: s.expiryISO },
    ];
  } },
  { key: 'iron-butterfly', name: 'Iron Butterfly', cat: 'neutral', note: 'ATM & ±100', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [
      { side: 'S', type: 'CE', strike: atm, lots: 1, expiryISO: s.expiryISO },
      { side: 'S', type: 'PE', strike: atm, lots: 1, expiryISO: s.expiryISO },
      { side: 'B', type: 'CE', strike: atm + 100, lots: 1, expiryISO: s.expiryISO },
      { side: 'B', type: 'PE', strike: atm - 100, lots: 1, expiryISO: s.expiryISO },
    ];
  } },
  { key: 'long-iron-butterfly', name: 'Long Iron Butterfly', cat: 'neutral', note: 'Buy ATM straddle, Sell wings', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    return [
      { side: 'B', type: 'CE', strike: atm, lots: 1, expiryISO: s.expiryISO },
      { side: 'B', type: 'PE', strike: atm, lots: 1, expiryISO: s.expiryISO },
      { side: 'S', type: 'CE', strike: atm + 100, lots: 1, expiryISO: s.expiryISO },
      { side: 'S', type: 'PE', strike: atm - 100, lots: 1, expiryISO: s.expiryISO },
    ];
  } },
  { key: 'calendar-call', name: 'Single-leg Calendar (Call)', cat: 'others', note: 'ATM; next/next+1wk', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    const near = s.expiryISO;
    const far = nextThursdayISO(new Date(new Date(near).getTime() + 7 * 24 * 3600 * 1000));
    return [
      { side: 'S', type: 'CE', strike: atm, lots: 1, expiryISO: near },
      { side: 'B', type: 'CE', strike: atm, lots: 1, expiryISO: far },
    ];
  } },
  { key: 'calendar-put', name: 'Single-leg Calendar (Put)', cat: 'others', note: 'ATM; next/next+1wk', build: (s) => {
    const atm = Math.round(s.market.spot / 50) * 50;
    const near = s.expiryISO;
    const far = nextThursdayISO(new Date(new Date(near).getTime() + 7 * 24 * 3600 * 1000));
    return [
      { side: 'S', type: 'PE', strike: atm, lots: 1, expiryISO: near },
      { side: 'B', type: 'PE', strike: atm, lots: 1, expiryISO: far },
    ];
  } },
];

export function buildPresets(container, cat = 'bullish') {
  const s = Store.getState();
  if (!s.expiryISO) Store.update('expiryISO', nextThursdayISO());
  container.innerHTML = '';
  Presets.filter((p) => p.cat === cat).forEach((p) => {
    const el = document.createElement('div');
    el.className = 'preset-card';
    el.dataset.key = p.key;
    el.innerHTML = `
      <canvas class="preset-canvas" width="120" height="90"></canvas>
      <div class="preset-title">${p.name}</div>
      <div class="preset-sub">${p.note || ''}</div>
    `;
    container.appendChild(el);
    const ctx = el.querySelector('canvas').getContext('2d');
    drawPresetPreview(ctx, p, Store.getState());
    // accessibility & selection
    el.tabIndex = 0;
    el.addEventListener('focus', () => el.classList.add('selected'));
    el.addEventListener('blur', () => el.classList.remove('selected'));
  });
}

export function applyPreset(key) {
  const p = Presets.find((x) => x.key === key);
  if (!p) return;
  const s = Store.getState();
  const legs = p.build(s);
  Store.update('legs', legs);
}

// Mini payoff preview renderer (simplified expiry-only shape)
function drawPresetPreview(ctx, preset, state) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  ctx.clearRect(0, 0, W, H);
  // theme-aware preview background
  const isLight = document.documentElement.getAttribute('data-theme') === 'light';
  ctx.fillStyle = isLight ? '#ffffff' : '#0b0f16';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = isLight ? '#e5e7eb' : '#202736';
  // build temporary legs
  const s = state;
  const tempLegs = preset.build(s);
  const spot = Math.round(s.market.spot/50)*50;
  const strikes = tempLegs.map(l => l.strike);
  const minS = Math.min(spot, ...strikes) - 200;
  const maxS = Math.max(spot, ...strikes) + 200;
  const xScale = (x) => 20 + ((x - minS) / Math.max(1, (maxS - minS))) * (W - 30);
  // compute expiry P/L including entry premium credit/debit approximation
  const r = s.strategy.riskFreePct / 100;
  const q = s.strategy.dividendPct / 100;
  const iv = s.strategy.globalIvPct / 100;
  const T0 = 7 / 365; // fixed 1-week for preview visual
  const entry = tempLegs.map((leg) => optionPrice(leg.type, spot, leg.strike, r, q, iv, T0));
  const signed = (leg) => (leg.side === 'B' ? 1 : -1);
  const pts = [];
  for (let xi = minS; xi <= maxS; xi += 20) {
    let y = 0;
    for (let j = 0; j < tempLegs.length; j++) {
      const leg = tempLegs[j];
      const pay = leg.type === 'CE' ? Math.max(0, xi - leg.strike) : Math.max(0, leg.strike - xi);
      y += signed(leg) * (pay - entry[j]);
    }
    pts.push({ x: xi, y });
  }
  // auto y scale
  let yMin = 0, yMax = 0;
  pts.forEach(p => { yMin = Math.min(yMin, p.y); yMax = Math.max(yMax, p.y); });
  const pad = Math.max(100, (yMax - yMin) * 0.15);
  yMin -= pad; yMax += pad;
  const yScale = (y) => (H - 12) - ((y - yMin) / Math.max(1, (yMax - yMin))) * (H - 20);
  // zero line
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = isLight ? '#9ca3af' : '#334155'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(10, yScale(0)); ctx.lineTo(W - 10, yScale(0)); ctx.stroke();
  ctx.setLineDash([]);
  // green payoff
  ctx.strokeStyle = '#22c55e'; ctx.lineWidth = 3; ctx.beginPath();
  let moved = false;
  for (const p of pts) {
    const xx = xScale(p.x), yy = yScale(p.y);
    if (!moved) { ctx.moveTo(xx, yy); moved = true; } else { ctx.lineTo(xx, yy); }
  }
  ctx.stroke();
}


