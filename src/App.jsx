import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchScoutPools, searchPools } from './lib/coingecko.js';
import { rankTokens } from './lib/scoring.js';

const fmtUsd = (v) =>
  v >= 1
    ? '$' + v.toLocaleString('en-US', { maximumFractionDigits: 0 })
    : '$' + Number(v).toPrecision(2);
const fmtPrice = (v) =>
  v >= 0.01 ? '$' + v.toFixed(4) : '$' + Number(v).toPrecision(3);
const ageLabel = (createdAt) => {
  if (!createdAt) return '—';
  const h = (Date.now() / 1000 - createdAt) / 3600;
  if (h < 1) return `${Math.max(1, Math.round(h * 60))}m`;
  if (h < 48) return `${h.toFixed(1)}h`;
  return `${(h / 24).toFixed(1)}d`;
};

function ScoreBar({ label, value }) {
  return (
    <div className="bar-row">
      <span className="bar-label">{label}</span>
      <div className="bar-track">
        <div className="bar-fill" style={{ width: `${value}%` }} />
      </div>
      <span className="bar-value">{value}</span>
    </div>
  );
}

function Detail({ token, onClose }) {
  if (!token) return null;
  const b = token.breakdown;
  return (
    <aside className="detail">
      <button className="close" onClick={onClose} aria-label="Close detail">
        ×
      </button>
      <h2>
        {token.symbol} <span className={`grade grade-${token.grade}`}>{token.grade}</span>
      </h2>
      <p className="detail-name">{token.name}</p>
      <div className="detail-score">{token.score}<span>/100</span></div>

      <h3>Score breakdown</h3>
      <ScoreBar label="Liquidity" value={b.liquidity} />
      <ScoreBar label="Volume 24h" value={b.volume} />
      <ScoreBar label="Activity" value={b.activity} />
      <ScoreBar label="Pool age" value={b.age} />
      <ScoreBar label="Momentum" value={b.momentum} />
      <div className="bar-row penalty">
        <span className="bar-label">Risk penalty</span>
        <span className="bar-value">−{b.riskPenalty}</span>
      </div>

      {token.riskFlags.length > 0 && (
        <>
          <h3>Risk flags</h3>
          <ul className="flags">
            {token.riskFlags.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </>
      )}

      <h3>Market data</h3>
      <dl className="kv">
        <dt>Price</dt><dd>{fmtPrice(token.priceUsd)}</dd>
        <dt>Liquidity</dt><dd>{fmtUsd(token.liquidityUsd)}</dd>
        <dt>Volume 24h</dt><dd>{fmtUsd(token.volume24hUsd)}</dd>
        <dt>FDV</dt><dd>{fmtUsd(token.fdvUsd)}</dd>
        <dt>24h change</dt>
        <dd className={token.priceChange24hPct >= 0 ? 'up' : 'down'}>
          {token.priceChange24hPct >= 0 ? '+' : ''}
          {token.priceChange24hPct.toFixed(1)}%
        </dd>
        <dt>Tx 24h</dt>
        <dd>{token.tx24h.buys + token.tx24h.sells} ({token.tx24h.buyers + token.tx24h.sellers} traders)</dd>
        <dt>Pool age</dt><dd>{ageLabel(token.poolCreatedAt)}</dd>
        <dt>Token (SPL)</dt><dd className="mono">{token.tokenAddress}</dd>
        <dt>Pool</dt><dd className="mono">{token.poolAddress}</dd>
      </dl>
      <p className="links">
        <a href={`https://www.geckoterminal.com/solana/pools/${token.poolAddress}`} target="_blank" rel="noreferrer">
          GeckoTerminal ↗
        </a>{' '}
        <a href={`https://solscan.io/token/${token.tokenAddress}`} target="_blank" rel="noreferrer">
          Solscan ↗
        </a>
      </p>
    </aside>
  );
}

export default function App() {
  const [ranked, setRanked] = useState([]);
  const [source, setSource] = useState('loading');
  const [error, setError] = useState('');
  const [updatedAt, setUpdatedAt] = useState(null);
  const [selected, setSelected] = useState(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { records, source: src, error: err } = await fetchScoutPools();
    setRanked(rankTokens(records));
    setSource(src);
    setError(err || '');
    setUpdatedAt(new Date());
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onSearch = async (e) => {
    e.preventDefault();
    if (!query.trim()) return load();
    setLoading(true);
    const { records, source: src, error: err } = await searchPools(query.trim());
    setRanked(rankTokens(records));
    setSource(src);
    setError(err || '');
    setUpdatedAt(new Date());
    setLoading(false);
  };

  const selectedToken = useMemo(
    () => ranked.find((t) => t.poolAddress === selected) || null,
    [ranked, selected],
  );

  return (
    <div className="layout">
      <main className="main">
        <header>
          <h1>🔭 Long-Tail Solana Token Scout</h1>
          <p className="tagline">
            Discovering and scoring the long tail of Solana — powered by the
            CoinGecko Onchain API.
          </p>
          <div className="status-row">
            {source === 'live' && <span className="badge live">● LIVE DATA</span>}
            {source === 'sample' && (
              <span className="badge sample">● SAMPLE DATA — add a CoinGecko API key for live data</span>
            )}
            {source === 'loading' && <span className="badge">Loading…</span>}
            {updatedAt && (
              <span className="updated">
                Updated {updatedAt.toLocaleTimeString()}
              </span>
            )}
            <button onClick={load} disabled={loading}>
              {loading ? 'Refreshing…' : '↻ Refresh'}
            </button>
          </div>
          {error && source === 'sample' && (
            <p className="error-note">Live API unavailable ({error}). Showing sample data.</p>
          )}
          <form onSubmit={onSearch} className="search">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search a Solana token (e.g. BONK)…"
            />
            <button type="submit" disabled={loading}>Search</button>
          </form>
        </header>

        <table className="scout-table">
          <thead>
            <tr>
              <th>#</th><th>Token</th><th>Score</th><th>Price</th>
              <th>Liquidity</th><th>Vol 24h</th><th>24h %</th>
              <th>Tx 24h</th><th>Age</th><th>Risk</th>
            </tr>
          </thead>
          <tbody>
            {ranked.map((t, i) => (
              <tr
                key={t.poolAddress}
                className={selected === t.poolAddress ? 'selected' : ''}
                onClick={() => setSelected(t.poolAddress)}
              >
                <td>{i + 1}</td>
                <td>
                  <strong>{t.symbol}</strong>
                  <span className="pool-name">{t.name}</span>
                </td>
                <td>
                  <span className={`score-pill grade-${t.grade}`}>{t.score}</span>
                </td>
                <td>{fmtPrice(t.priceUsd)}</td>
                <td>{fmtUsd(t.liquidityUsd)}</td>
                <td>{fmtUsd(t.volume24hUsd)}</td>
                <td className={t.priceChange24hPct >= 0 ? 'up' : 'down'}>
                  {t.priceChange24hPct >= 0 ? '+' : ''}
                  {t.priceChange24hPct.toFixed(1)}%
                </td>
                <td>{t.tx24h.buys + t.tx24h.sells}</td>
                <td>{ageLabel(t.poolCreatedAt)}</td>
                <td>{t.breakdown.riskPenalty > 0 ? `−${t.breakdown.riskPenalty}` : '—'}</td>
              </tr>
            ))}
            {ranked.length === 0 && !loading && (
              <tr><td colSpan="10" className="empty">No pools found.</td></tr>
            )}
          </tbody>
        </table>
        <footer>
          Scores are a research aid, not financial advice. Data:{' '}
          {source === 'live' ? 'CoinGecko Onchain API (Solana)' : 'built-in sample set'}.
        </footer>
      </main>
      <Detail token={selectedToken} onClose={() => setSelected(null)} />
    </div>
  );
}
