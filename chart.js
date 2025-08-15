// Canvas 2D payoff + OI chart renderer (theme-aware to match site)
// Supports two input shapes:
// A) explicit points: { currentPrice, priceRange, sdMarkers, plPointsExpiry, plPointsTarget, oiBars, projectedProfit, yAxisLabel, xAxisTickFormat }
// B) internal app shape: { gridS, pnlExpiry, pnlTarget, breakevens, showExpiry, showTarget, spot, oiBars?, projectedProfit? }

function cssVar(name, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name);
  return (v && v.trim()) || fallback;
}

function hexToRgba(hex, a) {
  const h = hex.replace('#', '').trim();
  const bigint = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  const r = (bigint >> 16) & 255;
  const g = (bigint >> 8) & 255;
  const b = bigint & 255;
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

function getColors() {
  const panel = cssVar('--panel', '#141922');
  const grid = cssVar('--grid', '#202736');
  const textMuted = cssVar('--muted', '#9aa7cc');
  const green = cssVar('--accent-green', '#22c55e');
  const red = cssVar('--accent-red', '#ef4444');
  const cyan = cssVar('--accent-cyan', '#06b6d4');
  const amber = cssVar('--accent-amber', '#ffd166');
  return {
    bg: panel,
    grid,
    axis: textMuted,
    green: '#22c55e',
    blue: '#2563eb',
    red,
    cyan,
    amber,
    greenFill: hexToRgba(green, 0.10),
    redFill: hexToRgba(red, 0.10),
    hatch: grid,
  };
}

const PX = {
  top: 28,
  right: 70,
  bottom: 48,
  left: 72,
};

let state = {
  xDomain: null, // [min,max]
  xFull: null,
};

function ensureOverlays() {
  const wrap = document.querySelector('.chart-wrap');
  if (!wrap) return {};
  let tooltip = wrap.querySelector('.chart-tooltip');
  if (!tooltip) {
    tooltip = document.createElement('div');
    tooltip.className = 'chart-tooltip';
    wrap.appendChild(tooltip);
  }
  let zoom = wrap.querySelector('.chart-zoom');
  if (!zoom) {
    zoom = document.createElement('button');
    zoom.className = 'chart-zoom';
    zoom.textContent = 'Zoom Out';
    zoom.addEventListener('click', () => {
      if (state.xFull) state.xDomain = [...state.xFull];
      scheduleRedraw();
    });
    wrap.appendChild(zoom);
  }
  let pill = wrap.querySelector('.projected-pill');
  if (!pill) {
    pill = document.createElement('div');
    pill.className = 'projected-pill';
    wrap.appendChild(pill);
  }
  return { tooltip, zoom, pill };
}

function fmtInr(n) {
  // Basic comma formatting
  const sign = n < 0 ? '-' : '';
  const s = Math.abs(n).toFixed(0);
  return sign + s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function fmtCr(n) {
  const cr = n / 1e7; // 1 Crore = 10,000,000
  if (cr >= 1) return `${cr.toFixed(cr >= 10 ? 0 : 1)}Cr`;
  const lk = n / 1e5; // Lakh
  if (lk >= 1) return `${lk.toFixed(lk >= 10 ? 0 : 1)}L`;
  return fmtInr(n);
}

function getInputShape(data) {
  if (data && Array.isArray(data.plPointsExpiry)) return 'explicit';
  return 'app';
}

function deriveFromAppShape(data) {
  const { gridS = [], pnlExpiry = [], pnlTarget = [], spot = 0, oiBars = [] } = data || {};
  const pointsE = gridS.map((x, i) => ({ spot: x, pnl: pnlExpiry[i] ?? 0 }));
  const pointsT = gridS.map((x, i) => ({ spot: x, pnl: pnlTarget[i] ?? 0 }));
  const minX = gridS.length ? Math.min(...gridS) : spot * 0.9;
  const maxX = gridS.length ? Math.max(...gridS) : spot * 1.1;
  const range = { min: minX, max: maxX };
  // Approx SD if absent: treat ±2SD as full range
  const mid = spot || (minX + maxX) / 2;
  const sd = (maxX - minX) / 4;
  const sdMarkers = { minus2SD: mid - 2 * sd, minus1SD: mid - sd, spot: mid, plus1SD: mid + sd, plus2SD: mid + 2 * sd };
  const projectedProfit = (function () {
    // nearest to current spot from target curve
    if (!gridS.length) return 0;
    let idx = 0, best = Infinity;
    for (let i = 0; i < gridS.length; i++) {
      const d = Math.abs(gridS[i] - spot);
      if (d < best) { best = d; idx = i; }
    }
    return pnlTarget[idx] ?? 0;
  })();
  return {
    currentPrice: spot,
    priceRange: range,
    sdMarkers,
    plPointsExpiry: pointsE,
    plPointsTarget: pointsT,
    oiBars,
    projectedProfit,
    yAxisLabel: 'Profit / loss',
  };
}

let cachedData = null;
let redrawTimer = null;
function scheduleRedraw() {
  if (redrawTimer) cancelAnimationFrame(redrawTimer);
  redrawTimer = requestAnimationFrame(() => {
    if (cachedData) renderPayoffChart(cachedData);
  });
}

export function renderPayoffChart(input) {
  cachedData = input;
  const canvas = document.getElementById('payoff-canvas');
  if (!canvas) return;
  const ratio = Math.max(1, Math.floor(window.devicePixelRatio || 1));
  // upscale for crispness, keep CSS size
  const cssW = canvas.clientWidth || canvas.width;
  const cssH = canvas.clientHeight || canvas.height;
  if (canvas.width !== cssW * ratio || canvas.height !== cssH * ratio) {
    canvas.width = cssW * ratio; canvas.height = cssH * ratio;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  const COLORS = getColors();
  const { tooltip, pill } = ensureOverlays();

  const data = getInputShape(input) === 'explicit' ? input : deriveFromAppShape(input);
  const {
    currentPrice,
    priceRange,
    sdMarkers,
    plPointsExpiry,
    plPointsTarget = [],
    oiBars = [],
    projectedProfit = 0,
    yAxisLabel = 'Profit / loss',
    xAxisTickFormat,
    breakevens = [],
    showExpiry = true,
    showTarget = true,
    strikePrice = null,
  } = data;

  // Preserve full domain; reset if range changed
  if (!state.xFull || state.xFull[0] !== priceRange.min || state.xFull[1] !== priceRange.max) {
    state.xFull = [priceRange.min, priceRange.max];
    state.xDomain = [priceRange.min, priceRange.max];
  }

  // Compute plot area
  const W = cssW;
  const H = cssH;
  const plot = { x: PX.left, y: PX.top, w: W - PX.left - PX.right, h: H - PX.top - PX.bottom };

  // Derived axes
  const xMin = Math.max(priceRange.min, state.xDomain[0]);
  const xMax = Math.min(priceRange.max, state.xDomain[1]);
  const xScale = (x) => plot.x + ((x - xMin) / (xMax - xMin)) * plot.w;

  const allPnL = [...plPointsExpiry, ...plPointsTarget].map((p) => p.pnl);
  const yMin = Math.min(0, Math.min(...allPnL, 0));
  const yMax = Math.max(0, Math.max(...allPnL, 0));
  const padY = (yMax - yMin) * 0.15 + 1;
  const yLo = yMin - padY * 0.4;
  const yHi = yMax + padY;
  const yScale = (y) => plot.y + plot.h - ((y - yLo) / (yHi - yLo)) * plot.h;
  const y0 = yScale(0);

  // Right-axis fixed scale to 2Cr as per spec
  const oiCeil = 2e7;
  const oScale = (v) => plot.y + plot.h - (v / oiCeil) * plot.h;

  // Clear + background
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, W, H);
  // subtle vertical gradient in plot
  const grad = ctx.createLinearGradient(0, plot.y, 0, plot.y + plot.h);
  grad.addColorStop(0, hexToRgba('#000000', 0.10));
  grad.addColorStop(1, 'transparent');
  ctx.fillStyle = grad;
  ctx.fillRect(plot.x, plot.y, plot.w, plot.h);

  // Grid
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  const yTicks = 6;
  for (let i = 0; i <= yTicks; i++) {
    const yy = plot.y + (i / yTicks) * plot.h;
    ctx.moveTo(plot.x, yy); ctx.lineTo(plot.x + plot.w, yy);
  }
  ctx.stroke();

  // Profit/Loss shading
  ctx.fillStyle = COLORS.greenFill;
  ctx.fillRect(plot.x, plot.y, plot.w, Math.max(0, y0 - plot.y));
  ctx.fillStyle = COLORS.redFill;
  ctx.fillRect(plot.x, Math.max(plot.y, y0), plot.w, plot.y + plot.h - Math.max(plot.y, y0));

  // Emphasized zero P/L baseline for visibility
  ctx.save();
  ctx.strokeStyle = COLORS.amber;
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 6]);
  ctx.beginPath();
  ctx.moveTo(plot.x, y0);
  ctx.lineTo(plot.x + plot.w, y0);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // SD hatch zones outside ±2SD
  const xL = Math.max(plot.x, xScale(sdMarkers.minus2SD));
  const xR = Math.min(plot.x + plot.w, xScale(sdMarkers.plus2SD));
  ctx.save();
  ctx.strokeStyle = COLORS.hatch;
  ctx.globalAlpha = 0.5;
  // left hatch
  ctx.beginPath();
  for (let x = plot.x - plot.h; x < xL; x += 8) {
    ctx.moveTo(x, plot.y + plot.h);
    ctx.lineTo(x + plot.h, plot.y);
  }
  ctx.stroke();
  // right hatch
  ctx.beginPath();
  for (let x = xR; x < plot.x + plot.w + plot.h; x += 8) {
    ctx.moveTo(x, plot.y + plot.h);
    ctx.lineTo(x + plot.h, plot.y);
  }
  ctx.stroke();
  ctx.restore();

  // OI bars behind lines
  const barW = Math.max(2, plot.w / Math.max(10, (state.xFull[1] - state.xFull[0]) / 50));
  oiBars.forEach((b) => {
    if (b.strike < xMin || b.strike > xMax) return;
    const x = xScale(b.strike) - barW;
    const yC = oScale(b.callOI);
    const yP = oScale(b.putOI);
    // call = red
    ctx.fillStyle = hexToRgba(COLORS.red, 0.4);
    ctx.fillRect(x, yC, barW, plot.y + plot.h - yC);
    // put = green
    ctx.fillStyle = hexToRgba(COLORS.green, 0.4);
    ctx.fillRect(x + barW + 1, yP, barW, plot.y + plot.h - yP);
  });

  // Axes and labels
  ctx.strokeStyle = COLORS.axis;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(plot.x, plot.y); ctx.lineTo(plot.x, plot.y + plot.h);
  ctx.moveTo(plot.x, plot.y + plot.h); ctx.lineTo(plot.x + plot.w, plot.y + plot.h);
  ctx.stroke();

  ctx.fillStyle = COLORS.axis;
  ctx.font = '12px ui-sans-serif, system-ui';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= yTicks; i++) {
    const yy = plot.y + (i / yTicks) * plot.h;
    const val = yLo + (1 - i / yTicks) * (yHi - yLo);
    ctx.fillText(fmtInr(val), plot.x - 8, yy);
  }
  // Right axis OI
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const oiTicks = [0, oiCeil / 2, oiCeil];
  oiTicks.forEach((v, i) => {
    const yy = oScale(v);
    ctx.fillText(fmtCr(v), plot.x + plot.w + 8, yy);
  });
  // Right axis title
  ctx.save();
  ctx.translate(plot.x + plot.w + 54, plot.y + plot.h / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Open Interest', 0, 0);
  ctx.restore();
  // Y axis title
  ctx.save();
  ctx.translate(16, plot.y + plot.h / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(yAxisLabel, 0, 0);
  ctx.restore();

  // X ticks (integer strikes with commas or custom)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const xSteps = 8;
  const fmtX = typeof xAxisTickFormat === 'function' ? xAxisTickFormat : (v) => fmtInr(Math.round(v));
  for (let i = 0; i <= xSteps; i++) {
    const v = xMin + (i / xSteps) * (xMax - xMin);
    const xx = xScale(v);
    ctx.fillText(fmtX(v), xx, plot.y + plot.h + 6);
  }

  // SD marker lines and labels
  const marks = [
    { x: sdMarkers.minus2SD, label: '-2SD' },
    { x: sdMarkers.minus1SD, label: '-1SD' },
    { x: sdMarkers.spot, label: 'Spot' },
    { x: sdMarkers.plus1SD, label: '1SD' },
    { x: sdMarkers.plus2SD, label: '2SD' },
  ];
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = COLORS.axis;
  ctx.globalAlpha = 0.7;
  marks.forEach((m) => {
    if (m.x < xMin || m.x > xMax) return;
    const xx = xScale(m.x);
    ctx.beginPath();
    ctx.moveTo(xx, plot.y); ctx.lineTo(xx, plot.y + plot.h);
    ctx.stroke();
  });
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  // SD labels on top
  ctx.fillStyle = COLORS.axis;
  ctx.textBaseline = 'alphabetic';
  marks.filter((m) => m.label !== 'Spot').forEach((m) => {
    if (m.x < xMin || m.x > xMax) return;
    ctx.fillText(m.label, xScale(m.x), plot.y - 6);
  });

  // Current price line and label
  const cx = xScale(currentPrice);
  ctx.strokeStyle = COLORS.cyan;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx, plot.y); ctx.lineTo(cx, plot.y + plot.h);
  ctx.stroke();
  // floating pill
  const pillText = `Current price: ${fmtInr(currentPrice)}`;
  ctx.font = '12px ui-sans-serif, system-ui';
  const tw = ctx.measureText(pillText).width + 14;
  const th = 18;
  const px = Math.min(plot.x + plot.w - tw - 4, Math.max(plot.x + 4, cx - tw / 2));
  const py = plot.y + 6;
  ctx.fillStyle = cssVar('--input-bg', '#0b0f16');
  roundRect(ctx, px, py, tw, th, 9, true, false);
  ctx.fillStyle = cssVar('--text', '#d5e0ff');
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(pillText, px + 7, py + th / 2);

  // Optional strike marker & label
  if (Number.isFinite(strikePrice)) {
    const sx = xScale(strikePrice);
    ctx.strokeStyle = '#8b5cf6';
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(sx, plot.y); ctx.lineTo(sx, plot.y + plot.h);
    ctx.stroke();
    ctx.setLineDash([]);
    const sText = `Strike: ${fmtInr(strikePrice)}`;
    const sw = ctx.measureText(sText).width + 14;
    const spx = Math.min(plot.x + plot.w - sw - 4, Math.max(plot.x + 4, sx - sw / 2));
    const spy = py + th + 6;
    ctx.fillStyle = cssVar('--input-bg', '#0b0f16');
    roundRect(ctx, spx, spy, sw, th, 9, true, false);
    ctx.fillStyle = cssVar('--text', '#d5e0ff');
    ctx.fillText(sText, spx + 7, spy + th / 2);
  }

  // Lines: expiry (green), target (blue) in front of bars
  function drawLine(points, color) {
    if (!points.length) return;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    let moved = false;
    for (const p of points) {
      if (p.spot < xMin || p.spot > xMax) continue;
      const xx = xScale(p.spot);
      const yy = yScale(p.pnl);
      if (!moved) { ctx.moveTo(xx, yy); moved = true; } else { ctx.lineTo(xx, yy); }
    }
    ctx.stroke();
  }
  if (showExpiry) drawLine(plPointsExpiry, COLORS.green);
  if (showTarget) drawLine(plPointsTarget, COLORS.blue);

  // Breakeven markers (amber)
  if (breakevens && breakevens.length) {
    ctx.strokeStyle = COLORS.amber;
    ctx.fillStyle = COLORS.amber;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    breakevens.forEach((be) => {
      if (be < xMin || be > xMax) return;
      const xx = xScale(be);
      // vertical BE line
      ctx.beginPath();
      ctx.moveTo(xx, plot.y); ctx.lineTo(xx, plot.y + plot.h);
      ctx.stroke();
      // small marker dot at baseline
      ctx.beginPath();
      ctx.arc(xx, y0, 3, 0, Math.PI * 2);
      ctx.fill();
      // BE label
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText('BE', xx, plot.y + plot.h - 2);
    });
    ctx.setLineDash([]);
  }

  // Legend top-right
  drawLegend(ctx, plot, [
    { color: COLORS.green, label: 'On Expiry' },
    { color: COLORS.blue, label: 'On Target Date' },
  ]);

  // Projected profit pill (DOM overlay centered at bottom)
  if (pill) pill.textContent = `ⓘ Projected profit: ${fmtInr(projectedProfit)}`;

  // Hover interactions
  attachInteractions(canvas, { plot, xScale, yScale, xMin, xMax, plPointsExpiry, plPointsTarget, oiBars }, tooltip);
}

