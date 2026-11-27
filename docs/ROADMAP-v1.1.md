# Ledgerline v1.1 plan: 15 ideas, scored

Scored with Astra Flow's rules: build what makes it a product, never break what works, no invented content (only formats and rules with a source), security never weakened, verify before done.

**Score** = Value ×3 + Trust/security ×2 + Ease ×1 − Risk ×2. Each scale 1–5 (Risk 0–3: chance of breaking working code or needing unsourced facts).

| # | Idea | Value | Trust | Ease | Risk | Score | Decision |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | **Security hardening:** strict nonce CSP, full header set, validated and rate-limited APIs, outbound host allowlist, CSV formula-injection guard, import limits | 4 | 5 | 3 | 0 | **25** | Build |
| 2 | **Encrypted vault:** ledger encrypted at rest with a passphrase (PBKDF2 → AES-GCM), auto-lock, non-extractable key | 4 | 5 | 3 | 1 | **23** | Build |
| 3 | **India tax mode:** INR base via ECB rates, Sec 115BBH (30% + 4% cess, no loss set-off, losses reported as nil), 194S 1% TDS estimate, Schedule VDA CSV | 5 | 3 | 2 | 1 | **21** | Build |
| 4 | **Cost-basis methods:** FIFO, LIFO, HIFO, average cost, side-by-side comparison | 5 | 2 | 3 | 1 | **20** | Build |
| 5 | **Lot-level audit trail:** every sale shows exactly which lots it used | 4 | 4 | 3 | 0 | **23** | Build |
| 6 | **Column mapper + import batches with undo:** any CSV via a mapping screen; remove a whole import in one click | 4 | 3 | 3 | 0 | **21** | Build |
| 7 | **Historical USD pricing** for crypto-to-crypto trades and wallet transfers (CoinGecko daily closes) | 4 | 3 | 3 | 1 | **19** | Build |
| 8 | **CI + property-based tests:** GitHub Actions (typecheck, tests, build, audit), fast-check invariants for the tax engine, Playwright smoke test | 3 | 5 | 4 | 0 | **23** | Build |
| 9 | Accounts and server database (auth, Postgres, sync) | 4 | 2 | 1 | 2 | 13 | Later: local-first + encrypted vault is the v1.1 stance |
| 10 | CA-ready PDF tax report | 4 | 2 | 3 | 0 | 19 | Next (v1.2) |
| 11 | Tax-loss harvesting suggestions | 3 | 1 | 3 | 2 | 10 | Skip for India (losses can't offset); revisit for other countries |
| 12 | Indian exchange importers (WazirX, CoinDCX, CoinSwitch) with fixed formats | 4 | 2 | 3 | 3 | 11 | Covered by #6 until real export files are available |
| 13 | Multi-chain wallets (Polygon, Arbitrum, BSC) | 3 | 1 | 3 | 1 | 12 | v1.2 |
| 14 | Installable PWA, offline | 2 | 2 | 3 | 1 | 9 | Later |
| 15 | Sepolia contract dApp (option B) | 2 | 1 | 2 | 1 | 8 | Off product theme |

## Picked for v1.1 (8)

1 Security hardening · 2 Encrypted vault · 5 Audit trail · 8 CI + property tests · 3 India tax mode · 6 Column mapper + batches · 4 Cost-basis methods · 7 Historical pricing

## Sources for the tax rules used

- Section 115BBH: no set-off of VDA loss against any income, and no carry-forward: [Income Tax Department](https://www.incometaxindia.gov.in/hi/w/section-115bbh-3)
- Loss on one VDA can't offset another VDA's gain: [Income Tax Department, set-off of losses](https://www.incometaxindia.gov.in/documents/20117/42998/Set-off-and-carry-forward-of-losses_2026-05-27_12-13-23_131dc8_en.pdf/6713bef0-2a75-75f8-a539-2b2aa9a128d7)
- Schedule VDA: a loss is reported as nil; positive amounts are totalled: [Income Tax Department, Schedule VDA](https://www.incometaxindia.gov.in/w/schedule_vda)
- Only cost of acquisition is deductible (fees are not): [TaxGuru](https://taxguru.in/?p=1057274)
- USD/INR: European Central Bank reference rates via [Frankfurter](https://frankfurter.dev)
