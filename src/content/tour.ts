/**
 * Guided tour content. One tour per page, plus a short tour of the app frame (menu, search, help).
 * Targets are CSS selectors (mostly data-tour attributes). A step whose target is not on screen is skipped,
 * so the same list works whether or not data is loaded, or India rules are on.
 * Bodies use plain words; a new line starts a new line in the card.
 */
export interface TourStep {
  /** CSS selector of the thing to point at. No target: a centred card. */
  target?: string;
  title: string;
  body: string;
  /** Wait this long (ms) for the target to appear before skipping. Default 400. */
  wait?: number;
  /** Skip this step when this selector IS on the page (used for fallback text steps). */
  unless?: string;
}

export interface TourDef {
  id: string;
  name: string;
  steps: TourStep[];
}

/** Pages in the order the full walkthrough visits them */
export const WALK_ORDER = ["/", "/import", "/wallet", "/backtest", "/ledger", "/guide", "/why", "/settings"] as const;

const nav = (href: string, title: string, body: string): TourStep => ({ target: `[data-tour="nav${href}"]`, title, body });

export const SHELL_TOUR: TourDef = {
  id: "shell",
  name: "The app frame",
  steps: [
    { title: "Welcome to Ledgerline", body: "A private place to see what your crypto trades really made.\nThis short tour points at every control. You can leave it any time with Esc, and replay it later from Help and tour." },
    { target: '[data-tour="brand"]', title: "Ledgerline logo", body: "Click it any time to go back to the Overview. If you are already there, it scrolls to the top." },
    { target: '[data-tour="nav"]', title: "Main menu", body: "Eight pages. Each one has its own short tour the first time you open it." },
    nav("/", "Overview", "Your totals: realized and unrealized gain, holdings, and every sale with the purchases it used."),
    nav("/import", "Import", "Bring in an exchange CSV file. Coinbase and Binance are recognised; any other file you map yourself."),
    nav("/wallet", "Wallet", "Look up an Ethereum address with live chain data and add its transfers to your ledger."),
    nav("/backtest", "Backtest", "Compare buying everything on day one against buying a little at a time, on real daily prices."),
    nav("/ledger", "Ledger", "Every transaction in one table. Search, fix missing prices, undo an import or remove a row."),
    nav("/guide", "Guided tool", "Six steps from an exchange file to a tax-ready export, with checks along the way."),
    nav("/why", "Why Ledgerline", "The problem, the market, the competitors with sourced prices, and the FAQ."),
    nav("/settings", "Settings", "Cost-basis method, country rules, currency, encryption, data sources and backups."),
    { target: '[data-tour="palette"]', title: "Search and commands", body: "Press Ctrl K (Cmd K on a Mac) to jump to any page or run an action: switch method, load the sample, toggle the theme." },
    { target: '[data-tour="count"]', title: "What is loaded", body: "How many transactions are in the ledger, and which method or country rules are active (FIFO, LIFO, HIFO, AVG or India)." },
    { target: '[data-tour="lock"]', title: "Lock now", body: "Only shown when encryption is on. It clears your data from memory straight away; the passphrase brings it back." },
    { target: '[data-tour="help"]', title: "Help and tour", body: "Replay the tour of the page you are on, walk through the whole app again, or open the guided tool." },
    { target: '[data-tour="theme"]', title: "Light or dark theme", body: "Switches the colours. Your choice is remembered on this device." },
  ],
};

const OVERVIEW_EMPTY: TourDef = {
  id: "/:empty",
  name: "Overview (empty ledger)",
  steps: [
    { target: ".hero-grid", title: "Your Overview", body: "It is empty because no trades are loaded yet. Once they are, this page fills with totals, charts and every sale." },
    { target: '[data-tour="hero-sample"]', title: "Load sample portfolio", body: "Fills the ledger with made-up trades so you can explore every page. Only the sample is replaced if you load it again; your own trades stay." },
    { target: '[data-tour="hero-import"]', title: "Import a CSV", body: "Goes to the importer for your own exchange files." },
    { target: '[data-tour="hero-guide"]', title: "Guided tool", body: "A six-step walk from your first file to a tax-ready export." },
    { target: '[data-tour="hero-why"]', title: "Why this exists", body: "The research behind Ledgerline: the problem, the market, competitors, and honest limits." },
    { target: '[data-tour="hero-features"]', title: "Three promises", body: "Encrypted: an optional AES-256 vault on your device.\nExplained: every sale is traced back to the purchases it used.\nIndia-ready: section 115BBH rules and a Schedule VDA export." },
    { target: ".heroflow", title: "How it works", body: "Exchange files and a wallet flow into one ledger. Out come realized gain, a Schedule VDA sheet and a lot trail per sale." },
  ],
};

