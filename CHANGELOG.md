# Changelog

## 1.4.1

- **Kern tokens everywhere.** The stylesheet no longer holds loose pixel, colour, shadow or layer values: spacing, type sizes, control heights, radii, scrims, shadows, focus rings, widths and z-index layers all come from Kern or from a small project token block built on it. Breakpoints and 1px hairlines are the only literals left, because CSS cannot read variables there.
- **No inline styles** except values that are computed at run time (the tour spotlight position, bar widths, skeleton sizes, entrance delays, the lot-flow origin). Everything else moved to token-based classes.
- Chart colour fallback now uses the theme variables instead of copied hex values.

## 1.4.0

- **Guided tour** that points at every number, column and button and says what it does. It runs by itself the first time you open each page (the app frame first), and can be replayed from **Help and tour** in the menu, the `?` key or the command palette. Options: tour this page, walk through the whole app, explore with sample data, reset what has been shown.
- **Opening animation plays once.** After the first visit the hero, rising tiles, rolling numbers and page fades are skipped; actions you take (changing a method, opening a sale) still animate. Reset from Help and tour.
- **Logo goes home**: the Ledgerline logo returns to the Overview, and scrolls to the top when you are already there.
- **Layout for any screen**: content centres and widens on large monitors, the menu fits short laptop screens, big amounts scale instead of being cut off, headings scale with the screen, touch targets grow on touch screens, and the icon-only menu on small screens keeps its names for screen readers.
- Removed TaxBit from the competitor table (no public consumer price to cite).

## 1.3.0

- **Why page** with the problem, sourced market figures, a competitor table (sourced prices; TaxBit removed, no public consumer price), what is different, honest limits, a 15-question FAQ and a numbered source list.
- **Guided tool**: six steps from choosing the country to exporting files, with live data checks and a side-by-side method comparison.
- **Live wallet data without a key**: Blockscout public API is the default provider; Etherscan is used when a key is set (`WALLET_PROVIDER`).
- **Real public wallets** on the wallet page (Internet Archive, Protocol Guild, Qubes OS, Ethereum Foundation), each linked to the page where the organisation publishes the address.
- **Settings rebuilt**: every change confirms with a toast; data-sources panel with a Test connection button per source; backup, restore (validated, undoable) and erase.
- `/api/status` reports which sources are configured (booleans only).
- 8 new tests (provider choice, Blockscout mapping, public wallets, backup file).

## 1.2.0 (2026-11-27)

Interaction and motion layer. Details: [docs/MOTION.md](docs/MOTION.md).

- Animated hero on the empty state: exchange files and a wallet flow into the ledger and out as answers
- Rolling numbers on every headline figure (method, currency and year switches)
- Lot-flow diagram in each sale: lots flow into the sale, sized by units, coloured and signed by gain
- Backtest race: play, pause and scrub DCA vs lump sum day by day
- Command palette (Ctrl/Cmd+K) for pages, methods, tax rules, theme, lock and sample data
- Toasts with Undo for imports, removals, clears and price fills (replaces confirm dialogs)
- Segmented controls and nav with sliding indicators; page-enter transitions; skeleton loaders
- Circular theme reveal (View Transitions API)
- 90-day sparklines for holdings
- Everything respects reduced motion. Fixed: palette kept stale search text on quick reopen (found by a new browser test)
- 8 Playwright tests (was 6)

## 1.1.0 (2026-11-27)

Security layer, India tax mode and accounting depth. Plan and scoring: [docs/ROADMAP-v1.1.md](docs/ROADMAP-v1.1.md).

**Security**
- Encrypted vault: PBKDF2-SHA256 (600k) → AES-256-GCM, non-extractable key, auto-lock, lock now, unlock back-off, change or remove passphrase
- Per-request nonce CSP with `strict-dynamic`; HSTS, frame, referrer, permissions, COOP/CORP headers; self-hosted fonts (no third-party origins)
- API: zod validation, per-IP rate limits, HTTPS outbound allowlist with no redirects, timeouts and size caps, generic errors
- CSV formula-injection guard on every export; import size and row limits
- SECURITY.md with the threat model and the tests behind each control

**Accounting**
- Cost-basis methods: FIFO, LIFO, HIFO, average cost, plus a side-by-side comparison
- Lot-level audit trail: each sale shows which lots it used, with per-lot holding period and gain; mixed-term sales split correctly
- Fees tracked separately from cost and proceeds

**India**
- India mode: INR at ECB reference rates on each transaction's date; s.115BBH applied per transfer (fees not deductible, losses as nil, no set-off); tax at 30%; 1% TDS estimate; financial-year selector; Schedule VDA working CSV

**Import**
- Column mapper for any CSV layout, with guessed columns and type values
- Import history with one-click undo per file
- Fill missing USD prices (crypto-to-crypto trades) from CoinGecko daily closes, marked as filled

**Quality**
- 64 unit tests including property-based invariants (fast-check) across all four methods; 6 Playwright browser tests
- GitHub Actions CI and Dependabot

## 1.0.0 (2026-11-27)

First complete release: CSV import (Coinbase, Binance, template), Etherscan wallet explorer, FIFO engine, overview with tax and holdings export, DCA vs lump-sum backtester. Kern design system. 29 unit tests.
