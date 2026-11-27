# Ledgerline

**Crypto PnL, FIFO tax estimates and DCA backtests in one ledger.** *(Resume Project 1, working name)*

`v1.0.0` · complete · 29 tests · see [CHANGELOG](CHANGELOG.md)

Import exchange CSVs and Ethereum wallet history into one normalized ledger. Ledgerline matches every sale to the coins bought first (FIFO), splits short-term and long-term gains, and exports a tax CSV. A backtester compares dollar-cost averaging with a lump sum on real daily prices.

| Overview | Backtest |
| --- | --- |
| ![Overview](docs/screens/overview-light.png) | ![Backtest](docs/screens/backtest-dark.png) |

## Features

| Area | What it does |
| --- | --- |
| **CSV import** | Auto-detects Coinbase transaction reports (skips the preamble), Binance spot trade history (splits `0.5BTC` style cells, handles crypto-to-crypto pairs) and a simple template. Deduplicates re-imports. Parsing runs in the browser |
| **Wallet explorer** | Etherscan V2: ETH balance, normal and ERC-20 transfers, token balances. Uses BigInt for wei maths. A demo wallet works with no key |
| **FIFO engine** | Lots per asset, partial fills, fees added to basis and taken from proceeds, income lots at market value, own-wallet transfers keep the original basis and holding period, warnings for oversells and unknown basis |
| **Overview** | Realized and unrealized PnL, live prices with a snapshot fallback, cumulative gain chart, allocation, holdings, disposals, tax CSV and holdings CSV export |
| **Backtester** | DCA (daily, weekly or monthly) vs lump sum with fees. Final value, return, CAGR, and the worst point vs money put in. Returns are time-weighted so deposits don't count as growth |

## Tech

Next.js 16 (App Router) · TypeScript (strict) · Recharts · PapaParse · Vitest. Design: the Kern design system (tokens, icons, light and dark), Lagoon accent. Chart colours were checked for colour blindness in both themes.

```
src/lib/fifo.ts       FIFO cost-basis engine (pure, no I/O)
src/lib/csv.ts        Exchange CSV detection and mapping
src/lib/backtest.ts   DCA vs lump-sum simulation and metrics
src/lib/wallet.ts     Etherscan rows -> wallet summary -> ledger
src/app/api/*         Server routes: prices, spot, wallet (keys stay server-side)
tests/                29 unit tests over the four modules
```

## Run it

```bash
npm install
cp .env.example .env.local   # optional: add ETHERSCAN_API_KEY
npm run dev                  # http://localhost:3000
npm test                     # unit tests
npm run typecheck
npm run build
```

Click **Load sample portfolio** on the first screen, or drop a file from `samples/` on the Import page.

## How the numbers work

- **Cost basis:** FIFO per asset. A buy's basis is `price × amount + fee`. A sale's proceeds are `price × amount − fee`.
- **Holding period:** taken from the oldest lot consumed. More than 365 days counts as long term (US-style default; set via `longTermDays`).
- **Transfers:** a transfer out parks its lots; the matching transfer in brings them back with their original date and basis. Not taxable.
- **Stablecoins** (USDT, USDC and similar) are treated as cash at $1.
- **Backtest:** daily returns remove that day's deposit, `(V_t − deposit_t) / V_(t−1) − 1`, so a DCA portfolio isn't credited with "growth" from new cash.

Data and samples: the sample portfolio uses made-up trades priced at real CoinGecko daily closes (bundled snapshot in `src/data/`, fetched 2026-11-27). The demo wallet is fictional. Figures are estimates, not tax advice.

## Related

The holdings CSV feeds **Heirloom** (Resume Project 2), a free offline crypto estate kit that helps a family find and claim what you hold.

## Roadmap

- [ ] Sepolia ERC-20 / escrow contract with Hardhat and wallet connect (option B)
- [ ] USD pricing for crypto-to-crypto trades from historical prices
- [ ] Per-country tax rules (UK share pooling, India flat 30% on VDA)
- [ ] Accounts and a database (Postgres + Prisma)
