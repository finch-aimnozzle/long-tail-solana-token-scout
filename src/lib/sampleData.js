// SAMPLE DATA — fallback used only when no CoinGecko API key is set and
// the public endpoints are unreachable / rate-limited. These records are
// illustrative, shaped exactly like normalized live records, and the UI
// labels them "SAMPLE" wherever they appear. They are NOT live prices.
//
// Timestamps are generated relative to load time so pool ages look
// realistic in the demo.

const now = Math.floor(Date.now() / 1000);
const hoursAgo = (h) => now - h * 3600;

export const SAMPLE_RECORDS = [
  {
    name: 'MOONCAT / SOL',
    symbol: 'MOONCAT',
    tokenAddress: 'SampleTokenMooncat1111111111111111111111111',
    poolAddress: 'SamplePoolMooncat111111111111111111111111111',
    priceUsd: 0.00421,
    liquidityUsd: 184_500,
    volume24hUsd: 962_000,
    fdvUsd: 4_210_000,
    tx24h: { buys: 8_420, sells: 6_930, buyers: 3_140, sellers: 2_610 },
    priceChange24hPct: 38.4,
    poolCreatedAt: hoursAgo(96),
    source: 'sample',
  },
  {
    name: 'PEPEFROG / SOL',
    symbol: 'PEPEFROG',
    tokenAddress: 'SampleTokenPepefrog111111111111111111111111',
    poolAddress: 'SamplePoolPepefrog1111111111111111111111111',
    priceUsd: 0.000183,
    liquidityUsd: 62_300,
    volume24hUsd: 411_000,
    fdvUsd: 1_830_000,
    tx24h: { buys: 5_120, sells: 4_480, buyers: 1_980, sellers: 1_720 },
    priceChange24hPct: 12.7,
    poolCreatedAt: hoursAgo(50),
    source: 'sample',
  },
  {
    name: 'DUSTBUNNY / SOL',
    symbol: 'DUSTBUNNY',
    tokenAddress: 'SampleTokenDustbunny11111111111111111111111',
    poolAddress: 'SamplePoolDustbunny111111111111111111111111',
    priceUsd: 0.0000077,
    liquidityUsd: 8_900,
    volume24hUsd: 233_000,
    fdvUsd: 770_000,
    tx24h: { buys: 3_900, sells: 3_750, buyers: 210, sellers: 190 },
    priceChange24hPct: 412.0,
    poolCreatedAt: hoursAgo(3),
    source: 'sample',
  },
  {
    name: 'SLOWFIN / SOL',
    symbol: 'SLOWFIN',
    tokenAddress: 'SampleTokenSlowfin1111111111111111111111111',
    poolAddress: 'SamplePoolSlowfin11111111111111111111111111',
    priceUsd: 0.0212,
    liquidityUsd: 512_000,
    volume24hUsd: 388_000,
    fdvUsd: 21_200_000,
    tx24h: { buys: 2_240, sells: 2_510, buyers: 1_430, sellers: 1_510 },
    priceChange24hPct: -3.8,
    poolCreatedAt: hoursAgo(720),
    source: 'sample',
  },
  {
    name: 'TINYPAW / SOL',
    symbol: 'TINYPAW',
    tokenAddress: 'SampleTokenTinypaw11111111111111111111111111',
    poolAddress: 'SamplePoolTinypaw111111111111111111111111111',
    priceUsd: 0.000412,
    liquidityUsd: 3_100,
    volume24hUsd: 18_400,
    fdvUsd: 412_000,
    tx24h: { buys: 640, sells: 590, buyers: 260, sellers: 240 },
    priceChange24hPct: -18.2,
    poolCreatedAt: hoursAgo(26),
    source: 'sample',
  },
  {
    name: 'ORBITAL / SOL',
    symbol: 'ORBITAL',
    tokenAddress: 'SampleTokenOrbital11111111111111111111111111',
    poolAddress: 'SamplePoolOrbital111111111111111111111111111',
    priceUsd: 0.00156,
    liquidityUsd: 121_000,
    volume24hUsd: 96_500,
    fdvUsd: 1_560_000,
    tx24h: { buys: 1_120, sells: 1_040, buyers: 690, sellers: 640 },
    priceChange24hPct: 4.1,
    poolCreatedAt: hoursAgo(190),
    source: 'sample',
  },
];
