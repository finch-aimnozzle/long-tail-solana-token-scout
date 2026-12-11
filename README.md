# 🔭 Long-Tail Solana Token Scout

**Discovering and scoring the long tail of Solana — powered by the CoinGecko Onchain API.**

Built for the **Superteam "Long Tail" hackathon** (CoinGecko × Superteam), AI Agents track.

**Team:** Finch Aimnozzle — X [@Zeentel](https://x.com/Zeentel) ·
Superteam [finchaimnozzle](https://superteam.fun/earn/t/finchaimnozzle) ·
GitHub [finch-aimnozzle](https://github.com/finch-aimnozzle)

**Verified live (11 Dec 2026):** `npm test` 19/19 passing; terminal agent
ran against the CoinGecko Analyst key and returned a LIVE ranked table
(top pick CASH, score 91, grade A). Captured output:
[`demo/agent-live-output.txt`](demo/agent-live-output.txt). Demo video
(≤3 min): [`demo/long-tail-scout-demo.mp4`](demo/long-tail-scout-demo.mp4),
script in [`demo/SCRIPT.md`](demo/SCRIPT.md).

## What it does

Thousands of new Solana pools launch every week, and almost all discovery
tools only surface the top of the market. The long tail — small, new,
under-followed SPL tokens — is where early opportunity *and* most rugs
live. Long-Tail Scout watches that tail continuously:

1. **Fetches** trending and brand-new Solana pools from the CoinGecko
   Onchain API.
2. **Scores** every pool 0–100 with a transparent engine (liquidity,
   volume, trader activity, pool age, momentum — minus an explicit risk
   penalty with human-readable flags like *"volume is 26x total
   liquidity — possible wash trading"*).
3. **Ranks** them in a clean web dashboard with a per-token score
   breakdown and detail view, and in a terminal agent that prints a
   fresh ranked table every cycle.

Every score is explainable: click any row and you see exactly which
components earned points and which risk flags took them away.

## How the CoinGecko API is used

All market data comes from the **CoinGecko Onchain API** (GeckoTerminal
endpoints). Base URL depends on the key type:

- Analyst / Pro key: `https://pro-api.coingecko.com/api/v3`, header `x-cg-pro-api-key`
- Demo key: `https://api.coingecko.com/api/v3`, header `x-cg-demo-api-key`

Exact endpoints used:

| Endpoint | Purpose |
|---|---|
| `GET /onchain/networks/solana/trending_pools?page=1` | Trending Solana pools — the active end of the long tail |
| `GET /onchain/networks/solana/new_pools?page=1` | Newest Solana pools — earliest possible discovery |
| `GET /onchain/networks/solana/pools/{pool_address}` | Single-pool refresh for the detail view |
| `GET /onchain/search/pools?query={q}&network=solana` | Token search box in the dashboard |

From each pool response the app reads `reserve_in_usd` (liquidity),
`volume_usd.h24`, `transactions.h24` (buys/sells/buyers/sellers),
`price_change_percentage.h24`, `pool_created_at`, `fdv_usd`, and
`base_token_price_usd` — the exact inputs of the scoring engine
(`src/lib/coingecko.js` → `normalizePool`).

**Demo mode:** with no key configured, the app tries the public
endpoints once; if they are unavailable or rate-limited it falls back to
a built-in sample set that is **labeled "SAMPLE DATA" everywhere it
appears**, so the product can always be demoed honestly.

## How Solana is used

- The scouted universe is the **Solana network**: every pool, token and
  trade stat comes from CoinGecko's `networks/solana` Onchain data.
- Tokens are **Solana SPL tokens**; the dashboard shows each token's
  mint address and pool address and links out to Solscan (token) and
  GeckoTerminal (pool) for on-chain verification.
- Scoring inputs (pool creation time, SPL token liquidity in USD,
  Solana DEX volume and transaction counts) are all Solana-native
  on-chain/DEX aggregates served by the API — no mock chain data.

## Scoring engine

`src/lib/scoring.js` — pure functions, fully unit-tested
(`tests/scoring.test.js`).

- **Liquidity depth (25%)** — log scale, $1k → 0, $1M → 100.
- **24h volume (20%)** — log scale, $500 → 0, $5M → 100.
- **Activity (15%)** — transaction count blended with unique trader
  count, so bot-churned pools score lower than broadly traded ones.
- **Pool age (15%)** — ramps to full marks at 72h; the youngest pools
  are the riskiest.
- **Momentum (15%)** — 24h price change mapped around a neutral 50,
  clamped so a +400% candle earns no extra credit.
- **Risk penalty (up to −30)** — very low liquidity, volume/liquidity
  ratio > 8–20× (wash-trading signature), pool younger than 1–6 hours,
  extreme 24h moves, and transactions concentrated in a few wallets.
  Every deduction comes with a readable flag.

Grades: A ≥ 75, B ≥ 60, C ≥ 45, D ≥ 30, F below.

## Setup

```bash
git clone <this repo>
cd long-tail-scout
npm install

# Optional but recommended: add your CoinGecko Analyst key
cp .env.example .env
# edit .env: COINGECKO_API_KEY=... and VITE_COINGECKO_API_KEY=... (same key)

npm run dev        # web dashboard on http://localhost:5173
npm run agent:once # one terminal scout cycle
npm run agent      # terminal agent loop (every 15 min)
npm test           # scoring engine + API client tests
npm run build      # production build
```

Without a key everything still runs — the UI and agent clearly show
**SAMPLE DATA** mode.

## Project layout

```
src/lib/scoring.js     scoring engine (pure, tested)
src/lib/coingecko.js   CoinGecko Onchain client + sample fallback
src/lib/sampleData.js  labeled sample records for demo mode
src/App.jsx            dashboard: ranked table, breakdown, detail view
agent/scout-agent.js   terminal agent (fetch -> score -> rank, looped)
tests/                 node:test suites for engine + client
```

## Demo script (max 3 minutes)

1. **0:00–0:25 — The problem.** "Solana sees thousands of new pools a
   week. Discovery tools show the top 50. Everything else — the long
   tail — is invisible, and that's where both the earliest entries and
   the fastest rugs are." Show the dashboard loading live Solana pools.
2. **0:25–1:10 — The ranked scout table.** Walk down the ranking: score,
   grade, liquidity, volume, age. Point at the LIVE DATA badge and note
   all data comes from the CoinGecko Onchain API (`trending_pools` +
   `new_pools` on `networks/solana`).
3. **1:10–1:55 — Explainability.** Click the top token: full score
   breakdown bars. Then click a low-ranked token and show the risk
   flags — volume 26× liquidity, pool 40 minutes old — "the score isn't
   a black box; every point lost has a reason."
4. **1:55–2:30 — Search + refresh.** Search a known token, hit Refresh,
   show the table re-rank with fresh API data.
5. **2:30–3:00 — The agent.** Switch to the terminal: `npm run
   agent:once` prints the same ranked table — the scout as an agent
   that can watch the tail on a loop and alert on new A-grade pools.
   Close: "Long-Tail Scout — CoinGecko data, Solana's long tail, scored
   in the open."

## License

MIT. Scores are a research aid, not financial advice.
