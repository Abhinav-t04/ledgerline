import { summarizeWallet, type EthTx, type TokenTx } from "./wallet";

/** Fictional address and history for the demo. Not a real wallet. */
export const DEMO_ADDRESS = "0xDe30000000000000000000000000000000000001";
const EXCHANGE = "0xE1c4000000000000000000000000000000000002";
const FRIEND = "0xF00d000000000000000000000000000000000003";
const USDC = "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48";

const t = (d: string) => String(Date.parse(`${d}T12:00:00Z`) / 1000);
const wei = (eth: number) => BigInt(Math.round(eth * 1e6)) * 10n ** 12n;

export function demoWallet() {
  const txs: EthTx[] = [
    { hash: "0xdemo01", timeStamp: t("2026-01-20"), from: EXCHANGE, to: DEMO_ADDRESS, value: wei(0.6).toString() },
    { hash: "0xdemo02", timeStamp: t("2026-03-04"), from: DEMO_ADDRESS, to: FRIEND, value: wei(0.1).toString(), gasUsed: "21000", gasPrice: "3000000000" },
    { hash: "0xdemo03", timeStamp: t("2026-08-12"), from: EXCHANGE, to: DEMO_ADDRESS, value: wei(0.25).toString() },
  ];
  const tokens: TokenTx[] = [
    { hash: "0xdemo04", timeStamp: t("2026-05-02"), from: EXCHANGE, to: DEMO_ADDRESS, value: "1500000000", tokenSymbol: "USDC", tokenDecimal: "6", contractAddress: USDC },
    { hash: "0xdemo05", timeStamp: t("2026-09-18"), from: DEMO_ADDRESS, to: FRIEND, value: "250000000", tokenSymbol: "USDC", tokenDecimal: "6", contractAddress: USDC },
  ];
  // Balance = 0.6 + 0.25 - 0.1 - gas
  const bal = wei(0.75) - 21000n * 3000000000n;
  return summarizeWallet(DEMO_ADDRESS, bal.toString(), txs, tokens);
}
