/**
 * Everything the Why page says, in one place so each claim sits next to its source.
 * Researched 28 Nov 2026. Figures are quoted as the sources state them; where sources disagree, both are shown.
 */
export const RESEARCHED_ON = "28 Nov 2026";

export interface Source { id: string; label: string; url: string }
export const SOURCES: Source[] = [
  { id: "mrfr", label: "Market Research Future: Crypto Tax Software Market", url: "https://www.marketresearchfuture.com/reports/crypto-tax-software-market-31400" },
  { id: "koinx-stats", label: "KoinX: Crypto tax software market statistics (cites the Coinbase and CoinTracker 2026 Crypto Tax Readiness Report)", url: "https://www.koinx.com/stats/crypto-tax-software-market-statistics" },
  { id: "bosson", label: "Bosson Research via MarketResearch.com: Global Crypto Tax Software Market 2025", url: "https://www.marketresearch.com/Bosson-Research-v4252/Global-Crypto-Tax-Software-Research-42153707" },
  { id: "rm", label: "ResearchAndMarkets: Crypto Tax Software Market Report", url: "https://www.researchandmarkets.com/reports/6103512/crypto-tax-software-market-report" },
  { id: "koinly-price", label: "CryptoSlate: Koinly review (plans and prices, Oct 2026)", url: "https://cryptoslate.com/crypto-tax-software/koinly-review/" },
  { id: "ct-vs-koinly", label: "CoinTracking: CoinTracking vs. Koinly (2026) (their own prices, June 2026)", url: "https://cointracking.info/blog/cointracking-vs-koinly" },
  { id: "itd", label: "Income Tax Department (India): Taxation of Virtual Digital Assets", url: "https://www.incometaxindia.gov.in/documents/20117/42998/Taxation-of-Virtual-Digital-Asset-VDA_2026-01-06_06-43-57_cfe04a_en.pdf/153706c8-7b5c-77d4-fc56-624c50ece1b0" },
  { id: "koinx-guide", label: "KoinX: Crypto Tax India guide (2026)", url: "https://www.koinx.com/in/crypto-tax-guide" },
  { id: "bt", label: "Business Today: Bull or bear market, taxman wants 30% (Aug 2025)", url: "https://www.businesstoday.in/personal-finance/tax/story/bull-or-bear-market-expert-says-taxman-wants-30-so-file-clean-file-smart-488572-2025-08-08" },
  { id: "kucoin-koinly", label: "KuCoin Learn: Koinly review 2026 (850+ integrations)", url: "https://www.kucoin.com/blog/zh-hant/ae-koinly-review" },
  { id: "cointracking-price", label: "CoinTracking: pricing page", url: "https://cointracking.info/pricing" },
  { id: "cointracker-price", label: "CryptoSlate: CoinTracker review (plans and prices)", url: "https://cryptoslate.com/crypto-tax-software/cointracker-review/" },
  { id: "coinledger-price", label: "Front Desk Review: CoinLedger pricing (read from coinledger.io, Sept 2026)", url: "https://frontdeskreview.com/software/crypto-tax-software/coinledger/" },
  { id: "zenledger-price", label: "CryptoSlate: ZenLedger review (plans and prices)", url: "https://cryptoslate.com/crypto-tax-software/zenledger-review/" },
  { id: "tokentax-price", label: "ComparEdge: TokenTax pricing (verified July 2026)", url: "https://comparedge.com/tools/tokentax/pricing" },
  { id: "tokentax-price2", label: "Bitbo: CoinLedger vs TokenTax (TokenTax Basic at $65)", url: "https://bitbo.io/tools/coinledger-vs-tokentax/" },
  { id: "koinx-in", label: "KoinX: Best crypto tax software in India, FY 2025-26 (the vendor's own page)", url: "https://www.koinx.com/in/library/best-crypto-tax-software-india" },
  { id: "koinx-vs-ct", label: "KoinX: KoinX vs CoinTracking (the vendor's own comparison)", url: "https://www.koinx.com/blog/koinx-vs-cointracking" },
  { id: "archive", label: "Internet Archive: Do you accept cryptocurrency?", url: "https://help.archive.org/help/do-you-accept-cryptocurrency/" },
  { id: "pg", label: "Protocol Guild docs: Donate", url: "https://protocol-guild.readthedocs.io/en/latest/03-donate.html" },
  { id: "blockscout", label: "Blockscout docs: REST API", url: "https://docs.blockscout.com/devs/apis/rest" },
];

export const PROBLEM = [
  { title: "Most people file with tools that were not built for crypto", body: "A 2026 survey of 3,000 US crypto users found 8% use a crypto-specific tax tool, 78% rely on general tax software and 52% use an accountant.", cite: "koinx-stats" },
  { title: "Knowing it is taxable is not the same as knowing the rules", body: "In the same survey 74% knew their activity was taxable, yet 61% were unaware of the specific new IRS rules for 2025.", cite: "koinx-stats" },
  { title: "In India the cost of a mistake is concrete", body: "Exchanges deduct 1% TDS on VDA sales, it shows in Form 26AS, and a return that ignores it can draw a mismatch notice. Business Today describes a case: a ₹7.6 lakh trade volume with ₹7,600 of TDS that was left off the return.", cite: "bt" },
];

