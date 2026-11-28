import Link from "next/link";
import { Icon } from "@/components/Icon";
import type { IconName } from "@/components/icons";
import { PageHead, Panel } from "@/components/ui";
import { COMPETITORS, DIFFERENT, FAQ, LIMITS, MARKET_STATS, PROBLEM, RESEARCHED_ON, SOURCES } from "@/content/why";

export const metadata = { title: "Why Ledgerline" };

const num = (id: string) => SOURCES.findIndex((s) => s.id === id) + 1;
const Cite = ({ id }: { id?: string }) =>
  id ? (
    <a className="cite" href={`#src-${id}`} aria-label={`Source ${num(id)}`}>
      [{num(id)}]
    </a>
  ) : null;

const TOC = [
  ["problem", "The problem"],
  ["market", "The market"],
  ["competition", "Competition"],
  ["different", "What's different"],
  ["limits", "Honest limits"],
  ["faq", "FAQ"],
  ["sources", "Sources"],
] as const;

export default function WhyPage() {
  return (
    <div className="stack-lg why">
      <PageHead title="Why Ledgerline" sub={`What problem it solves, who else is in the market, and what is different. Researched ${RESEARCHED_ON}; every figure links to its source.`} />

      <nav className="toc" aria-label="On this page">
        {TOC.map(([id, label]) => (
          <a key={id} href={`#${id}`}>{label}</a>
        ))}
      </nav>

      <section id="problem" className="stack">
        <h2 className="why-h">Crypto taxes are hard, and the usual tools ask you to hand over everything</h2>
        <div className="grid grid-3">
          {PROBLEM.map((p) => (
            <div key={p.title} className="panel panel-body">
              <b>{p.title}</b>
              <p className="muted" style={{ margin: "8px 0 0" }}>{p.body} <Cite id={p.cite} /></p>
            </div>
          ))}
        </div>
        <p className="why-lead">
          Ledgerline takes a different route: it works on your own device, shows its working, and supports the India rules in detail. You can <Link href="/guide">follow the guided tool</Link> or <Link href="/">load the sample portfolio</Link> to see it in about a minute.
        </p>
      </section>

      <section id="market" className="stack">
        <h2 className="why-h">The market is real, growing and unevenly measured</h2>
        <div className="grid grid-4">
          {MARKET_STATS.map((m) => (
            <div key={m.label} className="panel panel-body">
              <span className="small muted">{m.label}</span>
              <div className="why-big">{m.value}</div>
              <p className="small muted" style={{ margin: 0 }}>{m.note} <Cite id={m.cite} /></p>
            </div>
          ))}
        </div>
        <p className="small muted">Analyst estimates for the same market differ by several times because each defines it differently. That range is shown on purpose rather than picking the biggest number.</p>
      </section>

      <section id="competition" className="stack">
        <h2 className="why-h">Who else does this, and where each one wins</h2>
        <Panel flush>
          <div className="table-wrap">
            <table className="why-table">
              <thead>
                <tr><th>Tool</th><th>How it works</th><th>Price</th><th>Where it wins</th><th>Where it falls short</th></tr>
              </thead>
              <tbody>
                {COMPETITORS.map((c) => (
                  <tr key={c.name} className={c.name === "Ledgerline" ? "why-us" : undefined}>
                    <td><b>{c.name}</b></td>
                    <td>{c.model}</td>
                    <td>{c.price} <Cite id={c.priceCite} /></td>
                    <td>{c.strength} <Cite id={c.strengthCite} /></td>
                    <td>{c.gap}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <p className="small muted">Prices change often and some sources disagree by a few dollars. They come from vendor pages and review sites in the source list, read on 28 Nov 2026. TaxBit has no consumer price on record. Check each vendor's pricing page before relying on a figure.</p>
      </section>

      <section id="different" className="stack">
        <h2 className="why-h">What is different about Ledgerline</h2>
        <div className="grid grid-3">
          {DIFFERENT.map((d) => (
            <div key={d.title} className="panel panel-body why-card">
              <Icon name={d.icon as IconName} size={22} />
              <b>{d.title}</b>
              <p className="muted" style={{ margin: 0 }}>{d.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="limits" className="stack">
        <h2 className="why-h">What it does not do</h2>
        <Panel>
          <ul className="why-list">
            {LIMITS.map((l) => <li key={l}>{l}</li>)}
          </ul>
        </Panel>
      </section>

      <section id="faq" className="stack">
        <h2 className="why-h">Questions people ask</h2>
        <div className="faq">
          {FAQ.map((f) => (
            <details key={f.q}>
              <summary>{f.q}<Icon name="chevron" size={16} /></summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section id="sources" className="stack">
        <h2 className="why-h">Sources</h2>
        <ol className="why-sources">
          {SOURCES.map((s) => (
            <li key={s.id} id={`src-${s.id}`}>
              <a href={s.url} target="_blank" rel="noreferrer">{s.label}</a>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
