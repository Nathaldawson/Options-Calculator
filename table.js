export function renderPnLTable(res) {
  const host = document.getElementById('pnl-table');
  const { gridS, pnlExpiry, pnlTarget } = res;
  let html = '<table class="pnl"><thead><tr><th>Spot</th><th>Net P/L Expiry</th><th>Net P/L Target</th></tr></thead><tbody>';
  for (let i = 0; i < gridS.length; i++) {
    const e = pnlExpiry[i];
    const t = pnlTarget[i];
    html += `
      <tr>
        <td>${fmt(gridS[i])}</td>
        <td class="${e >= 0 ? 'pnl-pos' : 'pnl-neg'}">${fmt(e)}</td>
        <td class="${t >= 0 ? 'pnl-pos' : 'pnl-neg'}">${fmt(t)}</td>
      </tr>`;
  }
  html += '</tbody></table>';
  host.innerHTML = html;
  // add strike-through baseline using background gradient via CSS class
}

export function renderGreeksTable(res) {
  const host = document.getElementById('greeks-table');
  const g = res.greeksNow;
  host.innerHTML = `<table><thead><tr><th>Delta</th><th>Gamma</th><th>Theta/day</th><th>Vega</th><th>Rho</th></tr></thead>
  <tbody><tr><td>${g.delta.toFixed(2)}</td><td>${g.gamma.toExponential(2)}</td><td>${g.theta.toFixed(2)}</td><td>${g.vega.toFixed(2)}</td><td>${g.rho.toFixed(2)}</td></tr></tbody></table>`;
}

export function downloadCSV(csv, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = name;
  a.click();
}

function fmt(n) {
  const sign = n < 0 ? '-' : '';
  const s = Math.abs(n).toFixed(0);
  return sign + s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}


