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

## v1.1 talking points (security and depth)

- **Encrypted vault:** PBKDF2 600k → AES-256-GCM with a non-extractable key; separate check ciphertext so a wrong passphrase and corrupted data give different messages; NFKC normalisation; auto-lock; exponential back-off.
- **Nonce CSP with strict-dynamic** generated per request in Next 16's proxy; self-hosted fonts so there are zero third-party origins. A browser test asserts the nonce changes every request.
- **SSRF-safe outbound fetch:** HTTPS allowlist, no redirects, no credentials or odd ports, timeouts, size caps. Tested against `169.254.169.254` and look-alike hosts.
- **Property-based tests found a real bug:** average-cost left the remaining lots at their old prices after a sale. The invariant "total cost is the same under every method" caught it.
- **India correctness:** s.115BBH per transfer, fees excluded, losses as nil; cost converted at the buy-date rate and sale value at the sale-date rate. Rules cited to the Income Tax Department.
- **CSV formula injection** (CWE-1236) neutralised on every export, without breaking negative numbers.

## Numbers

64 unit tests (incl. property-based) · 6 browser tests · CI on every push · 4 cost-basis methods · any CSV layout · light and dark · mobile.

## Honest limits

Surcharge and cess aren't computed (they depend on total income). Rate limits are per server instance. No accounts or sync yet; data stays in the browser by design. No external security audit.
