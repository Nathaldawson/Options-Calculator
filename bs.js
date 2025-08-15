import { N, pdf } from './normal.js';

export function d1(S, K, r, q, sigma, T) {
  if (sigma <= 0 || T <= 0) return 0;
  return (Math.log(S / K) + (r - q + 0.5 * sigma * sigma) * T) / (sigma * Math.sqrt(T));
}

export function d2(S, K, r, q, sigma, T) {
  const dd1 = d1(S, K, r, q, sigma, T);
  return dd1 - sigma * Math.sqrt(T);
}

export function callPrice(S, K, r, q, sigma, T) {
  if (T <= 0) return Math.max(0, S - K);
  const _d1 = d1(S, K, r, q, sigma, T);
  const _d2 = _d1 - sigma * Math.sqrt(T);
  return S * Math.exp(-q * T) * N(_d1) - K * Math.exp(-r * T) * N(_d2);
}

export function putPrice(S, K, r, q, sigma, T) {
  if (T <= 0) return Math.max(0, K - S);
  const _d1 = d1(S, K, r, q, sigma, T);
  const _d2 = _d1 - sigma * Math.sqrt(T);
  return K * Math.exp(-r * T) * N(-_d2) - S * Math.exp(-q * T) * N(-_d1);
}

export function optionPrice(type, S, K, r, q, sigma, T) {
  return type === 'CE' ? callPrice(S, K, r, q, sigma, T) : putPrice(S, K, r, q, sigma, T);
}

// Greeks (Theta per calendar day, Vega per 1% IV)
export function greeks(type, S, K, r, q, sigma, T) {
  const sqrtT = Math.sqrt(Math.max(T, 1e-12));
  const _d1 = d1(S, K, r, q, sigma, T);
  const _d2 = _d1 - sigma * sqrtT;
  const eqrT = Math.exp(-q * T);
  const errT = Math.exp(-r * T);
  const nd1 = pdf(_d1);

  const delta = type === 'CE' ? eqrT * N(_d1) : -eqrT * N(-_d1);
  const gamma = eqrT * nd1 / (S * sigma * sqrtT);
  const vega = S * eqrT * nd1 * sqrtT / 100; // per 1% change

  let thetaYear;
  if (type === 'CE') {
    thetaYear = - (S * eqrT * nd1 * sigma) / (2 * sqrtT) - r * K * errT * N(_d2) + q * S * eqrT * N(_d1);
  } else {
    thetaYear = - (S * eqrT * nd1 * sigma) / (2 * sqrtT) + r * K * errT * N(-_d2) - q * S * eqrT * N(-_d1);
  }
  const theta = thetaYear / 365; // per calendar day

  const rho = type === 'CE' ? (K * T * errT * N(_d2)) / 100 : (-K * T * errT * N(-_d2)) / 100; // per 1%

  return { delta, gamma, theta, vega, rho };
}


