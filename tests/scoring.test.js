import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  scoreToken,
  rankTokens,
  liquidityScore,
  volumeScore,
  activityScore,
  ageScore,
  momentumScore,
  riskAssessment,
  gradeFor,
  MAX_RISK_PENALTY,
} from '../src/lib/scoring.js';

const NOW = 1_800_000_000; // fixed clock for deterministic tests
const hoursAgo = (h) => NOW - h * 3600;

const healthy = {
  name: 'HEALTHY / SOL',
  symbol: 'HEALTHY',
  tokenAddress: 'tok',
  poolAddress: 'pool',
  priceUsd: 0.01,
  liquidityUsd: 400_000,
  volume24hUsd: 900_000,
  fdvUsd: 10_000_000,
  tx24h: { buys: 4000, sells: 3600, buyers: 2100, sellers: 1900 },
  priceChange24hPct: 15,
  poolCreatedAt: hoursAgo(200),
};

test('liquidity score is log-scaled and saturates', () => {
  assert.equal(liquidityScore(500), 0);
  assert.equal(liquidityScore(1_000_000), 100);
  const mid = liquidityScore(31_623); // ~10^4.5, halfway on log scale
  assert.ok(mid > 45 && mid < 55, `expected ~50, got ${mid}`);
  assert.ok(liquidityScore(100_000) > liquidityScore(10_000));
});

test('volume score saturates at ceiling', () => {
  assert.equal(volumeScore(100), 0);
  assert.equal(volumeScore(5_000_000), 100);
  assert.ok(volumeScore(50_000) > volumeScore(5_000));
});

test('activity score rewards unique traders, not just raw tx count', () => {
  const broad = activityScore({ buys: 5000, sells: 5000, buyers: 4000, sellers: 4000 });
  const narrow = activityScore({ buys: 5000, sells: 5000, buyers: 10, sellers: 10 });
  assert.ok(broad > narrow, `broad ${broad} should beat narrow ${narrow}`);
});

test('age score ramps to full at 72h', () => {
  assert.equal(ageScore(hoursAgo(72), NOW), 100);
  assert.equal(ageScore(hoursAgo(720), NOW), 100);
  assert.ok(Math.abs(ageScore(hoursAgo(36), NOW) - 50) < 0.01);
  assert.equal(ageScore(null, NOW), 0);
});

test('momentum score is centered at 50 for a flat token', () => {
  assert.equal(momentumScore(0), 50);
  assert.equal(momentumScore(50), 100);
  assert.equal(momentumScore(-50), 0);
  assert.equal(momentumScore(900), 100); // clamped, no extra credit
  assert.equal(momentumScore(-900), 0);
});

test('healthy token scores high with no risk penalty', () => {
  const s = scoreToken(healthy, NOW);
  assert.equal(s.breakdown.riskPenalty, 0);
  assert.deepEqual(s.riskFlags, []);
  assert.ok(s.score >= 75, `expected A-range score, got ${s.score}`);
  assert.equal(s.grade, 'A');
});

test('tiny liquidity is penalized', () => {
  const { penalty, flags } = riskAssessment(
    { ...healthy, liquidityUsd: 2_000 },
    NOW,
  );
  assert.ok(penalty >= 15);
  assert.ok(flags.some((f) => f.includes('Very low liquidity')));
});

test('wash-trading volume/liquidity ratio is penalized', () => {
  const { penalty, flags } = riskAssessment(
    { ...healthy, liquidityUsd: 10_000, volume24hUsd: 400_000 },
    NOW,
  );
  assert.ok(penalty >= 10);
  assert.ok(flags.some((f) => f.includes('wash')));
});

test('brand-new pool is penalized for age', () => {
  const { flags } = riskAssessment(
    { ...healthy, poolCreatedAt: hoursAgo(0.5) },
    NOW,
  );
  assert.ok(flags.some((f) => f.includes('under 1 hour')));
});

test('extreme price move is penalized', () => {
  const { flags } = riskAssessment(
    { ...healthy, priceChange24hPct: 450 },
    NOW,
  );
  assert.ok(flags.some((f) => f.includes('Extreme 24h move')));
});

test('risk penalty never exceeds the cap', () => {
  const worst = {
    ...healthy,
    liquidityUsd: 100,
    volume24hUsd: 10_000_000,
    priceChange24hPct: 999,
    poolCreatedAt: hoursAgo(0.2),
    tx24h: { buys: 9000, sells: 9000, buyers: 5, sellers: 5 },
  };
  const { penalty } = riskAssessment(worst, NOW);
  assert.equal(penalty, MAX_RISK_PENALTY);
  const s = scoreToken(worst, NOW);
  assert.ok(s.score >= 0 && s.score <= 100);
});

test('score is always clamped to 0..100', () => {
  const dead = {
    ...healthy,
    liquidityUsd: 0,
    volume24hUsd: 0,
    tx24h: { buys: 0, sells: 0, buyers: 0, sellers: 0 },
    priceChange24hPct: -99,
    poolCreatedAt: hoursAgo(0.1),
  };
  const s = scoreToken(dead, NOW);
  assert.ok(s.score >= 0 && s.score <= 100, `score ${s.score} out of range`);
});

test('rankTokens orders best-first and breaks ties on liquidity', () => {
  const weak = { ...healthy, symbol: 'WEAK', liquidityUsd: 5_000, volume24hUsd: 2_000 };
  const ranked = rankTokens([weak, healthy], NOW);
  assert.equal(ranked[0].symbol, 'HEALTHY');
  assert.equal(ranked[1].symbol, 'WEAK');
  assert.ok(ranked[0].score > ranked[1].score);
});

test('breakdown components are present and rounded', () => {
  const s = scoreToken(healthy, NOW);
  for (const k of ['liquidity', 'volume', 'activity', 'age', 'momentum', 'riskPenalty']) {
    assert.ok(Number.isInteger(s.breakdown[k]), `breakdown.${k} missing/not int`);
  }
});

test('gradeFor thresholds', () => {
  assert.equal(gradeFor(90), 'A');
  assert.equal(gradeFor(60), 'B');
  assert.equal(gradeFor(45), 'C');
  assert.equal(gradeFor(30), 'D');
  assert.equal(gradeFor(10), 'F');
});