function roundRect(ctx, x, y, w, h, r, fill, stroke) {
  if (w < 2 * r) r = w / 2;
  if (h < 2 * r) r = h / 2;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  if (fill) ctx.fill();
  if (stroke) ctx.stroke();
}

function drawLegend(ctx, plot, items) {
  const pad = 6;
  ctx.font = '12px ui-sans-serif, system-ui';
  let w = 0;
  items.forEach((it) => { w += 18 + ctx.measureText(it.label).width + pad; });
  const x = plot.x + plot.w - w - 8;
  const y = plot.y + 6;
  let dx = 0;
  items.forEach((it) => {
    ctx.strokeStyle = it.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + dx, y + 8);
    ctx.lineTo(x + dx + 18, y + 8);
    ctx.stroke();
    dx += 22;
    ctx.fillStyle = '#374151';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(it.label, x + dx, y + 8);
    dx += ctx.measureText(it.label).width + pad;
  });
}

function attachInteractions(canvas, cfg, tooltip) {
  if (!canvas || !tooltip) return;
  canvas.onmousemove = function (e) {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);
    // Find nearest spot (x-axis value)
    const { plot, xScale, yScale, xMin, xMax, plPointsExpiry, plPointsTarget } = cfg;
    // Convert pixel x to spot value
    const spotVal = xMin + ((x - plot.x) / plot.w) * (xMax - xMin);
    // Find closest point in expiry and target
    let closest = null;
    let minDist = Infinity;
    [...plPointsExpiry, ...plPointsTarget].forEach((p) => {
      const dist = Math.abs(p.spot - spotVal);
      if (dist < minDist) {
        minDist = dist;
        closest = p;
      }
    });
    if (closest) {
      tooltip.style.display = 'block';
      // Get tooltip dimensions
      const tooltipRect = tooltip.getBoundingClientRect();
      const chartRect = canvas.getBoundingClientRect();
      // Offset so tooltip doesn't overlap mouse or chart labels
      const offset = 12;
      let left = e.clientX + offset;
      let top = e.clientY + offset;
      // Prefer showing tooltip to the left/top if space is tight
      if (left + tooltipRect.width > chartRect.right) {
        left = e.clientX - tooltipRect.width - offset;
      }
      if (top + tooltipRect.height > chartRect.bottom) {
        top = e.clientY - tooltipRect.height - offset;
      }
      // Ensure tooltip stays inside chart area
      left = Math.max(chartRect.left + 2, Math.min(left, chartRect.right - tooltipRect.width - 2));
      top = Math.max(chartRect.top + 2, Math.min(top, chartRect.bottom - tooltipRect.height - 2));
      tooltip.style.left = `${left}px`;
      tooltip.style.top = `${top}px`;
      const pnlColor = closest.pnl >= 0 ? '#26ff8a' : '#ff4d6d';
      tooltip.innerHTML = `<b>Spot:</b> ${closest.spot}<br><b>P&L:</b> <span style="color:${pnlColor}">${closest.pnl.toFixed(2)}</span>`;
    } else {
      tooltip.style.display = 'none';
    }
  };
  canvas.onmouseleave = function () {
    tooltip.style.display = 'none';
  };
}

