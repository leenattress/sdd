import type { ReactNode } from 'react';
import type { Rule, Scenario } from '../lib/gherkin';
import { LEVEL, lookup, nodesOf, type SpecFile, type TreeNode } from '../lib/model';
import { useNav } from '../nav';
import { NodeLink, Notices } from './common';

// Underlines the domain terms in a piece of text, with the definition on hover.
export function Terms({ text }: { text: string }) {
  const { specs } = useNav();
  const { re, byWord } = specs.lang;
  if (!re) return <>{text}</>;
  const out: ReactNode[] = [];
  let at = 0;
  for (const m of text.matchAll(re)) {
    const t = lookup(byWord, m[0]);
    if (!t) continue;
    out.push(text.slice(at, m.index));
    out.push(
      <span key={m.index} className="tt" title={`${t.term}: ${t.definition ?? ''}`}>
        {m[0]}
      </span>,
    );
    at = m.index + m[0].length;
  }
  out.push(text.slice(at));
  return <>{out}</>;
}

function StepText({ text }: { text: string }) {
  return (
    <>
      {text.split(/("[^"]*"|<[^>\s]+>)/g).map((part, i) =>
        part.startsWith('"') && part.length > 1 ? (
          <span key={i} className="str">{part}</span>
        ) : part.startsWith('<') ? (
          <span key={i} className="ph">{part}</span>
        ) : (
          <Terms key={i} text={part} />
        ),
      )}
    </>
  );
}

function Table({ rows }: { rows?: string[][] }) {
  if (!rows?.length) return null;
  const [head, ...body] = rows;
  return (
    <table>
      <thead>
        <tr>{head.map((c, i) => <th key={i}>{c}</th>)}</tr>
      </thead>
      <tbody>
        {body.map((r, i) => (
          <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>
        ))}
      </tbody>
    </table>
  );
}

function Tags({ tags }: { tags: string[] }) {
  return tags.length ? <span className="tags">{tags.join(' ')}</span> : null;
}

// Free text under a keyword: paragraphs, with "- " lines shown as a list.
function Description({ lines }: { lines: string[] }) {
  const blocks: { list: boolean; lines: string[] }[] = [];
  let para: string[] = [];
  let items: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ list: false, lines: para });
    if (items.length) blocks.push({ list: true, lines: items });
    para = [];
    items = [];
  };
  for (const line of lines) {
    const isItem = /^[-*]\s+/.test(line);
    if (!line || (isItem && para.length) || (!isItem && items.length)) flush();
    if (!line) continue;
    if (isItem) items.push(line.replace(/^[-*]\s+/, ''));
    else para.push(line);
  }
  flush();
  if (!blocks.length) return null;
  return (
    <div className="desc">
      {blocks.map((b, i) =>
        b.list ? (
          <ul key={i}>{b.lines.map((x, j) => <li key={j}><Terms text={x} /></li>)}</ul>
        ) : (
          <p key={i}>
            {b.lines.map((x, j) => (
              <span key={j}>
                {j > 0 && <br />}
                <Terms text={x} />
              </span>
            ))}
          </p>
        ),
      )}
    </div>
  );
}

function ScenarioView({ s }: { s: Scenario }) {
  return (
    <details className="scenario" open>
      <summary>
        <Tags tags={s.tags} />
        <span className="kw">{s.keyword}:</span> {s.name}
      </summary>
      <Description lines={s.description} />
      <ul className="steps">
        {s.steps.map((st, i) => (
          <li key={i}>
            <span className="kw">{st.keyword}</span>
            <StepText text={st.text} />
            <Table rows={st.table} />
            {st.docString != null && <pre>{st.docString}</pre>}
          </li>
        ))}
      </ul>
      {s.examples.map((ex, i) => (
        <div key={i} className="examples">
          <Tags tags={ex.tags} />
          <span className="kw">{ex.keyword}:</span> {ex.name}
          <Description lines={ex.description} />
          <Table rows={ex.rows} />
        </div>
      ))}
    </details>
  );
}

export function RuleView({ rule, isProduct }: { rule: Rule; isProduct: boolean }) {
  const { specs } = useNav();
  const shows = isProduct ? nodesOf(specs, 'impact').filter(i => i.impact?.shown_by === rule.name) : [];
  return (
    <section className="rule">
      <Tags tags={rule.tags} />
      <h3>
        <span className="kw">Rule:</span> {rule.name}
      </h3>
      {isProduct &&
        (shows.length ? (
          <p>
            Shows:{' '}
            {shows.map(i => (
              <NodeLink key={i.id} node={i} />
            ))}
          </p>
        ) : (
          <p>
            ❌ <span className="muted">No impact in the impact map is shown by this rule.</span>
          </p>
        ))}
      <Description lines={rule.description} />
      {rule.children.map((s, i) => (
        <ScenarioView key={i} s={s} />
      ))}
    </section>
  );
}

export function FeatureView({ file, node }: { file: SpecFile; node: TreeNode }) {
  const d = file.doc;
  const rules = d.children.filter((c): c is Rule => c.type === 'rule');
  const scenarios = d.children.flatMap(c => (c.type === 'rule' ? c.children : [c])).filter(c => c.type === 'scenario');
  const kids = node.children.filter(c => c.type === 'behaviour');
  return (
    <>
      <p className="lvl">
        {LEVEL[node.type]} <span className="muted">specs/{file.path}</span>
      </p>
      <Notices file={file.file} warnings={file.warnings} />
      <h2>
        <Tags tags={d.tags} />
        <span className="kw">{d.keyword || 'Feature'}:</span> {d.name}
      </h2>
      <p className="muted">
        {rules.length} rules, {scenarios.length} scenarios
      </p>
      <Description lines={d.description} />
      {kids.length > 0 && (
        <p>
          Behaviour files:{' '}
          {kids.map(k => (
            <NodeLink key={k.id} node={k} />
          ))}
        </p>
      )}
      {d.children.map((c, i) =>
        c.type === 'rule' ? <RuleView key={i} rule={c} isProduct={file.level === 'product'} /> : <ScenarioView key={i} s={c} />,
      )}
    </>
  );
}
