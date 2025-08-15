// Standard normal PDF and CDF with erfc approximation

export function pdf(x) {
  const invSqrt2Pi = 1 / Math.sqrt(2 * Math.PI);
  return invSqrt2Pi * Math.exp(-0.5 * x * x);
}

// Abramowitz & Stegun approximation for CDF
export function cdf(x) {
  // constants
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;

  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x) / Math.SQRT2;
  const t = 1 / (1 + p * ax);
  const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-ax * ax);
  return 0.5 * (1 + sign * y);
}

export const N = cdf;


