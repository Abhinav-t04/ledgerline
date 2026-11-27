import { describe, expect, it } from "vitest";
import { fromUnits, isAddress, summarizeWallet, walletToTxs } from "../src/lib/wallet";

const ME = "0x1111111111111111111111111111111111111111";
const OTHER = "0x2222222222222222222222222222222222222222";

describe("wallet", () => {
  it("converts base units without float loss", () => {
    expect(fromUnits("1500000000000000000", 18)).toBe(1.5);
    expect(fromUnits("2500000", 6)).toBe(2.5);
    expect(fromUnits("abc", 6)).toBe(0);
  });
  it("validates addresses", () => {
    expect(isAddress(ME)).toBe(true);
    expect(isAddress("0x123")).toBe(false);
  });
  it("summarizes ETH and token transfers and maps them to ledger transfers", () => {
    const w = summarizeWallet(
      ME,
      "2000000000000000000",
      [
        { hash: "0xa", timeStamp: "1704067200", from: OTHER, to: ME, value: "3000000000000000000" },
        { hash: "0xb", timeStamp: "1704153600", from: ME, to: OTHER, value: "1000000000000000000", gasUsed: "21000", gasPrice: "1000000000" },
        { hash: "0xc", timeStamp: "1704153601", from: ME, to: OTHER, value: "5", isError: "1" },
      ],
      [
        { hash: "0xd", timeStamp: "1704240000", from: OTHER, to: ME, value: "100000000", tokenSymbol: "usdc", tokenDecimal: "6", contractAddress: "0xC0" },
        { hash: "0xe", timeStamp: "1704326400", from: ME, to: OTHER, value: "40000000", tokenSymbol: "usdc", tokenDecimal: "6", contractAddress: "0xc0" },
      ],
    );
    expect(w.ethBalance).toBe(2);
    expect(w.tokens).toEqual([{ symbol: "USDC", contract: "0xc0", balance: 60 }]);
    expect(w.transfers).toHaveLength(4); // failed tx dropped
    expect(w.transfers.find((t) => t.hash === "0xb")!.feeEth).toBeCloseTo(0.000021);
    const txs = walletToTxs(w);
    expect(txs.map((t) => `${t.type}:${t.asset}`).sort()).toEqual(["transfer_in:ETH", "transfer_out:ETH"]); // USDC is cash
    expect(txs.every((t) => t.source === "wallet" && t.ref)).toBe(true);
  });
});
