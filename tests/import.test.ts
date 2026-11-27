import { describe, expect, it } from "vitest";
import { guessMapping, guessTypeValues, mapCustom, readTable } from "../src/lib/csv";
import { applyPrices, missingPrices, uniqueLookups } from "../src/lib/pricing";
import type { Tx } from "../src/lib/types";

describe("column mapper", () => {
  const csv = `Trade Time,Coin,Qty,Unit Price,Commission,Action
2025-06-01 10:00:00,btc,0.1,60000,5,BUY
2025-07-01 10:00:00,btc,0.05,65000,3,SELL
2025-07-02 10:00:00,usdt,100,1,0,BUY
2025-07-03 10:00:00,eth,1,3000,0,SWAP`;

  it("guesses columns and type words, then maps rows", () => {
    const { headers, rows } = readTable(csv);
    const g = guessMapping(headers);
    expect(g).toMatchObject({ date: "Trade Time", asset: "Coin", amount: "Qty", price: "Unit Price", fee: "Commission", typeColumn: "Action" });
    const tv = guessTypeValues(["BUY", "SELL", "SWAP"]);
    expect(tv).toEqual({ BUY: "buy", SELL: "sell" });
    const r = mapCustom(rows, { date: g.date!, asset: g.asset!, amount: g.amount!, price: g.price, fee: g.fee, typeColumn: g.typeColumn, typeValues: tv });
    expect(r.txs.map((t) => `${t.type}:${t.asset}:${t.amount}:${t.priceUsd}:${t.feeUsd}`)).toEqual(["buy:BTC:0.1:60000:5", "sell:BTC:0.05:65000:3"]);
    expect(r.skipped.map((s) => s.reason)).toEqual(["USDT treated as cash", 'unmapped type "SWAP"']);
  });

  it("recognises common date headers", () => {
    expect(guessMapping(["When", "Coin", "Qty"]).date).toBe("When");
    expect(guessMapping(["time", "pair", "type", "vol"])).toMatchObject({ asset: "pair", amount: "vol", typeColumn: "type" });
  });

  it("supports one fixed type for a whole file", () => {
    const { rows } = readTable("when,sym,n\n2025-01-01,SOL,3");
    const r = mapCustom(rows, { date: "when", asset: "sym", amount: "n", fixedType: "income" });
    expect(r.txs[0]).toMatchObject({ type: "income", asset: "SOL", amount: 3 });
  });

  it("rejects junk asset names", () => {
    const { rows } = readTable('d,a,n\n2025-01-01,"=CMD()",1');
    expect(mapCustom(rows, { date: "d", asset: "a", amount: "n", fixedType: "buy" }).txs).toEqual([]);
  });
});

describe("historical pricing", () => {
  const txs: Tx[] = [
    { id: "a", type: "buy", timestamp: "2025-06-01T00:00:00Z", asset: "ETH", amount: 1, feeUsd: 0, source: "binance" },
    { id: "b", type: "sell", timestamp: "2025-06-01T08:00:00Z", asset: "ETH", amount: 1, feeUsd: 0, source: "binance" },
    { id: "c", type: "transfer_in", timestamp: "2025-06-02T00:00:00Z", asset: "BTC", amount: 1, feeUsd: 0, source: "wallet" },
    { id: "d", type: "buy", timestamp: "2025-06-03T00:00:00Z", asset: "NEWCOIN", amount: 1, feeUsd: 0, source: "generic" },
    { id: "e", type: "buy", timestamp: "2025-06-03T00:00:00Z", asset: "BTC", amount: 1, priceUsd: 1, feeUsd: 0, source: "generic" },
  ];
  it("finds missing prices once per coin-day and skips transfers and priced rows", () => {
    const m = missingPrices(txs);
    expect(m.targets.map((t) => t.txId)).toEqual(["a", "b"]);
    expect(m.unsupported).toEqual(["NEWCOIN"]);
    expect(uniqueLookups(m.targets)).toEqual([{ coinId: "ethereum", date: "2025-06-01" }]);
  });
  it("fills and marks prices", () => {
    const r = applyPrices(txs, { "ethereum|2025-06-01": 2500 });
    expect(r.filled).toBe(2);
    expect(r.txs[0]).toMatchObject({ priceUsd: 2500, priceSource: "filled" });
    expect(r.txs[4].priceSource).toBeUndefined();
  });
});
