import { list, nodesOf, type Term } from '../lib/model';
import { useNav } from '../nav';
import { NodeLink, Notices } from './common';

interface Props {
  query: string;
  context: string;
  onQuery: (q: string) => void;
  onContext: (c: string) => void;
}

export function Glossary({ query, context, onQuery, onContext }: Props) {
  const { specs } = useNav();
  const file = specs.files['language.yml'];
  if (!file) {
    return (
      <>
        <h2>No language.yml</h2>
        <p className="muted">There is no <code>specs/language.yml</code> in this folder.</p>
      </>
    );
  }
  const terms = specs.lang.terms;
  const contexts = [...new Set(terms.map(t => t.context).filter((c): c is string => !!c))];
  const q = query.trim().toLowerCase();
  const shown = terms.filter(t => (!context || t.context === context) && (!q || JSON.stringify(t).toLowerCase().includes(q)));
  const groups = new Map<string, Term[]>();
  for (const t of shown) {
    const k = t.context || 'no capability';
    groups.set(k, [...(groups.get(k) ?? []), t]);
  }
  const capNode = (cap: string) => nodesOf(specs, 'capability').find(n => n.cap === cap);

  return (
    <>
      <p className="lvl">Language</p>
      <Notices file="language.yml" warnings={file.warnings} />
      <p className="muted">The domain's words. Each one belongs to one capability, and is added when a spec first needs it.</p>
      <div className="toolbar">
        <input type="search" placeholder="Search terms, definitions and avoided words" value={query} onChange={e => onQuery(e.target.value)} />
        <select value={context} onChange={e => onContext(e.target.value)}>
          <option value="">All capabilities</option>
          {contexts.map(c => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>
      <p className="muted">
        {shown.length} of {terms.length} terms
      </p>
      {[...groups].map(([ctx, ts]) => {
        const cn = capNode(ctx);
        return (
          <div key={ctx}>
            <h2>
              {cn ? <NodeLink node={cn} variant="link" /> : ctx} <small>{ts.length} terms</small>
            </h2>
            <table>
              <thead>
                <tr>
                  <th>Term</th>
                  <th>Kind</th>
                  <th>Definition</th>
                  <th>Avoid</th>
                </tr>
              </thead>
              <tbody>
                {ts.map(t => (
                  <TermRow key={t.term} t={t} />
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
    </>
  );
}

function TermRow({ t }: { t: Term }) {
  const rel = [
    t.has && `has: ${list(t.has).join(', ')}`,
    t.belongs_to && `belongs to: ${list(t.belongs_to).join(', ')}`,
    t.instances && `instances: ${list(t.instances).join(', ')}`,
  ].filter((r): r is string => !!r);
  return (
    <tr>
      <td>
        <span className="term">{t.term}</span>
        {t.status && <> <span className="badge warn">{t.status}</span></>}
      </td>
      <td>{t.kind}</td>
      <td>
        {t.definition}
        {rel.map(r => (
          <div key={r} className="rel">{r}</div>
        ))}
      </td>
      <td>
        {list(t.avoid).map((a, i) =>
          a && typeof a === 'object' ? (
            <div key={i}>
              <span className="avoid">{a.word}</span> <span className="rel">{a.reason}</span>
            </div>
          ) : (
            <div key={i}>
              <span className="avoid">{a}</span>
            </div>
          ),
        )}
      </td>
    </tr>
  );
}
