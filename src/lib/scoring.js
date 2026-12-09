// Long-Tail Scout — scoring engine (pure functions, no I/O).
//
// Every pool/token record is scored 0-100 from five positive components
// minus a risk penalty. All sub-scores are also 0-100 so the UI can show
// an honest breakdown per token.
//
// Record shape (produced by src/lib/coingecko.js `normalizePool`):
// {
//   name, symbol, tokenAddress, poolAddress,
//   priceUsd, liquidityUsd, volume24hUsd, fdvUsd,
//   tx24h: { buys, sells, buyers, sellers },
//   priceChange24hPct,           // e.g. 12.5 means +12.5%
//   poolCreatedAt,                // unix seconds
// }

export const WEIGHTS = {
  liquidity: 0.25,
  volume: 0.2,
  activity: 0.15,
  age: 0.15,
  momentum: 0.15,
  // remaining 0.10 of headroom is where the risk penalty bites:
  // a perfect-but-risky token can lose up to MAX_RISK_PENALTY points.
};

export const MAX_RISK_PENALTY = 30;

const clamp = (v, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, v));

// Log-scale saturation: 0 at `floor`, 100 at `ceiling`, smooth in between.
// Liquidity/volume/activity span orders of magnitude in the long tail,
// so a linear scale would crush everything small into zero.
function logScore(value, floor, ceiling) {
  const v = Number(value) || 0;
  if (v <= floor) return 0;
  if (v >= ceiling) return 100;
  const ratio =
    (Math.log10(v) - Math.log10(floor)) /
    (Math.log10(ceiling) - Math.log10(floor));
  return clamp(ratio * 100);
}

export function liquidityScore(liquidityUsd) {
  // $1k -> 0, $1M -> 100
  return logScore(liquidityUsd, 1_000, 1_000_000);
}

export function volumeScore(volume24hUsd) {
  // $500 -> 0, $5M -> 100
  return logScore(volume24hUsd, 500, 5_000_000);
}

export function activityScore(tx24h) {
  const txCount = (tx24h?.buys || 0) + (tx24h?.sells || 0);
  // 10 tx/day -> 0, 50k tx/day -> 100
  const base = logScore(txCount, 10, 50_000);
  // Unique traders matter: a pool with 5k tx from 12 wallets is weaker
  // than the same count spread over 2k wallets. Blend 70/30.
  const uniqueTraders = (tx24h?.buyers || 0) + (tx24h?.sellers || 0);
  const breadth = logScore(uniqueTraders, 5, 10_000);
  return clamp(base * 0.7 + breadth * 0.3);
}

export function ageScore(poolCreatedAt, nowSec) {
  if (!poolCreatedAt) return 0;
  const ageHours = Math.max(0, (nowSec - poolCreatedAt) / 3600);
  // Ramps to full marks at 72h: brand-new pools are unproven, and the
  // long tail is exactly where 20-minute rugs live.
  return clamp((ageHours / 72) * 100);
}

export function momentumScore(priceChange24hPct) {
  const pct = Number(priceChange24hPct) || 0;
  // 0% -> 50, +50% -> 100, -50% -> 0. Beyond +-50% stays clamped:
  // a +400% candle is speculation, not extra signal.
  return clamp(50 + pct);
}

// Risk penalty: 0 (clean) .. MAX_RISK_PENALTY (multiple red flags).
// Returns { penalty, flags } so the UI can explain every deduction.
export function riskAssessment(record, nowSec) {
  const flags = [];
  let penalty = 0;
  const liq = Number(record.liquidityUsd) || 0;
  const vol = Number(record.volume24hUsd) || 0;
  const pct = Number(record.priceChange24hPct) || 0;
  const ageHours = record.poolCreatedAt
    ? Math.max(0, (nowSec - record.poolCreatedAt) / 3600)
    : 0;

  if (liq > 0 && liq < 5_000) {
    penalty += 15;
    flags.push(`Very low liquidity ($${Math.round(liq).toLocaleString('en-US')}) — exit may be impossible`);
  } else if (liq > 0 && liq < 25_000) {
    penalty += 7;
    flags.push('Thin liquidity — large slippage likely');
  }
  if (liq === 0) {
    penalty += 15;
    flags.push('No liquidity reported');
  }

  // Volume many multiples of the entire pool is the classic wash /
  // churn signature on fresh long-tail pools.
  if (liq > 0 && vol / liq > 20) {
    penalty += 10;
    flags.push(`Volume is ${(vol / liq).toFixed(1)}x total liquidity — possible wash trading`);
  } else if (liq > 0 && vol / liq > 8) {
    penalty += 5;
    flags.push('Volume high relative to liquidity');
  }

  if (record.poolCreatedAt && ageHours < 1) {
    penalty += 8;
    flags.push('Pool is under 1 hour old');
  } else if (record.poolCreatedAt && ageHours < 6) {
    penalty += 4;
    flags.push('Pool is under 6 hours old');
  }

  if (Math.abs(pct) > 300) {
    penalty += 7;
    flags.push(`Extreme 24h move (${pct > 0 ? '+' : ''}${pct.toFixed(0)}%) — manipulation risk`);
  }

  const tx = record.tx24h || {};
  const traders = (tx.buyers || 0) + (tx.sellers || 0);
  const txCount = (tx.buys || 0) + (tx.sells || 0);
  if (txCount > 500 && traders > 0 && txCount / traders > 25) {
    penalty += 5;
    flags.push('Transactions concentrated in very few wallets');
  }

  return { penalty: Math.min(penalty, MAX_RISK_PENALTY), flags };
}

export function gradeFor(score) {
  if (score >= 75) return 'A';
  if (score >= 60) return 'B';
  if (score >= 45) return 'C';
  if (score >= 30) return 'D';
  return 'F';
}

// Score one record. `nowSec` is injectable for deterministic tests.
export function scoreToken(record, nowSec = Math.floor(Date.now() / 1000)) {
  const breakdown = {
    liquidity: liquidityScore(record.liquidityUsd),
    volume: volumeScore(record.volume24hUsd),
    activity: activityScore(record.tx24h),
    age: ageScore(record.poolCreatedAt, nowSec),
    momentum: momentumScore(record.priceChange24hPct),
  };
  const weighted =
    breakdown.liquidity * WEIGHTS.liquidity +
    breakdown.volume * WEIGHTS.volume +
    breakdown.activity * WEIGHTS.activity +
    breakdown.age * WEIGHTS.age +
    breakdown.momentum * WEIGHTS.momentum;
  // Positive components sum to 90 at most (weights total 0.90); rescale
  // to a 0-100 base before the penalty so grades read naturally.
  const base = weighted / 0.9;
  const { penalty, flags } = riskAssessment(record, nowSec);
  const total = clamp(Math.round(base - penalty));
  return {
    ...record,
    score: total,
    grade: gradeFor(total),
    breakdown: {
      liquidity: Math.round(breakdown.liquidity),
      volume: Math.round(breakdown.volume),
      activity: Math.round(breakdown.activity),
      age: Math.round(breakdown.age),
      momentum: Math.round(breakdown.momentum),
      riskPenalty: penalty,
    },
    riskFlags: flags,
  };
}

// Score and rank a list, best first. Ties break on liquidity (deeper
// pool wins) so ordering is stable and explainable.
export function rankTokens(records, nowSec = Math.floor(Date.now() / 1000)) {
  return records
    .map((r) => scoreToken(r, nowSec))
    .sort((a, b) => b.score - a.score || (b.liquidityUsd || 0) - (a.liquidityUsd || 0));
}
