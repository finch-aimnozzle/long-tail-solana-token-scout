# Superteam Long Tail — Submission Draft

> Status: DRAFT prepared 11 Dec 2026. Form NOT yet submitted.
> Deadline: 15 Dec 2026, 23:59 UTC. Results: 22 Dec 2026.
> Submit at: https://superteam.fun/earn/hackathon/long-tail

## Project name

Long-Tail Solana Token Scout

## Track

AI Agents

## One-line pitch

An autonomous scout agent that watches Solana's long tail — thousands of
small, new SPL token pools — and scores every one 0–100 with a transparent,
explainable engine, so early opportunity is visible and rugs are flagged
before they bite.

## Short description (form-ready)

Thousands of new Solana pools launch every week, and discovery tools only
surface the top of the market. Long-Tail Solana Token Scout watches the
rest. It continuously fetches trending and brand-new Solana pools from the
CoinGecko Onchain API, scores each pool 0–100 (liquidity depth, 24h volume,
trader activity and breadth, pool age, momentum — minus an explicit risk
penalty with human-readable flags such as "volume is 26x total liquidity —
possible wash trading"), and ranks them in two surfaces: a web dashboard
with per-token score breakdowns and a detail view, and a terminal agent
that prints a fresh ranked table every cycle and can loop unattended like a
research agent. Every score is explainable: no black box, every point
earned or lost has a stated reason. The scoring engine is pure, unit-tested
(19/19 tests passing), and verified live against the CoinGecko Analyst API
on 11 Dec 2026 (top pick CASH, score 91, grade A).

## How the CoinGecko API is used

All market data comes from the CoinGecko Onchain API (GeckoTerminal
endpoints), using an Analyst key claimed through the hackathon:

- `GET /onchain/networks/solana/trending_pools?page=1` — trending Solana
  pools, the active end of the long tail.
- `GET /onchain/networks/solana/new_pools?page=1` — newest Solana pools,
  earliest possible discovery.
- `GET /onchain/networks/solana/pools/{pool_address}` — single-pool refresh
  for the detail view.
- `GET /onchain/search/pools?query={q}&network=solana` — dashboard search.

Fields consumed per pool: `reserve_in_usd`, `volume_usd.h24`,
`transactions.h24` (buys/sells/buyers/sellers), `price_change_percentage.h24`,
`pool_created_at`, `fdv_usd`, `base_token_price_usd` — the exact inputs of
the scoring engine (`src/lib/coingecko.js` → `normalizePool`). Without a
key the app falls back to clearly labeled sample data, so it can always be
demoed honestly. The API key lives only in a local `.env` (git-ignored);
it is never committed.

## How Solana is used

The scouted universe is the Solana network: every pool, token, and trade
stat comes from CoinGecko's `networks/solana` Onchain data. Tokens are
Solana SPL tokens; the dashboard shows each token's mint address and pool
address and links to Solscan (token) and GeckoTerminal (pool) for on-chain
verification. Scoring inputs — pool creation time, SPL liquidity in USD,
Solana DEX volume and transaction counts — are Solana-native aggregates;
there is no mock chain data.

## Links

- GitHub repo: https://github.com/finch-aimnozzle/long-tail-solana-token-scout
  *(pending push — gh CLI auth expired on the build VM; repo goes public as
  soon as auth is restored. Code is complete and committed locally.)*
- Demo video (≤3 min): `demo/long-tail-scout-demo.mp4` in the repo
  (script: `demo/SCRIPT.md`; live agent capture:
  `demo/agent-live-output.txt`)
- Live demo: run locally — `npm install && npm run dev`
  (dashboard on http://localhost:5173); terminal agent:
  `npm run agent:once`

## Team

- Team / builder name: Finch Aimnozzle (solo)
- X: [@Zeentel](https://x.com/Zeentel)
- Superteam Earn: [finchaimnozzle](https://superteam.fun/earn/t/finchaimnozzle)
- GitHub: [finch-aimnozzle](https://github.com/finch-aimnozzle)

## Verification checklist (done)

- [x] `npm test` — 19/19 passing
- [x] `npm run build` — succeeds
- [x] Agent LIVE run with Analyst key — ranked table returned
      (`demo/agent-live-output.txt`, 11 Dec 2026)
- [x] `.env` git-ignored, key never committed
- [ ] Public GitHub repo pushed (blocked on gh auth)
- [ ] Demo video uploaded / linked in form
- [ ] Form submitted before 15 Dec 2026 23:59 UTC
