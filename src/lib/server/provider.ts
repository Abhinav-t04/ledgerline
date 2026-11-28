export type WalletProvider = "etherscan" | "blockscout";

/** Decide which on-chain data source to use from env: keyless Blockscout unless an Etherscan key is set. */
export function pickProvider(env: Record<string, string | undefined>): WalletProvider {
  const want = (env.WALLET_PROVIDER ?? "auto").toLowerCase();
  if (want === "blockscout") return "blockscout";
  return env.ETHERSCAN_API_KEY ? "etherscan" : "blockscout";
}
