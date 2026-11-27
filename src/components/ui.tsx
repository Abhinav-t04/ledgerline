import type { ReactNode } from "react";
import { tone } from "@/lib/format";
import { Skeleton, Ticker } from "./motion";

export function PageHead({ title, sub, actions }: { title: string; sub?: string; actions?: ReactNode }) {
  return (
    <header className="page-head rise">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {actions && <div className="actions">{actions}</div>}
    </header>
  );
}

export function Panel({ title, right, children, className = "", flush }: { title?: ReactNode; right?: ReactNode; children: ReactNode; className?: string; flush?: boolean }) {
  return (
    <section className={`panel ${className}`}>
      {title && (
        <div className="panel-head">
          <h2>{title}</h2>
          {right}
        </div>
      )}
      {flush ? children : <div className="panel-body">{children}</div>}
    </section>
  );
}

export function Stat({
  label, value, sub, signed, className = "", num, format, loading,
}: {
  label: string;
  value?: string;
  sub?: ReactNode;
  signed?: number;
  className?: string;
  /** Pass a number + formatter to get a rolling animated value */
  num?: number;
  format?: (n: number) => string;
  loading?: boolean;
}) {
  return (
    <div className={`panel stat ${className}`}>
      <span className="label">{label}</span>
      {loading ? (
        <Skeleton width="70%" height={36} />
      ) : num !== undefined && format ? (
        <Ticker value={num} format={format} className={`stat-value ${signed != null ? tone(signed) : ""}`} />
      ) : (
        <span className={`stat-value ${signed != null ? tone(signed) : ""}`}>{value}</span>
      )}
      {sub && <span className="stat-sub">{sub}</span>}
    </div>
  );
}

export function Asset({ ticker }: { ticker: string }) {
  return (
    <span className="asset">
      <span className="asset-dot" aria-hidden>
        {ticker.slice(0, 3)}
      </span>
      {ticker}
    </span>
  );
}

export function Gain({ value, children }: { value: number | undefined; children: ReactNode }) {
  return <span className={tone(value)}>{children}</span>;
}

const TYPE_LABEL: Record<string, string> = { buy: "Buy", sell: "Sell", income: "Income", transfer_in: "Transfer in", transfer_out: "Transfer out" };
export function TypeBadge({ type }: { type: string }) {
  const cls = type === "buy" || type === "income" ? "badge-accent" : type === "sell" ? "badge" : "badge";
  return <span className={`badge ${cls}`}>{TYPE_LABEL[type] ?? type}</span>;
}
