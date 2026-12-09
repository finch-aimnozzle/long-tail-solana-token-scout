#!/usr/bin/env node
// Long-Tail Scout agent — terminal counterpart of the web app.
//
// Cycle: fetch Solana pools from the CoinGecko Onchain API -> score and
// rank them with the shared scoring engine -> print a compact table.
// Runs once with `--once`, otherwise loops every INTERVAL_MIN minutes
// (default 15) like a research agent watching the long tail.
//
// Usage:
//   node agent/scout-agent.js --once        one cycle, then exit
//   node agent/scout-agent.js               loop (Ctrl+C to stop)
//   TOP_N=10 node agent/scout-agent.js --once

import { fetchScoutPools } from '../src/lib/coingecko.js';
import { rankTokens } from '../src/lib/scoring.js';

const TOP_N = Number(process.env.TOP_N || 10);
const INTERVAL_MIN = Number(process.env.INTERVAL_MIN || 15);

function printCycle({ records, source, error }) {
  const ranked = rankTokens(records).slice(0, TOP_N);
  const stamp = new Date().toISOString();
  console.log(`\n=== Scout cycle ${stamp} — source: ${source.toUpperCase()}${error ? ` (${error})` : ''} ===`);
  console.log(
    ' #  SCORE GRADE  SYMBOL        LIQUIDITY      VOL24H     24H%   FLAGS',
  );
  ranked.forEach((t, i) => {
    console.log(
      `${String(i + 1).padStart(2)}  ${String(t.score).padStart(5)} ${t.grade.padEnd(6)} ${t.symbol.padEnd(13)} ` +
        `$${Math.round(t.liquidityUsd).toLocaleString('en-US').padStart(11)} ` +
        `$${Math.round(t.volume24hUsd).toLocaleString('en-US').padStart(10)} ` +
        `${(t.priceChange24hPct >= 0 ? '+' : '') + t.priceChange24hPct.toFixed(1)}%`.padStart(7) +
        `  ${t.riskFlags.length ? '⚠ ' + t.riskFlags[0] : ''}`,
    );
  });
  if (ranked[0]) {
    console.log(
      `\nTop pick: ${ranked[0].symbol} (score ${ranked[0].score}, grade ${ranked[0].grade}) — ` +
        `https://www.geckoterminal.com/solana/pools/${ranked[0].poolAddress}`,
    );
  }
}

async function cycle() {
  printCycle(await fetchScoutPools());
}

const once = process.argv.includes('--once');
await cycle();
if (!once) {
  console.log(`\nLooping every ${INTERVAL_MIN} min. Ctrl+C to stop.`);
  setInterval(cycle, INTERVAL_MIN * 60 * 1000);
}
