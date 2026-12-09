import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizePool, fetchScoutPools } from '../src/lib/coingecko.js';

const apiPool = {
  id: 'solana_PoolAddr123',
  attributes: {
    name: 'TEST / SOL',
    address: 'PoolAddr123',
    base_token_price_usd: '0.005',
    reserve_in_usd: '150000',
    volume_usd: { h24: '420000' },
    fdv_usd: '5000000',
    transactions: { h24: { buys: 100, sells: 90, buyers: 80, sellers: 70 } },
    price_change_percentage: { h24: '12.5' },
    pool_created_at: '2026-12-01T00:00:00Z',
  },
  relationships: { base_token: { data: { id: 'solana_TokenAddr456' } } },
};

test('normalizePool maps GeckoTerminal fields to a scoring record', () => {
  const r = normalizePool(apiPool);
  assert.equal(r.symbol, 'TEST');
  assert.equal(r.tokenAddress, 'TokenAddr456');
  assert.equal(r.poolAddress, 'PoolAddr123');
  assert.equal(r.liquidityUsd, 150000);
  assert.equal(r.volume24hUsd, 420000);
  assert.equal(r.tx24h.buyers, 80);
  assert.equal(r.priceChange24hPct, 12.5);
  assert.equal(r.source, 'live');
  assert.ok(r.poolCreatedAt > 0);
});

test('normalizePool survives an empty pool object', () => {
  const r = normalizePool({});
  assert.equal(r.liquidityUsd, 0);
  assert.equal(r.volume24hUsd, 0);
  assert.equal(r.poolCreatedAt, null);
});

test('fetchScoutPools falls back to labeled sample data when API fails', async () => {
  const failingFetch = async () => ({ ok: false, status: 429 });
  const { records, source, error } = await fetchScoutPools({
    fetchImpl: failingFetch,
  });
  assert.equal(source, 'sample');
  assert.ok(records.length > 0);
  assert.ok(records.every((r) => r.source === 'sample'));
  assert.ok(error.includes('429'));
});

test('fetchScoutPools returns live records and dedupes pools', async () => {
  const okFetch = async () => ({
    ok: true,
    json: async () => ({ data: [apiPool, apiPool] }),
  });
  const { records, source } = await fetchScoutPools({ fetchImpl: okFetch });
  assert.equal(source, 'live');
  assert.equal(records.length, 1);
  assert.equal(records[0].symbol, 'TEST');
});
