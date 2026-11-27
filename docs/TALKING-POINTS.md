# Ledgerline: talking points

For interviews, recruiters and anyone you demo it to.

## Pitch

**One line:** Ledgerline puts every crypto trade, from exchange CSVs and wallets, into one ledger and shows what you actually made, using FIFO.

**30 seconds:** Crypto users trade on several exchanges and move coins between wallets, so nobody knows their real gain. Ledgerline imports Coinbase and Binance exports and Ethereum wallet history, matches every sale to the coins bought first, splits short and long term, and exports a tax CSV. A backtester answers "would DCA have done better?" on real daily prices.

## 3-minute demo

1. Overview empty state, then **Load sample portfolio**. Read the four tiles (realized, unrealized, value, income and fees).
2. Point at the gain chart and the disposals table: each sale shows its cost basis and holding days.
3. **Import CSV:** drop `samples/coinbase-example.csv`. Show the detected format, the skipped USD row and why.
4. **Wallet:** try the demo wallet; add its transfers; explain they're own-wallet moves, not sales.
5. **Backtest:** Bitcoin, weekly, 1 year. DCA vs lump sum, and "worst point vs money in".
6. **Export:** tax CSV and holdings CSV (the holdings file feeds Heirloom, Project 2).

## Technical talking points

- **FIFO engine is a pure function** with 9 focused tests: partial lots, fees in basis and proceeds, oversells, own-wallet transfers that keep the original date and basis, same-instant ordering.
- **Normalizing messy inputs:** Coinbase puts text above the header; Binance packs `0.5BTC` in one cell and has crypto-to-crypto pairs that need two legs.
- **BigInt for wei** so 18-decimal amounts don't lose precision.
- **Backtest correctness:** returns remove each day's deposit (time-weighted), otherwise DCA looks like it "grows" every time cash goes in. I found that bug through the metrics, not the chart.
- **API keys stay server-side** in Next.js route handlers; live prices fall back to a bundled real snapshot so the demo always works.
- **Design:** my own Kern design system; chart colours checked for colour blindness in light and dark.

## Numbers

29 unit tests · 3 CSV formats · 5 screens · light and dark · mobile.

## Honest limits

Tax rules are US-style short/long term by default; India's flat 30% and other countries are on the roadmap. Crypto-to-crypto trades need a USD price lookup. No accounts or database yet; data stays in the browser.
