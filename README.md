# Ledgerline

**Private crypto gains and tax workspace.** Import exchange CSVs and wallet history into one ledger, see gains under FIFO, LIFO, HIFO or average cost with a full lot-by-lot audit trail, get India VDA tax figures and a Schedule VDA sheet, and backtest DCA vs lump sum. Your trades stay in your browser, encrypted if you want.

`v1.2.0` · 64 unit tests + 8 browser tests · CI · see [CHANGELOG](CHANGELOG.md) and [SECURITY](SECURITY.md)

| First screen | India mode |
| --- | --- |
| ![Hero](docs/screens/hero-dark.png) | ![India](docs/screens/india-dark.png) |
| **Lot flow** | **Backtest race** |
| ![Lot flow](docs/screens/lotflow-dark.png) | ![Backtest](docs/screens/backtest-playing.png) |

## Features

| Area | What it does |
| --- | --- |
| **Import** | Coinbase and Binance recognised automatically; **any other CSV through a column mapper** (guesses columns and buy/sell words). Duplicates skipped. **Undo any import** in one click. Files never leave the browser |
| **Wallet** | Etherscan V2: ETH balance, normal and ERC-20 transfers, token balances; BigInt maths. Demo wallet without a key |
| **Accounting** | **FIFO, LIFO, HIFO, average cost**, switchable instantly, with a side-by-side comparison. Fees tracked apart from cost. Own-wallet transfers keep the original date and basis |
| **Audit trail** | Click any sale to see exactly which lots it used, each with its own cost, holding period and gain |
| **India** | INR at European Central Bank reference rates on each date. s.115BBH applied per transfer: only cost of acquisition deducted, **losses reported as nil and not set off**, tax at 30%, 1% TDS estimate, financial-year picker, **Schedule VDA working CSV** |
| **Prices** | Live prices with a real bundled snapshot fallback; **fills missing prices** for crypto-to-crypto trades from CoinGecko daily closes, marked as filled |
| **Backtest** | DCA vs lump sum on real daily closes, with fees: final value, return, CAGR, worst point vs money in |
| **Interaction** | Animated hero, rolling numbers, **lot-flow diagram**, **backtest race** with play and scrub, **command palette** (Ctrl/Cmd+K), **toasts with Undo**, sliding indicators, sparklines, circular theme reveal. All respect reduced motion. See [docs/MOTION.md](docs/MOTION.md) |
| **Security** | Encrypted vault (PBKDF2 600k → AES-256-GCM, auto-lock), nonce CSP, strict headers, validated and rate-limited APIs, SSRF-safe outbound allowlist, CSV formula-injection guard. Details in [SECURITY.md](SECURITY.md) |

## Run it

**Windows, one click:** double-click `run-local.cmd`. It installs on first run, builds, starts on http://localhost:3000 and opens your browser.

```bash
npm install
cp .env.example .env.local      # optional: ETHERSCAN_API_KEY, COINGECKO_API_KEY
npm run dev                     # http://localhost:3000
npm test                        # 64 unit + property tests
npm run build && npm run test:e2e   # 8 browser tests (installs nothing if PW_CHROMIUM_PATH points at Chrome)
```

Click **Load sample portfolio**, or drop a file from `samples/` on the Import page. Turn on **India** and **encryption** in Settings.

## How the numbers work

- **Methods:** FIFO/LIFO/HIFO pick which lots a sale consumes; average cost uses the pool's average and keeps the remaining units at that average. The total cost is identical under every method; only its split between sales and holdings changes (checked by property tests on hundreds of random ledgers).
- **Fees:** added to cost and subtracted from proceeds in standard mode; excluded in India mode, where only the cost of acquisition is deductible.
- **India FX:** cost converted at the rate on the buy date, sale value at the rate on the sale date (ECB reference rate, or the last one before a weekend or holiday).
- **Backtest:** daily returns remove that day's deposit, so DCA isn't credited with "growth" from new cash.

Sample trades are made up; prices and FX are real (bundled snapshots in `src/data/`, fetched 2026-11-27). Estimates, not tax advice.

## Architecture

```
src/lib/fifo.ts        Cost-basis engine: 4 methods, lot matches, pure
src/lib/india.ts       s.115BBH report, Schedule VDA sheet
src/lib/fx.ts          USD→INR reference rates lookup
src/lib/csv.ts         Exchange detection, column mapper, formula-safe exports
src/lib/pricing.ts     Missing-price detection and filling
src/lib/vault.ts       Encrypted vault (Web Crypto)
src/lib/net.ts         Outbound allowlist, rate limiter
src/lib/schemas.ts     zod schemas for every API route
src/proxy.ts           Per-request nonce CSP
src/app/api/*          prices, spot, history, fx, wallet (server-side keys)
tests/  e2e/           Vitest + fast-check, Playwright
```

## Docs

[ROADMAP-v1.1](docs/ROADMAP-v1.1.md) (15 ideas, scored) · [PRODUCT](docs/PRODUCT.md) (positioning) · [TALKING-POINTS](docs/TALKING-POINTS.md) (demo and interviews) · [SECURITY](SECURITY.md)

## Related

Exports a holdings CSV that **Heirloom** (Resume Project 2), an offline crypto estate kit, can import.
