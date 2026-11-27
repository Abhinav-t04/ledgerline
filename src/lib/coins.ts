/** Ticker -> CoinGecko coin id. Extend as needed. */
export const COINGECKO_IDS: Record<string, string> = {
  BTC: "bitcoin", ETH: "ethereum", SOL: "solana", BNB: "binancecoin", XRP: "ripple", ADA: "cardano",
  DOGE: "dogecoin", AVAX: "avalanche-2", DOT: "polkadot", LINK: "chainlink", LTC: "litecoin",
  POL: "polygon-ecosystem-token", MATIC: "matic-network", ARB: "arbitrum", OP: "optimism", UNI: "uniswap",
  ATOM: "cosmos", TRX: "tron", WETH: "weth", WBTC: "wrapped-bitcoin",
};

/** Coins offered in the backtester. Bundled snapshot covers the first three. */
export const BACKTEST_COINS = [
  { id: "bitcoin", ticker: "BTC", name: "Bitcoin" },
  { id: "ethereum", ticker: "ETH", name: "Ethereum" },
  { id: "solana", ticker: "SOL", name: "Solana" },
] as const;
