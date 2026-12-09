// CoinGecko Onchain API (GeckoTerminal) client — Solana network.
//
// Endpoints used (all under the Onchain API, base depends on plan):
//   GET /onchain/networks/solana/trending_pools?page=1
//   GET /onchain/networks/solana/new_pools?page=1
//   GET /onchain/networks/solana/pools/{pool_address}        (detail refresh)
//   GET /onchain/search/pools?query=...&network=solana       (token search)
//
// Auth:
//   Analyst/Pro key -> base https://pro-api.coingecko.com/api/v3,
//                      header `x-cg-pro-api-key`
//   Demo key        -> base https://api.coingecko.com/api/v3,
//                      header `x-cg-demo-api-key`
//   No key          -> public base, no header. Public Onchain access is
//                      heavily rate-limited; on any failure the caller
//                      falls back to clearly-labeled sample data.

import { SAMPLE_RECORDS } from './sampleData.js';

export const ENDPOINTS = {
  trendingPools: '/onchain/networks/solana/trending_pools',
  newPools: '/onchain/networks/solana/new_pools',
  poolDetail: (addr) => `/onchain/networks/solana/pools/${addr}`,
  searchPools: '/onchain/search/pools',
};

function resolveConfig(explicit = {}) {
  const env =
    typeof process !== 'undefined' && process.env ? process.env : {};
  const viteEnv =
    typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {};
  const apiKey =
    explicit.apiKey ||
    env.COINGECKO_API_KEY ||
    viteEnv.VITE_COINGECKO_API_KEY ||
    '';
  const plan = (
    explicit.plan ||
    env.COINGECKO_API_PLAN ||
    viteEnv.VITE_COINGECKO_API_PLAN ||
    'pro'
  ).toLowerCase();
  const isPro = plan !== 'demo';
  return {
    apiKey,
    plan,
    baseUrl: isPro && apiKey
      ? 'https://pro-api.coingecko.com/api/v3'
      : 'https://api.coingecko.com/api/v3',
    headers: apiKey
      ? { [isPro ? 'x-cg-pro-api-key' : 'x-cg-demo-api-key']: apiKey }
      : {},
  };
}

// Map one GeckoTerminal pool object to the flat record the scoring
// engine consumes. Pure function — exported for tests.
export function normalizePool(pool) {
  const a = pool?.attributes || {};
  const rel = pool?.relationships || {};
  const baseTokenId = rel.base_token?.data?.id || '';
  const tokenAddress = baseTokenId.replace(/^solana_/, '');
  const tx = a.transactions?.h24 || {};
  const created = a.pool_created_at
    ? Math.floor(new Date(a.pool_created_at).getTime() / 1000)
    : null;
  return {
    name: a.name || 'Unknown pool',
    symbol: (a.name || '').split(' / ')[0] || 'UNKNOWN',
    tokenAddress,
    poolAddress: a.address || pool?.id?.replace(/^solana_/, '') || '',
    priceUsd: Number(a.base_token_price_usd) || 0,
    liquidityUsd: Number(a.reserve_in_usd) || 0,
    volume24hUsd: Number(a.volume_usd?.h24) || 0,
    fdvUsd: Number(a.fdv_usd) || 0,
    tx24h: {
      buys: Number(tx.buys) || 0,
      sells: Number(tx.sells) || 0,
      buyers: Number(tx.buyers) || 0,
      sellers: Number(tx.sellers) || 0,
    },
    priceChange24hPct: Number(a.price_change_percentage?.h24) || 0,
    poolCreatedAt: created,
    source: 'live',
  };
}

async function fetchJson(path, config, fetchImpl) {
  const res = await fetchImpl(`${config.baseUrl}${path}`, {
    headers: { accept: 'application/json', ...config.headers },
  });
  if (!res.ok) {
    throw new Error(`CoinGecko Onchain API ${path} -> HTTP ${res.status}`);
  }
  return res.json();
}

// Fetch trending + new Solana pools, merge, dedupe by pool address.
// Returns { records, source: 'live' | 'sample', error?: string }.
// Never throws for API problems: demo mode degrades to sample data so
// the app (and a hackathon demo) always runs.
export async function fetchScoutPools(options = {}) {
  const config = resolveConfig(options);
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  try {
    // allSettled: the public tier sometimes answers one endpoint and
    // 401/429s the other — one good payload is enough for a live cycle.
    const settled = await Promise.allSettled([
      fetchJson(`${ENDPOINTS.trendingPools}?page=1`, config, fetchImpl),
      fetchJson(`${ENDPOINTS.newPools}?page=1`, config, fetchImpl),
    ]);
    const payloads = settled
      .filter((s) => s.status === 'fulfilled')
      .map((s) => s.value);
    if (payloads.length === 0) {
      throw settled.find((s) => s.status === 'rejected')?.reason ||
        new Error('CoinGecko Onchain API unreachable');
    }
    const byPool = new Map();
    for (const payload of payloads) {
      for (const pool of payload?.data || []) {
        const rec = normalizePool(pool);
        if (rec.poolAddress && !byPool.has(rec.poolAddress)) {
          byPool.set(rec.poolAddress, rec);
        }
      }
    }
    const records = [...byPool.values()];
    if (records.length === 0) throw new Error('API returned no pools');
    return { records, source: 'live' };
  } catch (err) {
    return {
      records: SAMPLE_RECORDS,
      source: 'sample',
      error: String(err?.message || err),
    };
  }
}

// Search pools for a token query on Solana (used by the detail/search
// box). Falls back to filtering sample data when the API is unavailable.
export async function searchPools(query, options = {}) {
  const config = resolveConfig(options);
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  try {
    const payload = await fetchJson(
      `${ENDPOINTS.searchPools}?query=${encodeURIComponent(query)}&network=solana`,
      config,
      fetchImpl,
    );
    return {
      records: (payload?.data || []).map(normalizePool),
      source: 'live',
    };
  } catch (err) {
    const q = String(query).toLowerCase();
    return {
      records: SAMPLE_RECORDS.filter(
        (r) =>
          r.symbol.toLowerCase().includes(q) ||
          r.name.toLowerCase().includes(q),
      ),
      source: 'sample',
      error: String(err?.message || err),
    };
  }
}