export const MARKET_STATS = [
  { label: "Crypto tax software market, 2024", value: "$4.4B", note: "Market Research Future's estimate, projected at a 24.16% yearly growth rate through 2034.", cite: "mrfr" },
  { label: "Same market, a narrower definition", value: "$1.2B", note: "Bosson Research's 2024 estimate, growing 25% a year. Analysts define the market differently, so treat any single number as a range.", cite: "bosson" },
  { label: "Crypto-specific tool use (US survey)", value: "8%", note: "Most filers are still on spreadsheets, general tax software or an accountant. That gap is the opportunity.", cite: "koinx-stats" },
  { label: "Named competitors in one analyst report", value: "20", note: "Companies ResearchAndMarkets lists in this market, including KoinX, Koinly, CoinTracker, TaxBit, ZenLedger, CoinLedger, TokenTax, CoinTracking and others.", cite: "rm" },
];

export interface Competitor {
  name: string;
  model: string;
  price: string;
  priceCite?: string;
  strength: string;
  strengthCite?: string;
  gap: string;
}
export const COMPETITORS: Competitor[] = [
  { name: "Koinly", model: "Hosted account; connect exchanges and wallets", price: "Per tax year by transaction count: $49 (100), $99 (1,000), $199 (3,000). A paid plan is needed to download reports.", priceCite: "koinly-price", strength: "850+ exchanges, wallets and blockchains", strengthCite: "kucoin-koinly", gap: "Your data lives on their servers; you pay before you can export." },
  { name: "CoinLedger", model: "Hosted account", price: "Free portfolio tracking. Tax reports per tax year: $49 (100 transactions), $99 (1,000), $199 (3,000+).", priceCite: "coinledger-price", strength: "Unlimited free tracking; US-focused tax forms", gap: "Reports are pay-per-year; built around US filing." },
  { name: "CoinTracker", model: "Hosted account", price: "Free tier. Per tax year: $59 (100 transactions), $99 (250), $199 (1,000), $299 (2,500), $599 (10,000).", priceCite: "cointracker-price", strength: "Accountant access on paid plans, free transaction edits", gap: "Price climbs steeply with transaction count; cloud only." },
  { name: "CoinTracking", model: "Hosted account", price: "Free (portfolio view only). Starter $49 (200 transactions), Pro $169 (3,500). One plan covers every tax year.", priceCite: "cointracking-price", strength: "14 accounting methods and 25+ report types (per KoinX's comparison)", strengthCite: "koinx-vs-ct", gap: "The transaction allowance counts every year together; cloud only." },
  { name: "ZenLedger", model: "Hosted account", price: "Per tax year: Silver $49 (100 transactions), Gold $199, Platinum $399.", priceCite: "zenledger-price", strength: "DeFi, staking and NFT support; optional CPA filing", gap: "US-only at last review." },
  { name: "TokenTax", model: "Hosted account with CPA-assisted tiers", price: "Per tax year: Basic $49 to $65 (sources differ), Premium $199, VIP $3,499.", priceCite: "tokentax-price", strength: "Full filing by their team on the top tiers", gap: "Expensive at the top; no free tier." },
  { name: "KoinX", model: "Hosted account built for India", price: "From ₹115 per tax year for reports alone, rising with transaction count; bundles with ITR filing cost more (vendor's own figures).", priceCite: "koinx-in", strength: "States it offers Schedule VDA output, TDS reconciliation, Indian exchange integrations and ITR filing support (vendor claims)", strengthCite: "koinx-in", gap: "Hosted, so your trades sit on their servers. The closest direct competitor for India." },
  { name: "TaxBit", model: "Hosted; strongest in the enterprise segment", price: "[needs source] — no consumer price found", strength: "Enterprise and institutional use", gap: "Not aimed at individual investors." },
  { name: "Spreadsheet + CSV exports", model: "DIY", price: "Free", strength: "Total control", gap: "Manual lot matching is slow and easy to get wrong." },
  { name: "Ledgerline", model: "Runs in your browser; open code", price: "Free", strength: "Data stays on the device and can be encrypted. Four cost-basis methods side by side. Every sale shows exactly which purchases it used. India VDA mode.", gap: "Fewer integrations: CSV for Coinbase, Binance and a generic mapper, plus Ethereum wallets. No filing, no CA sign-off." },
];

