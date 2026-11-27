import type { Metadata } from "next";
import "../styles/kern-tokens.css";
import "./globals.css";
import { Shell } from "@/components/Shell";
import { LedgerProvider } from "@/lib/store";

export const metadata: Metadata = {
  title: "Ledgerline · crypto PnL, tax and backtests",
  description: "Import exchange CSVs and wallet history into one ledger, see FIFO gains, and backtest DCA vs lump sum.",
};

// Apply saved theme before paint to avoid a flash
const themeScript = `try{var t=localStorage.getItem("ledgerline.theme");if(t)document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <LedgerProvider>
          <Shell>{children}</Shell>
        </LedgerProvider>
      </body>
    </html>
  );
}
