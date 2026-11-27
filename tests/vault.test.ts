import { describe, expect, it } from "vitest";
import { backoffMs, createKey, isVaultBlob, lock, passphraseStrength, unlock, VaultError } from "../src/lib/vault";

const IT = 1000; // fast for tests; the app uses 600k

describe("vault", () => {
  it("round-trips data and never stores it in the clear", async () => {
    const u = await createKey("correct horse battery", IT);
    const blob = await lock(u, JSON.stringify({ txs: [{ asset: "BTC", amount: 0.5 }] }));
    expect(isVaultBlob(blob)).toBe(true);
    expect(JSON.stringify(blob)).not.toContain("BTC");
    const { plaintext, unlocked } = await unlock(blob, "correct horse battery");
    expect(JSON.parse(plaintext).txs[0].amount).toBe(0.5);
    expect(unlocked.key.extractable).toBe(false);
  });

  it("uses a fresh IV on every save", async () => {
    const u = await createKey("correct horse battery", IT);
    const a = await lock(u, "same");
    const b = await lock(u, "same");
    expect(a.data.iv).not.toBe(b.data.iv);
    expect(a.data.ct).not.toBe(b.data.ct);
  });

  it("tells a wrong passphrase from damaged data", async () => {
    const u = await createKey("correct horse battery", IT);
    const blob = await lock(u, "hello");
    await expect(unlock(blob, "wrong horse battery")).rejects.toMatchObject({ code: "wrong_passphrase" });
    const bad = { ...blob, data: { ...blob.data, ct: blob.data.ct.slice(0, -4) + "AAAA" } };
    await expect(unlock(bad, "correct horse battery")).rejects.toMatchObject({ code: "damaged" });
  });

  it("refuses short passphrases and rates strength", async () => {
    await expect(createKey("short", IT)).rejects.toBeInstanceOf(VaultError);
    expect(passphraseStrength("short").label).toBe("too short");
    expect(passphraseStrength("aaaaaaaaaaaa").label).toBe("weak");
    expect(passphraseStrength("Tiger-Lantern-42-Monsoon").label).toBe("strong");
    expect(passphraseStrength("tiger lantern").label).toBe("fair");
    expect(passphraseStrength("tiger lantern monsoon 42").label).toBe("strong");
  });

  it("backs off after repeated failures", () => {
    expect([0, 1, 2, 3, 4, 10].map(backoffMs)).toEqual([0, 0, 0, 2000, 4000, 60000]);
  });

  it("normalises unicode so the same passphrase typed differently still opens", async () => {
    const u = await createKey("café-crème-1234", IT); // composed é
    const blob = await lock(u, "ok");
    const decomposed = "café-crème-1234";
    expect((await unlock(blob, decomposed)).plaintext).toBe("ok");
  });
});
