import { pickProvider } from "@/lib/server/provider";
import { ok } from "@/lib/server/security";

export const dynamic = "force-dynamic";

/** Which data sources are configured. Booleans only: never returns a key or any part of one. */
export function GET() {
  const env = process.env;
  return ok({
    wallet: { provider: pickProvider(env), etherscanKey: !!env.ETHERSCAN_API_KEY },
    prices: { coingeckoKey: !!env.COINGECKO_API_KEY },
    fx: { provider: "Frankfurter (ECB reference rates)" },
    version: "1.3.0",
  });
}
