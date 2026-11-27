import raw from "@/data/sample-prices.json";
import type { PricePoint } from "./backtest";

/** Bundled CoinGecko daily closes (365 days). Typed view over the JSON file. */
export const snapshot = raw as unknown as { source: string; fetchedAt: string; coins: Record<"bitcoin" | "ethereum" | "solana", PricePoint[]> };