const OVERVIEW_DATA: TourDef = {
  id: "/:data",
  name: "Overview",
  steps: [
    { target: '[data-tour="head"]', title: "Overview", body: "Every number here recalculates when you change the method or the country rules. All figures are estimates, not tax advice." },
    { target: '[aria-label="Cost-basis method"]', title: "Cost-basis method", body: "Which purchase a sale is matched against.\nFIFO: oldest first. LIFO: newest first. HIFO: most expensive first. Avg: one average price.\nThe total cost is the same; the method moves it between this year's sales and what you still hold." },
    { target: '[data-tour="compare"]', title: "Compare methods", body: "Shows your realized gain under all four methods side by side, so you can see how much the choice matters. Which methods are allowed depends on your country." },
    { target: '[data-tour="gains-csv"]', title: "Gains CSV", body: "Downloads every sale with its proceeds, cost, gain and holding period. Hand it to your accountant." },
    { target: '[data-tour="stat-realized"]', title: "Realized gain", body: "Profit or loss locked in by selling. Under standard rules the line below splits it into short term (held 365 days or less) and long term (more than 365). In INR it shows the number of sales." },
    { target: '[data-tour="stat-unrealized"]', title: "Unrealized gain", body: "Paper profit on coins you still hold: their value now minus what you paid. The line below gives the percentage on cost. Not taxed until you sell." },
    { target: '[data-tour="stat-value"]', title: "Holdings value", body: "What the coins you hold are worth now. The line below says whether prices are live (CoinGecko) or a bundled snapshot." },
    { target: '[data-tour="stat-income"]', title: "Income and fees", body: "The big number is income received (such as staking rewards), valued when it arrived. The line below is the total fees you paid." },
    { target: '[data-tour="india"]', title: "India VDA tax", body: "Shown when India rules are on. Section 115BBH taxes each gain at 30% and counts every loss as nil, so losses cannot reduce other gains." },
    { target: '[data-tour="india"] [aria-label="Financial year"]', title: "Financial year", body: "Pick the Indian financial year (April to March) to report." },
    { target: '[data-tour="india"] .grid > .stat:nth-child(1)', title: "Taxable income", body: "The sum of gains only. Fees are not deducted; only the cost of acquisition is." },
    { target: '[data-tour="india"] .grid > .stat:nth-child(2)', title: "Tax at 30%", body: "Thirty percent of the taxable income. Surcharge and cess are extra where they apply." },
    { target: '[data-tour="india"] .grid > .stat:nth-child(3)', title: "Losses not allowed", body: "The total of losses that the law treats as nil. The line below shows the net result for information." },
    { target: '[data-tour="india"] .grid > .stat:nth-child(4)', title: "1% TDS estimate", body: "An estimate of the tax deducted at source on sales. Compare it with Form 26AS for the real figure." },
    { target: '[data-tour="india-csv"]', title: "Schedule VDA CSV", body: "One row per transfer, following the Schedule VDA columns: date acquired, date transferred, cost of acquisition, consideration received and income, in rupees." },
    { target: '[data-tour="warnings"]', title: "Items that need a look", body: "Ledgerline lists anything that makes a number unreliable: a sale with no price, a sale larger than your holdings, a transfer with unknown cost. Fix them on the Ledger page." },
    { target: '[data-tour="chart"]', title: "Realized gain over time", body: "Your running total of realized gain, one point per day with sales. Move over the line to read a date and value." },
    { target: '[data-tour="allocation"]', title: "Allocation", body: "Each coin's share of today's holdings value. A coin with no price shows \"no price\" and is left out of the shares." },
    { target: '[data-tour="holdings"]', title: "Holdings", body: "Everything you still own, one row per coin." },
    { target: '[data-tour="holdings"] thead th:nth-child(1)', title: "Asset", body: "The coin's ticker." },
    { target: '[data-tour="holdings"] thead th:nth-child(2)', title: "Amount", body: "How many units you hold now, across all open purchases." },
    { target: '[data-tour="holdings"] thead th:nth-child(3)', title: "Avg cost", body: "The average price you paid per unit for what is left." },
    { target: '[data-tour="holdings"] thead th:nth-child(4)', title: "Price", body: "The latest price per unit." },
    { target: '[data-tour="holdings"] thead th:nth-child(5)', title: "Value", body: "Amount multiplied by price." },
    { target: '[data-tour="holdings"] thead th:nth-child(6)', title: "Unrealized", body: "Value minus the cost of those units. Green is a gain, red is a loss." },
    { target: '[data-tour="holdings"] thead th:nth-child(7)', title: "90 days", body: "A tiny chart of the last 90 days of price. Green if the price rose over the period, red if it fell." },
    { target: '[data-tour="export-holdings"]', title: "Export holdings", body: "Downloads this table as a CSV file." },
    { target: '[data-tour="sales"]', title: "Sales", body: "Every sale, newest first. Click a date to open its lot trail." },
    { target: '[data-tour="sales"] .row-btn', title: "Lot trail", body: "Opens a diagram and table of exactly which purchases this sale used, how much gain each carried, and how long each was held. \"No matching buy\" means you sold more than your records show." },
    { target: '[data-tour="sales"] thead th:nth-child(3)', title: "Amount", body: "How many units were sold." },
    { target: '[data-tour="sales"] thead th:nth-child(4)', title: "Proceeds", body: "What the sale brought in, after the fee." },
    { target: '[data-tour="sales"] thead th:nth-child(5)', title: "Cost basis", body: "What those units cost you, chosen by your method. Fees paid on buying are part of the cost." },
    { target: '[data-tour="sales"] thead th:nth-child(6)', title: "Gain", body: "Proceeds minus cost basis." },
    { target: '[data-tour="sales"] thead th:nth-child(7)', title: "Term", body: "Short, Long or Mixed, with the days held. Long means more than 365 days. Mixed means the sale used both short and long purchases." },
  ],
};

