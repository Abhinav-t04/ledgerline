import { describe, expect, it } from "vitest";
import { amountWithTicker, holdingsToCsv, num, parseCsv } from "../src/lib/csv";

describe("helpers", () => {
  it("parses money strings", () => {
    expect(num("$1,234.56")).toBe(1234.56);
    expect(num("-$3.00")).toBe(-3);
    expect(num("")).toBeUndefined();
  });
  it("splits amount and ticker", () => {
    expect(amountWithTicker("0.00512BTC")).toEqual([0.00512, "BTC"]);
    expect(amountWithTicker("1,500.5USDT")).toEqual([1500.5, "USDT"]);
  });
});

describe("Coinbase", () => {
  const csv = `
Transactions
User,someone,abc
ID,Timestamp,Transaction Type,Asset,Quantity Transacted,Price Currency,Price at Transaction,Subtotal,Total (inclusive of fees and/or spread),Fees and/or Spread,Notes
a1,2024-01-02 10:00:00 UTC,Buy,BTC,0.1,USD,$42000.00,$4200.00,$4225.00,$25.00,Bought 0.1 BTC
a2,2024-02-02 10:00:00 UTC,Staking Income,ETH,0.01,USD,$2300.00,$23.00,$23.00,$0.00,
a3,2024-03-02 10:00:00 UTC,Convert,ETH,0.5,USD,$3400.00,$1700.00,$1700.00,$10.00,"Converted 0.5 ETH to 0.025 BTC"
a4,2024-03-03 10:00:00 UTC,Deposit,USD,100,USD,$1.00,$100,$100,$0,
a5,2024-03-04 10:00:00 UTC,Mystery,BTC,1,USD,$1,$1,$1,$0,
`;
  it("finds the header below the preamble and maps types", () => {
    const r = parseCsv(csv);
    expect(r.format).toBe("coinbase");
    const types = r.txs.map((t) => `${t.type}:${t.asset}`);
    expect(types).toEqual(["buy:BTC", "income:ETH", "sell:ETH", "buy:BTC"]);
    expect(r.txs[0]).toMatchObject({ amount: 0.1, priceUsd: 42000, feeUsd: 25, timestamp: "2024-01-02T10:00:00.000Z" });
    // Convert: buy leg cost = (1700 - 10) / 0.025
    expect(r.txs[3].priceUsd).toBeCloseTo(67_600);
    expect(r.skipped.map((s) => s.reason)).toEqual(["USD treated as cash", 'unsupported type "Mystery"']);
  });
});

describe("Binance", () => {
  const csv = `Date(UTC),Pair,Side,Price,Executed,Amount,Fee
2024-01-05 08:00:00,BTCUSDT,BUY,43000,0.01BTC,430USDT,0.00001BTC
2024-02-05 08:00:00,BTCUSDT,SELL,48000,0.005BTC,240USDT,0.24USDT
2024-02-06 08:00:00,ETHBTC,BUY,0.05,1ETH,0.05BTC,0.001ETH`;
  it("maps stable pairs to USD trades and splits crypto pairs", () => {
    const r = parseCsv(csv);
    expect(r.format).toBe("binance");
    expect(r.txs[0]).toMatchObject({ type: "buy", asset: "BTC", amount: 0.01, priceUsd: 43000 });
    expect(r.txs[0].feeUsd).toBeCloseTo(0.43);
    expect(r.txs[1]).toMatchObject({ type: "sell", asset: "BTC", amount: 0.005, feeUsd: 0.24 });
    expect(r.txs.slice(2).map((t) => `${t.type}:${t.asset}:${t.amount}`)).toEqual(["sell:BTC:0.05", "buy:ETH:1"]);
    expect(r.txs[2].priceUsd).toBeUndefined();
  });
});

describe("generic", () => {
  it("parses the Ledgerline template and rejects bad rows", () => {
    const r = parseCsv(`date,type,asset,amount,price_usd,fee_usd,note
2025-01-15,buy,btc,0.1,42000,5,first
2025-01-16,swap,BTC,1,1,0,
2025-01-17,sell,BTC,0.05,50000,,`);
    expect(r.format).toBe("generic");
    expect(r.txs).toHaveLength(2);
    expect(r.txs[0]).toMatchObject({ asset: "BTC", feeUsd: 5, note: "first" });
    expect(r.skipped[0].reason).toMatch(/unknown type/);
  });
  it("returns null format for unknown files", () => {
    expect(parseCsv("a,b,c\n1,2,3").format).toBeNull();
  });
});

describe("holdingsToCsv", () => {
  it("writes one row per asset with blanks for unknown prices", () => {
    const csv = holdingsToCsv([
      { asset: "BTC", amount: 0.5, costBasis: 10000, price: 60000, value: 30000 },
      { asset: "XYZ", amount: 3, costBasis: 30 },
    ]);
    expect(csv.split(/\r?\n/)).toEqual([
      "asset,amount,cost_basis_usd,price_usd,value_usd",
      "BTC,0.5,10000.00,60000.00,30000.00",
      "XYZ,3,30.00,,",
    ]);
  });
});
