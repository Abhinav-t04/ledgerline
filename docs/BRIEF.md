# Ledgerline: design brief (Resume Project 1)

Temporary name. Owner can rename later.

## One line

A crypto portfolio and tax workspace: import exchange CSVs and wallet history into one ledger, see FIFO gains, and test "what if" DCA strategies.

## Who it is for

| Audience | What they need to see |
| --- | --- |
| Recruiters / hiring managers | A real product, not a toy. Clear README, live demo, sample data in one click |
| Engineers reviewing the code | Pure, tested finance logic (FIFO lots), typed data model, clean API routes |
| A crypto user | "What did I make, what do I owe tax on, would DCA have been better?" |

## Scope (option A, decided)

| # | Feature | Notes |
| --- | --- | --- |
| 1 | CSV import | Coinbase, Binance trade history, Ledgerline generic template. Auto-detect by headers |
| 2 | Wallet explorer | Paste an Ethereum address. Balance, normal and ERC-20 transfers via Etherscan V2. Add to ledger as transfers |
| 3 | FIFO engine | Lots, partial sells, fees in basis and proceeds, income lots, own-wallet transfers are not taxable, short vs long term (365 days) |
| 4 | Overview dashboard | KPI tiles, cumulative realized PnL chart, holdings, disposals table, tax CSV export |
| 5 | Backtester | DCA vs lump sum on real CoinGecko daily prices. Final value, return, max drawdown, CAGR, volatility |

Out of scope for v1: accounts and a database (data stays in the browser), the Sepolia contract (option B), multi-chain.

## Design

| Decision | Choice | Why |
| --- | --- | --- |
| D-01 Design system | Kern v0.3 tokens, unchanged | Owner default for new projects |
| D-02 Accent | Lagoon | Volt green would be confused with "gain" green. Lagoon reads calm and financial |
| D-03 Gains / losses | Kern success / danger status colours, plus a sign (+/-) | Never colour alone |
| D-04 Theme | Light and dark equal, toggle in the sidebar | Kern rule |
| D-05 Layout | Seamless full-height app shell, thin left rail, no boxed hero | Astra Flow UI rules |
| D-06 Type | Bricolage Grotesque for figures and headings, Instrument Sans body, IBM Plex Mono for amounts and hashes | Kern type |
| D-07 Icons | Kern geometric line icons (inline SVG) | Own icon set |
| D-08 Shape | Kern cut on primary buttons and icon tiles only | Kern rule |
| D-09 Data | Browser storage (localStorage) with one-click sample data | No backend needed to demo |
| D-10 Prices | Live CoinGecko through a server route, falls back to a bundled 365-day snapshot | Demo always works |

## Screens

1. Overview: 4 KPI tiles, realized PnL line, holdings table, disposals table.
2. Import: drop zone, detected format, preview, add.
3. Wallet: address field, balance, token balances, transfers list, add to ledger.
4. Backtest: coin, amount, period, frequency; two-line chart; metrics side by side.
5. Ledger: every transaction, filter by source, remove.

## Not verified

- Tax rules differ by country. The app labels figures as estimates, not tax advice.
