export function computeMaxPain(oiBars) {
  if (!oiBars || !oiBars.length) return { maxPainStrike: null };
  const strikes = oiBars.map((d) => d.strike).sort((a, b) => a - b);
  const strikeSet = new Set(strikes);
  const lossAt = new Map();
  strikes.forEach((k) => {
    let loss = 0;
    for (const s of oiBars) {
      loss += s.callOI * Math.max(0, k - s.strike);
      loss += s.putOI * Math.max(0, s.strike - k);
    }
    lossAt.set(k, loss);
  });
  let bestK = strikes[0]; let bestL = lossAt.get(bestK);
  for (const k of strikes) {
    const L = lossAt.get(k);
    if (L < bestL) { bestL = L; bestK = k; }
  }
  return { maxPainStrike: bestK, lossAt };
}

export function computePCR(oiBars) {
  let c = 0, p = 0;
  for (const b of oiBars || []) { c += b.callOI; p += b.putOI; }
  return c ? p / c : 0;
}


