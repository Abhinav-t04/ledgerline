import type { Metadata } from "next";
import { headers } from "next/headers";
import "../styles/fonts.css";
import "../styles/kern-tokens.css";
import "./globals.css";
import { MotionProvider } from "@/components/motion";
import { Shell } from "@/components/Shell";
import { Toaster } from "@/components/Toaster";
import { LedgerProvider } from "@/lib/store";

export const metadata: Metadata = {
  title: "Ledgerline · crypto PnL, tax and backtests",
  description: "Import exchange CSVs and wallet history into one ledger, see gains under FIFO, LIFO, HIFO or average cost, and backtest DCA vs lump sum.",
};

// Apply saved theme before paint to avoid a flash
// and mark the page when the one-time opening animation has already played
const themeScript = `try{var d=document.documentElement,t=localStorage.getItem("ledgerline.theme");if(t)d.dataset.theme=t;if(localStorage.getItem("ledgerline.intro")==="1")d.dataset.intro="seen"}catch(e){}`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Per-request CSP nonce from src/proxy.ts; the inline theme script must carry it to run
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <MotionProvider>
          <LedgerProvider>
            <Toaster>
              <Shell>{children}</Shell>
            </Toaster>
          </LedgerProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
