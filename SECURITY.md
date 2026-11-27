# Security

Ledgerline handles people's trading history, so it is built to keep that data on their device and to be hard to misuse. This page describes what's protected, how, and what isn't.

## Reporting a problem

Please don't open a public issue for security problems. Email the maintainer (see the GitHub profile) with steps to reproduce. You'll get a reply within a week.

## Data model

| Data | Where it lives | Protection |
| --- | --- | --- |
| Trades, imports, holdings | The user's browser (localStorage) | Optional **encrypted vault** (below). Never sent to the server |
| CSV files | Read in the browser, never uploaded | Size (10 MB) and row (50,000) limits |
| Passphrase, vault key | Memory only | Key is non-extractable; cleared on lock |
| Coin tickers, dates, a wallet address | Sent to this app's API routes, which call CoinGecko, Etherscan or Frankfurter | Validated, rate-limited; no other data attached |
| Etherscan / CoinGecko API keys | Server environment variables | Never sent to the browser; never echoed in errors |

## Controls

### Encrypted vault (client side)
- Passphrase → PBKDF2-SHA256, **600,000** iterations, random 16-byte salt → AES-256-GCM key (`extractable: false`).
- Fresh 96-bit IV for every save; associated data binds each ciphertext to its role (`check` vs `data`) and version.
- A known-plaintext check tells a wrong passphrase apart from damaged data.
- Unicode passphrases are NFKC-normalised, so the same words typed on another keyboard still unlock.
- Auto-lock after 5/15/30/60 minutes of inactivity (or never); "Lock now" clears data from memory.
- Unlock back-off: after 3 failures, 2 s, 4 s, 8 s … up to 60 s between tries.
- No recovery by design: a forgotten passphrase means re-importing. The UI says so before enabling.

### Browser hardening
- **Nonce-based CSP per request** (`src/proxy.ts`): `script-src 'self' 'nonce-…' 'strict-dynamic'`, `object-src 'none'`, `base-uri 'none'`, `frame-ancestors 'none'`, `form-action 'self'`, `connect-src 'self'`. No third-party origins: fonts are self-hosted.
- Headers on every response (`next.config.ts`): HSTS (2 years, preload), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (camera, microphone, geolocation, payment, USB off), COOP and CORP `same-origin`. `X-Powered-By` removed.
- `style-src` allows inline styles (charts set style attributes). Styles can't run script; this is the one relaxation.

### API routes
- Every query is validated with **zod** schemas (`src/lib/schemas.ts`): coin ids, ISO dates in range, ticker lists capped at 50.
- **Rate limits** per IP and route (token bucket): prices 30/min, spot 60/min, history 40/min, fx 20/min, live wallet lookups 10/min.
- **Outbound allowlist** (`src/lib/net.ts`): HTTPS only, to `api.coingecko.com`, `api.etherscan.io`, `api.frankfurter.dev`; no credentials in URLs, no other ports, **redirects refused**, 8–10 s timeouts, 5 MB response cap. Blocks SSRF to internal addresses.
- Errors are generic; upstream messages are never passed through.

### Exports
- Every CSV export passes text through a **formula-injection guard** (CWE-1236): cells starting with `=`, `+`, `-`, `@`, tab or CR get a leading quote. Plain numbers, including negatives, are untouched.

### Supply chain and CI
- GitHub Actions on every push and pull request: typecheck, unit tests, production build, `npm audit --omit=dev --audit-level=high`, then Playwright browser tests (headers, CSP, vault, imports, exports).
- Dependabot for npm and Actions. Workflow token is read-only.

## Tests that prove it

| Control | Test |
| --- | --- |
| Vault round-trip, no plaintext at rest, non-extractable key, fresh IVs, wrong vs damaged, NFKC, back-off | `tests/vault.test.ts` |
| Outbound allowlist (incl. `169.254.169.254`, look-alike hosts, credentials, ports), rate limiter, input schemas | `tests/security.test.ts` |
| CSV formula guard | `tests/india.test.ts` |
| CSP with a fresh nonce per request, headers present, no `X-Powered-By` | `e2e/app.spec.ts` |
| Encrypt → reload → locked → wrong passphrase → unlock → lock; storage holds no readable trades | `e2e/app.spec.ts` |
| API rejects malformed input without echoing it | `e2e/app.spec.ts` |

## Known limits

- The vault protects data **at rest**. Malware or a malicious browser extension running while the vault is unlocked can read the page.
- Rate limits are per server instance (in memory). Behind several instances, use a shared store (e.g. Redis) instead.
- No external security audit yet.
- localStorage is per browser profile; clearing site data deletes the vault (export first).
