/** A daily price point: [YYYY-MM-DD, USD price] */
export type PricePoint = [string, number];
export type Frequency = "daily" | "weekly" | "monthly";

export interface StrategyMetrics {
  invested: number;
  units: number;
  finalValue: number;
  returnPct: number;
  /** Largest peak-to-trough fall of the time-weighted index (deposits removed), as a positive percent */
  maxDrawdownPct: number;
  /** Annualized growth of final value vs invested, over the period */
  cagrPct: number;
  /** Deepest point the portfolio fell below the money put in so far, as a positive percent */
  worstUnderwaterPct: number;
  /** Annualized standard deviation of daily time-weighted returns */
  volatilityPct: number;
}

export interface BacktestResult {
  series: { date: string; price: number; dca: number; lump: number; dcaInvested: number }[];
  dca: StrategyMetrics;
  lump: StrategyMetrics;
  buys: number;
  winner: "dca" | "lump" | "tie";
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Which days get a DCA buy. Always includes the first day. */
export function buyDays(dates: string[], freq: Frequency): Set<number> {
  const s = new Set<number>();
  let lastKey = "";
  dates.forEach((d, i) => {
    let key: string;
    if (freq === "daily") key = d;
    else if (freq === "monthly") key = d.slice(0, 7);
    else key = String(Math.floor(i / 7));
    if (key !== lastKey) s.add(i);
    lastKey = key;
  });
  return s;
}

export function maxDrawdown(values: number[]): number {
  let peak = -Infinity;
  let worst = 0;
  for (const v of values) {
    if (v > peak) peak = v;
    if (peak > 0) worst = Math.max(worst, (peak - v) / peak);
  }
  return worst * 100;
}

/**
 * Daily returns with new money taken out: r = (V_t - deposit_t) / V_(t-1) - 1.
 * Without this, a DCA portfolio looks like it "grows" every time cash goes in.
 */
export function twrReturns(values: number[], deposits: number[]): number[] {
  const rets: number[] = [];
  for (let i = 1; i < values.length; i++) if (values[i - 1] > 0) rets.push((values[i] - deposits[i]) / values[i - 1] - 1);
  return rets;
}

const toIndex = (rets: number[]) => rets.reduce((idx, r) => (idx.push(idx.at(-1)! * (1 + r)), idx), [1]);

function volatility(rets: number[]): number {
  if (rets.length < 2) return 0;
  const mean = rets.reduce((a, b) => a + b, 0) / rets.length;
  const variance = rets.reduce((a, b) => a + (b - mean) ** 2, 0) / (rets.length - 1);
  return Math.sqrt(variance) * Math.sqrt(365) * 100; // crypto trades every day
}

function metrics(invested: number, units: number, values: number[], deposits: number[], investedSoFar: number[], days: number): StrategyMetrics {
  const finalValue = values.at(-1) ?? 0;
  const underwater = values.reduce((w, v, i) => (investedSoFar[i] > 0 ? Math.max(w, 1 - v / investedSoFar[i]) : w), 0);
  const rets = twrReturns(values, deposits);
  const years = Math.max(days / 365, 1 / 365);
  return {
    invested: r2(invested),
    units,
    finalValue: r2(finalValue),
    returnPct: invested ? r2((finalValue / invested - 1) * 100) : 0,
    maxDrawdownPct: r2(maxDrawdown(toIndex(rets))),
    cagrPct: invested && finalValue > 0 ? r2((Math.pow(finalValue / invested, 1 / years) - 1) * 100) : -100,
    worstUnderwaterPct: r2(underwater * 100),
    volatilityPct: r2(volatility(rets)),
  };
}

/**
 * Compare investing `total` USD all on day one vs spread evenly over the period.
 * `feePct` is charged on every buy (e.g. 0.1 for 0.1%).
 */
export function backtest(prices: PricePoint[], total: number, freq: Frequency, feePct = 0): BacktestResult {
  if (prices.length < 2) throw new Error("Need at least 2 price points");
  if (!(total > 0)) throw new Error("Amount must be positive");
  const dates = prices.map((p) => p[0]);
  const days = buyDays(dates, freq);
  const perBuy = total / days.size;
  const keep = 1 - feePct / 100;

  const lumpUnits = (total * keep) / prices[0][1];
  let dcaUnits = 0;
  let dcaInvested = 0;
  const dcaDeposits: number[] = [];
  const series: BacktestResult["series"] = prices.map(([date, price], i) => {
    // Deposits are counted at their post-fee value, so fees show up as a (small) loss
    dcaDeposits.push(days.has(i) && i > 0 ? perBuy * keep : 0);
    if (days.has(i)) {
      dcaUnits += (perBuy * keep) / price;
      dcaInvested += perBuy;
    }
    return { date, price, dca: r2(dcaUnits * price), lump: r2(lumpUnits * price), dcaInvested: r2(dcaInvested) };
  });

  const span = (Date.parse(dates.at(-1)!) - Date.parse(dates[0])) / 86_400_000;
  const noDeposits = prices.map(() => 0);
  const dca = metrics(dcaInvested, dcaUnits, series.map((s) => s.dca), dcaDeposits, series.map((s) => s.dcaInvested), span);
  const lump = metrics(total, lumpUnits, series.map((s) => s.lump), noDeposits, prices.map(() => total), span);
  const diff = dca.finalValue - lump.finalValue;
  return { series, dca, lump, buys: days.size, winner: Math.abs(diff) < 0.01 ? "tie" : diff > 0 ? "dca" : "lump" };
}

/** Slice a price series to [from, to] inclusive (YYYY-MM-DD). */
export function slicePrices(prices: PricePoint[], from: string, to: string): PricePoint[] {
  return prices.filter(([d]) => d >= from && d <= to);
}