const IMPORT: TourDef = {
  id: "/import",
  name: "Import",
  steps: [
    { target: '[data-tour="head"]', title: "Import", body: "Files are read in your browser and never uploaded. Every import can be undone from the Ledger page." },
    { target: '[data-tour="template"]', title: "Template", body: "Downloads a blank CSV with the columns Ledgerline understands. Fill it in if your exchange has no export." },
    { target: ".drop", title: "Drop zone", body: "Drop a CSV here or click to choose one. Coinbase and Binance files are recognised on their own. Any other file shows a column mapper." },
    { target: '[data-tour="mapping"]', title: "Column mapper", body: "Shown for files Ledgerline does not know.\nDate, Coin and Amount are required.\nPrice in USD, Fee in USD and Note are optional.\n\"Type comes from\" says which column holds buy, sell and so on, or that every row is the same type.\nThe table below shows the first rows so you can check your choices." },
    { target: '[data-tour="preview"]', title: "Preview", body: "Shows what Ledgerline understood from the file, plus any rows it skipped and why. Nothing is saved yet." },
    { target: '[data-tour="commit"]', title: "Add to ledger", body: "Adds the rows. Rows already in the ledger are skipped and counted, so importing the same file twice is safe." },
  ],
};

const WALLET: TourDef = {
  id: "/wallet",
  name: "Wallet explorer",
  steps: [
    { target: '[data-tour="head"]', title: "Wallet explorer", body: "Look up any Ethereum address with live chain data. It works without an API key. Only the address is sent, never your trades." },
    { target: "#addr", title: "Address", body: "Paste an Ethereum address starting with 0x." },
    { target: '[data-tour="lookup-form"] .btn-primary', title: "Look up", body: "Fetches the balance, token balances and recent transfers for that address." },
    { target: '[data-tour="demo"]', title: "Try demo wallet", body: "Loads a made-up wallet so you can see the page without a real address." },
    { target: '[data-tour="public"]', title: "Real public wallets", body: "Donation addresses that organisations publish themselves. They are public by design, so they are a safe live test. Each card links to the page where the address is published." },
    { target: '[data-tour="public"] .pw .btn', title: "Look up", body: "Runs a live lookup on that organisation's address." },
    { unless: '[data-tour="w-address"]', title: "After a lookup", body: "Four tiles show the address, ETH balance, number of tokens and number of transfers.\nA transfers table lists each move with its date, direction, coin, amount, counterparty and a link to the transaction.\nA token list shows balances, and a button adds the transfers to your ledger." },
    { target: '[data-tour="w-address"]', title: "Address", body: "The address, shortened. The line below says which data provider answered." },
    { target: '[data-tour="w-eth"]', title: "ETH balance", body: "How much ether the address holds, with its approximate value in US dollars." },
    { target: '[data-tour="w-tokens"]', title: "Tokens", body: "How many different tokens appeared in the history, and the stablecoin total if any." },
    { target: '[data-tour="w-transfers"]', title: "Transfers", body: "How many transfers were loaded. Only the latest 200 of each kind are fetched." },
    { target: '[data-tour="transfers"] thead th:nth-child(2)', title: "Direction", body: "In: received. Out: sent. Self: moved between the address and itself." },
    { target: '[data-tour="transfers"] thead th:nth-child(5)', title: "Counterparty", body: "The other side of the transfer, shortened." },
    { target: '[data-tour="transfers"] thead th:nth-child(6)', title: "Tx", body: "The transaction hash. It links to a block explorer for the real address." },
    { target: '[data-tour="add-wallet"]', title: "Add to ledger", body: "Adds these moves as transfers between your own wallets, which are not taxable on their own. An Undo button appears afterwards." },
    { target: '[data-tour="tokens"]', title: "Token balances", body: "Balances are summed from transfer history, so airdrops or rebasing tokens can differ from the chain. Unknown tokens, usually spam, are hidden until you ask for them and are never added to the ledger." },
  ],
};

