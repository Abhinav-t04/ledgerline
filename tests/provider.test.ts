import { describe, expect, it } from "vitest";
import { bsTransfersToToken, bsTxToEth } from "@/lib/blockscout";
import { PUBLIC_WALLETS, publicWalletsAreValid } from "@/lib/public-wallets";
import { pickProvider } from "@/lib/server/provider";
import { assertAllowedUrl } from "@/lib/net";
import { summarizeWallet } from "@/lib/wallet";
import { makeBackup, parseBackup } from "@/lib/backup";
import { computeLedger } from "@/lib/fifo";
import { sampleLedger } from "@/lib/sample";
const SAMPLE_TXS = sampleLedger();

const ME = "0x4EA88fa76848a8BBAB72613d4171df1eBcf68399";

describe("provider choice", () => {
  it("uses keyless Blockscout by default and Etherscan only with a key", () => {
    expect(pickProvider({})).toBe("blockscout");
    expect(pickProvider({ ETHERSCAN_API_KEY: "k" })).toBe("etherscan");
    expect(pickProvider({ ETHERSCAN_API_KEY: "k", WALLET_PROVIDER: "blockscout" })).toBe("blockscout");
    expect(pickProvider({ WALLET_PROVIDER: "etherscan" })).toBe("blockscout"); // no key: cannot honour it
  });
  it("allows the Blockscout host and nothing near it", () => {
    expect(() => assertAllowedUrl("https://eth.blockscout.com/api/v2/addresses/0x1")).not.toThrow();
    expect(() => assertAllowedUrl("https://eth.blockscout.com.evil.test/x")).toThrow();
    expect(() => assertAllowedUrl("http://eth.blockscout.com/x")).toThrow();
  });
});

describe("Blockscout normaliser", () => {
  it("maps transactions, fees and failures", () => {
    const rows = bsTxToEth([
      { hash: "0xa", timestamp: "2026-03-01T12:00:00.000000Z", from: { hash: "0xF" }, to: { hash: ME }, value: "2000000000000000000", status: "ok", fee: { value: "100" } },
      { hash: "0xb", timestamp: "2026-03-02T12:00:00.000000Z", from: { hash: ME }, to: { hash: "0xC" }, value: "1000000000000000000", status: "ok", fee: { value: "21000000000000" } },
      { hash: "0xc", timestamp: "2026-03-03T12:00:00.000000Z", from: { hash: ME }, to: { hash: "0xC" }, value: "5", status: "error", fee: { value: "1" } },
    ]);
    const w = summarizeWallet(ME, "1000000000000000000", rows, []);
    expect(w.transfers.map((t) => t.hash).sort()).toEqual(["0xa", "0xb"]); // failed tx skipped
    const out = w.transfers.find((t) => t.hash === "0xb")!;
    expect(out.direction).toBe("out");
    expect(out.feeEth).toBeCloseTo(0.000021, 9);
    expect(w.transfers.find((t) => t.hash === "0xa")!.feeEth).toBe(0); // incoming: sender paid
  });
  it("maps ERC-20 transfers and skips rows without a symbol or contract", () => {
    const toks = bsTransfersToToken([
      { transaction_hash: "0x1", timestamp: "2026-04-01T00:00:00Z", from: { hash: "0xF" }, to: { hash: ME }, total: { value: "2500000", decimals: "6" }, token: { symbol: "USDC", decimals: "6", address_hash: "0xA0b8", type: "ERC-20" } },
      { transaction_hash: "0x2", timestamp: "2026-04-01T00:00:00Z", total: { value: "1" }, token: { symbol: null, address_hash: "0xB" } },
      { transaction_hash: "0x3", timestamp: "2026-04-01T00:00:00Z", total: { value: "1" }, token: { symbol: "NFT", address_hash: "0xC", type: "ERC-721" } },
    ]);
    expect(toks).toHaveLength(1);
    const w = summarizeWallet(ME, "0", [], toks);
    expect(w.tokens[0]).toMatchObject({ symbol: "USDC", balance: 2.5 });
  });
  it("survives junk values without throwing", () => {
    const rows = bsTxToEth([{ hash: "0xz", timestamp: "not a date", value: "-5", fee: { value: "abc" } } as never]);
    expect(rows[0].value).toBe("0");
    expect(rows[0].timeStamp).toBe("0");
  });
});

describe("public wallets", () => {
  it("are well-formed, unique and carry a source", () => {
    expect(publicWalletsAreValid()).toBe(true);
    expect(new Set(PUBLIC_WALLETS.map((w) => w.address.toLowerCase())).size).toBe(PUBLIC_WALLETS.length);
    for (const w of PUBLIC_WALLETS) expect(w.source.url).toMatch(/^https:\/\//);
  });
});

describe("backup file", () => {
  const settings = { method: "fifo", region: "standard", currency: "USD", autoLockMinutes: 15 } as const;
  it("round-trips the sample ledger", () => {
    const text = makeBackup(SAMPLE_TXS, [], settings);
    const r = parseBackup(text);
    expect(r.ok).toBe(true);
    if (r.ok) expect(computeLedger(r.data.txs, { method: "fifo" }).realizedGain).toBeCloseTo(computeLedger(SAMPLE_TXS, { method: "fifo" }).realizedGain, 6);
  });
  it("rejects junk, wrong app and tampered rows", () => {
    expect(parseBackup("nope").ok).toBe(false);
    expect(parseBackup(JSON.stringify({ app: "other" })).ok).toBe(false);
    const bad = JSON.parse(makeBackup(SAMPLE_TXS, [], settings));
    bad.txs[0].amount = -1;
    expect(parseBackup(JSON.stringify(bad)).ok).toBe(false);
    bad.txs[0].amount = 1;
    bad.txs[0].asset = "<script>";
    expect(parseBackup(JSON.stringify(bad)).ok).toBe(false);
  });
});