export const DIFFERENT = [
  { icon: "lock", title: "Your trades never leave the device", body: "CSVs are parsed in the browser. Only coin names, dates and a wallet address you choose to look up are sent anywhere. The ledger can be encrypted with AES-256-GCM." },
  { icon: "layers", title: "Four methods, compared at once", body: "FIFO, LIFO, HIFO and average cost run on the same ledger, so you can see what the choice is worth before you commit to one." },
  { icon: "list", title: "Every sale is explained", body: "Each disposal lists the exact purchase lots it consumed, their cost and holding period. An accountant can audit it line by line." },
  { icon: "globe", title: "India rules built in", body: "Flat 30% on gains, losses as nil with no set-off, fees excluded from cost, a 1% TDS estimate, financial-year grouping, INR conversion and a Schedule VDA working file." },
  { icon: "wallet", title: "Real chain data, no key needed", body: "Look up any Ethereum address through Blockscout's public API. An Etherscan key is optional." },
  { icon: "shield", title: "Built like a product", body: "Strict CSP, validated inputs, rate limits, outbound allowlist, property-based tests on the maths, 0 known vulnerabilities at last audit." },
];

export const LIMITS = [
  "It is a calculator, not a filing service. It does not submit anything to a tax authority.",
  "It is not tax advice and has not been reviewed by a chartered accountant. Treat the output as a working file.",
  "Importers cover Coinbase, Binance and a generic column mapper. Indian exchange importers need real export samples first.",
  "Wallet lookups cover Ethereum mainnet. Other chains, DeFi positions and NFTs are not covered yet.",
  "A swap between two coins has to be entered as a sale plus a purchase; automatic swap detection is planned.",
];

export const FAQ: { q: string; a: string }[] = [
  { q: "Is this tax advice?", a: "No. Ledgerline does the arithmetic from the rules it knows and shows its working. Tax law depends on your situation and changes, so have a qualified accountant review anything you file." },
  { q: "Where is my data stored?", a: "In this browser's local storage on your device, optionally encrypted with a passphrase you choose. There is no account and no server database. Back up from Settings if you want a copy." },
  { q: "What does the app send over the internet?", a: "Coin names for prices, coin plus date for missing historical prices, date ranges for INR exchange rates, and a wallet address only when you look one up. Never your trades, amounts, CSV files or passphrase. Settings lists this too." },
  { q: "What is the difference between FIFO, LIFO, HIFO and average cost?", a: "They decide which purchase a sale is matched against. FIFO uses the oldest first, LIFO the newest first, HIFO the most expensive first (usually the lowest gain) and average cost blends all purchases into one price. Which ones are allowed depends on your country, so check before you pick." },
  { q: "Why are my numbers different from another tool?", a: "Usually the method (FIFO vs average), how fees are treated, how transfers between your own wallets are matched, or a missing price. Open a sale on the Overview page to see the exact lots it used, then compare with the other tool's report." },
  { q: "How does India mode work?", a: "It follows the VDA rules: gains are taxed at a flat 30% plus cess, only the cost of acquisition is deductible (fees are excluded), losses are reported as nil and cannot be set off, and an estimated 1% TDS on sale value is shown. Amounts are in INR using ECB reference rates on each transaction date, grouped by financial year (April to March)." },
  { q: "Why does a loss show as nil in India mode?", a: "Section 115BBH does not allow VDA losses to be set off against other income or other VDA gains, or carried forward. Each transfer is computed on its own, so a loss on one sale does not reduce the gain on another." },
  { q: "Is the 1% TDS figure exact?", a: "It is an estimate: 1% of sale value above the threshold. What was actually deducted appears in your Form 26AS, and that is the number to claim. Use the estimate to sanity-check it." },
  { q: "Is a wallet address private?", a: "Addresses are public on the blockchain, but looking one up links it to your IP address at the data provider. If that matters to you, use a VPN or skip the lookup and import a CSV instead." },
  { q: "Which exchanges can I import?", a: "Coinbase and Binance CSV exports, and any other file through the column mapper where you tell the app which column is the date, asset, amount and so on. The guided tool walks you through it." },
  { q: "What if a price is missing?", a: "The app can look up the historical price for that coin and date and marks the row as filled in. Anything it cannot find stays flagged so you can add it by hand." },
  { q: "Why are transfers between my own wallets not taxed?", a: "Moving coins between wallets you own is not a sale. The coins keep their original cost and purchase date. Ledgerline parks the lots on the way out and restores them on the way in." },
  { q: "What happens if I forget my passphrase?", a: "The data cannot be recovered. The key is made from the passphrase and is never stored. That is the point of the vault. Keep a backup file as well." },
  { q: "Does it work offline?", a: "The calculations do. Live prices, INR rates and wallet lookups need the internet and fall back to a bundled snapshot of prices and rates when they cannot connect." },
  { q: "How do I use live data with my own keys?", a: "It works without any keys. If you want higher limits, copy .env.example to .env.local, add a free Etherscan key and/or a CoinGecko demo key, then restart. Settings has a Test connection button for each source." },
  { q: "Can an accountant use it for clients?", a: "Yes as a working tool: each client's data stays in a separate browser profile, and every number traces to the lots behind it. It is not a substitute for professional review." },
];