const BACKTEST: TourDef = {
  id: "/backtest",
  name: "Backtest",
  steps: [
    { target: '[data-tour="head"]', title: "DCA versus lump sum", body: "Same money, two plans: invest everything on day one, or split it into equal buys over time. It uses real daily closing prices." },
    { target: "#coin", title: "Coin", body: "The coin to test." },
    { target: "#amt", title: "Amount (USD)", body: "The total you would invest in either plan." },
    { target: '[aria-label="DCA frequency"]', title: "Buy every", body: "How often the DCA plan buys: every day, week or month. The amount is divided into equal buys." },
    { target: "#from", title: "From", body: "The first day of the test." },
    { target: "#to", title: "To", body: "The last day of the test." },
    { target: "#fee", title: "Fee %", body: "The trading fee applied to every buy, in both plans." },
    { target: '[data-tour="bt-chart"]', title: "Portfolio value", body: "The solid line is DCA. The dashed line is lump sum. The thin grey line is how much money DCA has put in so far.", wait: 4000 },
    { target: '[data-tour="bt-race"]', title: "Day by day", body: "The values on the day you are looking at, with the amount each plan had invested.", wait: 1000 },
    { target: '[data-tour="bt-player"] .btn', title: "Play the race", body: "Replays the period day by day. Press again to pause.", wait: 1000 },
    { target: '[aria-label="Scrub through time"]', title: "Scrub", body: "Drag to jump to any day.", wait: 1000 },
    { target: '[data-tour="bt-metrics"]', title: "Metrics", body: "Final value: what the plan is worth at the end.\nReturn: total percentage gain on the money put in.\nAnnualized (CAGR): the average yearly growth rate.\nWorst point vs money in: the deepest the plan sat below the money invested.\nThe better figure in each row is bold.", wait: 1000 },
    { target: '[data-tour="bt-verdict"]', title: "Verdict", body: "Says which plan ended ahead and by how much, and how far each fell below the money invested. Past prices do not predict future ones.", wait: 1000 },
  ],
};

const LEDGER: TourDef = {
  id: "/ledger",
  name: "Ledger",
  steps: [
    { target: '[data-tour="head"]', title: "Ledger", body: "Every transaction from every source in one table." },
    { target: '[data-tour="reload-sample"]', title: "Reload sample", body: "Adds the sample portfolio again. If a sample is already loaded it is replaced; your own trades are kept." },
    { target: '[data-tour="clear"]', title: "Clear", body: "Removes every transaction. It asks you to confirm first, and an Undo button appears afterwards." },
    { target: '[data-tour="missing-prices"]', title: "Missing prices", body: "Crypto-to-crypto trades often have no dollar price. Without one, a sale is skipped or its cost counts as zero. One click fills them from CoinGecko daily closes." },
    { target: '[data-tour="imports"]', title: "Imports", body: "One row per import. Undo import removes exactly those transactions and nothing else." },
    { target: "#q", title: "Search", body: "Filters by coin, type or note as you type." },
    { target: '[aria-label="Filter by source"]', title: "Source filter", body: "Show everything or only one source: a CSV, a wallet or the sample." },
    { target: '[data-tour="tx-table"]', title: "Transactions", body: "One row per transaction. The title shows how many match your filters." },
    { target: '[data-tour="tx-table"] thead th:nth-child(2)', title: "Type", body: "Buy and Income add to what you hold. Sell is a taxable sale. Transfer in and Transfer out move coins between your own wallets and are not taxed." },
    { target: '[data-tour="tx-table"] thead th:nth-child(4)', title: "Amount", body: "Units of the coin." },
    { target: '[data-tour="tx-table"] thead th:nth-child(5)', title: "Price", body: "US dollars per unit. A \"filled\" badge means Ledgerline looked it up from a CoinGecko daily close." },
    { target: '[data-tour="tx-table"] thead th:nth-child(6)', title: "Fee", body: "The fee in US dollars. On a buy it is added to cost. On a sale it is taken off proceeds." },
    { target: '[data-tour="tx-table"] thead th:nth-child(7)', title: "Source", body: "Where the row came from." },
    { target: '[data-tour="tx-table"] .icon-btn', title: "Remove", body: "Removes just this row. An Undo button appears afterwards." },
  ],
};