export function renderOIChart(oiBars = [], maxPainStrike = null, pcr = null) {
  const canvas = document.getElementById('oi-canvas');
  if (!canvas) return;
  const ratio = Math.max(1, Math.floor(window.devicePixelRatio || 1));
  const cssW = canvas.clientWidth || canvas.width;
  const cssH = canvas.clientHeight || canvas.height;
  if (canvas.width !== cssW * ratio || canvas.height !== cssH * ratio) {
    canvas.width = cssW * ratio; canvas.height = cssH * ratio;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  const W = cssW; const H = cssH;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = cssVar('--panel', '#ffffff');
  ctx.fillRect(0, 0, W, H);
  const plot = { x: 56, y: 16, w: W - 96, h: H - 48 };
  const sorted = [...oiBars].sort((a, b) => a.strike - b.strike);
  const strikes = sorted.map((b) => b.strike);
  if (!strikes.length) return;
  const minX = Math.min(...strikes);
  const maxX = Math.max(...strikes);
  const xScale = (x) => plot.x + ((x - minX) / Math.max(1, (maxX - minX))) * plot.w;
  const oiCeil = 2e7; // 2 Cr scale
  const oScale = (v) => plot.y + plot.h - (v / oiCeil) * plot.h;
  const barW = Math.max(2, plot.w / Math.max(10, (maxX - minX) / 50));

  // Grid background
  ctx.strokeStyle = cssVar('--grid', '#e5e7eb');
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= 4; i++) {
    const yy = plot.y + (i / 4) * plot.h;
    ctx.moveTo(plot.x, yy); ctx.lineTo(plot.x + plot.w, yy);
  }
  ctx.stroke();

  // Bars
  sorted.forEach((b) => {
    const x = xScale(b.strike) - barW;
    ctx.fillStyle = hexToRgba(cssVar('--accent-red', '#ef4444'), 0.4);
    ctx.fillRect(x, oScale(b.callOI), barW, plot.y + plot.h - oScale(b.callOI));
    ctx.fillStyle = hexToRgba(cssVar('--accent-green', '#22c55e'), 0.4);
    ctx.fillRect(x + barW + 1, oScale(b.putOI), barW, plot.y + plot.h - oScale(b.putOI));
  });

  // Axes
  ctx.strokeStyle = cssVar('--border', '#e5e7eb');
  ctx.beginPath();
  ctx.moveTo(plot.x, plot.y); ctx.lineTo(plot.x, plot.y + plot.h);
  ctx.moveTo(plot.x, plot.y + plot.h); ctx.lineTo(plot.x + plot.w, plot.y + plot.h);
  ctx.stroke();

  // Ticks/labels
  ctx.fillStyle = cssVar('--muted', '#6b7280');
  ctx.font = '12px ui-sans-serif, system-ui';
  ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  [0, oiCeil / 2, oiCeil].forEach((v) => {
    const yy = oScale(v);
    ctx.fillText(fmtCr(v), plot.x - 8, yy);
  });
  // X labels
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  const steps = Math.min(10, strikes.length - 1);
  for (let i = 0; i <= steps; i++) {
    const idx = Math.round((i / steps) * (strikes.length - 1));
    const val = strikes[idx];
    ctx.fillText(fmtInr(val), xScale(val), plot.y + plot.h + 4);
  }

  // Max Pain marker
  if (Number.isFinite(maxPainStrike)) {
    const mx = xScale(maxPainStrike);
    ctx.strokeStyle = cssVar('--accent-amber', '#ffd166');
    ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.moveTo(mx, plot.y); ctx.lineTo(mx, plot.y + plot.h); ctx.stroke();
    ctx.setLineDash([]);
    const label = `Max Pain: ${fmtInr(maxPainStrike)}${pcr != null ? ` · PCR ${pcr.toFixed(2)}` : ''}`;
    const tw = ctx.measureText(label).width + 12; const th = 18;
    const px = Math.min(plot.x + plot.w - tw - 4, Math.max(plot.x + 4, mx - tw / 2));
    const py = plot.y + 6;
    ctx.fillStyle = cssVar('--input-bg', '#0b0f16');
    roundRect(ctx, px, py, tw, th, 9, true, false);
    ctx.fillStyle = cssVar('--text', '#d5e0ff');
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(label, px + 6, py + th / 2);
  }

  // Legend
  drawLegend(ctx, plot, [
    { color: hexToRgba(cssVar('--accent-red', '#ef4444'), 1), label: 'Call OI' },
    { color: hexToRgba(cssVar('--accent-green', '#22c55e'), 1), label: 'Put OI' },
  ]);
}