const GUIDE: TourDef = {
  id: "/guide",
  name: "Guided tool",
  steps: [
    { target: '[data-tour="head"]', title: "Guided tool", body: "Six short steps from an exchange file to a tax-ready export. Nothing is saved except in this browser." },
    { target: ".stepper", title: "Progress", body: "The six steps. Click any step to jump to it; finished steps show a tick." },
    { target: '[data-tour="g-back"]', title: "Back", body: "Goes to the previous step." },
    { target: '[data-tour="g-next"]', title: "Next", body: "Goes to the next step. It stays off until the current step has what it needs, such as some loaded transactions." },
  ],
};

const WHY: TourDef = {
  id: "/why",
  name: "Why Ledgerline",
  steps: [
    { target: '[data-tour="head"]', title: "Why Ledgerline", body: "The research behind the product. Every figure links to its source, with the date it was read." },
    { target: ".toc", title: "On this page", body: "Jump to a section. The bar stays on screen as you scroll." },
    { target: "#competition", title: "Competitors", body: "Who else does this, what each costs, and where each wins. Prices come from vendor pages and review sites, and can change." },
    { target: "#faq", title: "Questions", body: "Click a question to open its answer." },
    { target: "#sources", title: "Sources", body: "Numbered to match the small [n] links in the text." },
  ],
};

const SETTINGS: TourDef = {
  id: "/settings",
  name: "Settings",
  steps: [
    { target: '[data-tour="head"]', title: "Settings", body: "How gains are calculated, which country's rules apply, and how your data is protected. Each change shows a confirmation." },
    { target: '[data-tour="calc"] .setting:nth-child(2)', title: "Cost-basis method", body: "Which purchase a sale is matched against. Changing it recalculates everything instantly and nothing is lost." },
    { target: '[data-tour="calc"] .setting:nth-child(3)', title: "Tax rules", body: "Standard, or India. India adds the VDA tax panel (30%, losses count as nil), a TDS estimate and a Schedule VDA export, and shows rupees." },
    { target: '[data-tour="calc"] .setting:nth-child(4)', title: "Display currency", body: "US dollars or rupees, using European Central Bank rates for each transaction's date. India rules always use rupees." },
    { target: '[data-tour="security"]', title: "Security", body: "Optional encryption of the ledger on this device with AES-256-GCM. Your passphrase is never stored or sent. If you forget it, the data cannot be recovered, so keep a backup." },
    { target: '[data-tour="sources"]', title: "Data sources", body: "Where live prices, wallet data and exchange rates come from. Only yes or no is shown here, never a key." },
    { target: '[data-tour="test-conn"]', title: "Test connection", body: "Makes one real request to that source and reports whether it answered, and how fast." },
    { target: '[data-tour="backup"]', title: "Download backup", body: "Saves your transactions and settings to one JSON file. It is not encrypted, so keep it somewhere safe." },
    { target: '[data-tour="restore"]', title: "Restore", body: "Replaces what is here with a saved backup. The file is checked first and you can undo." },
    { target: '[data-tour="yourdata"] .setting:nth-child(4)', title: "Erase", body: "Removes every transaction from this browser. Settings stay. It asks first, and Undo is available." },
    { target: '[data-tour="leaves"]', title: "What leaves your device", body: "A short, complete list of what the app sends out: coin names and dates for prices, an address you look up, and date ranges for exchange rates. Never your trades, files or passphrase." },
  ],
};

export function pageTour(path: string, hasData: boolean): TourDef | null {
  switch (path) {
    case "/":
      return hasData ? OVERVIEW_DATA : OVERVIEW_EMPTY;
    case "/import":
      return IMPORT;
    case "/wallet":
      return WALLET;
    case "/backtest":
      return BACKTEST;
    case "/ledger":
      return LEDGER;
    case "/guide":
      return GUIDE;
    case "/why":
      return WHY;
    case "/settings":
      return SETTINGS;
    default:
      return null;
  }
}
