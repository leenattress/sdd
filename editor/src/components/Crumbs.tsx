import { Fragment } from 'react';
import { DESIGN, LEVEL, STEP, ancestors, mark, nodeKey, type TreeNode } from '../lib/model';
import { useNav } from '../nav';

const STEPS = ['Why: goal, actors, impacts', 'What: product rules, capabilities', 'How: behaviours, scenarios'];

// The three steps in the order the specs are written, with the current one highlighted.
export function Guide({ node }: { node: TreeNode | null }) {
  const step = node ? STEP[node.type] : undefined;
  return (
    <ol className="guide">
      {STEPS.map((text, i) => (
        <li key={i} className={step === i + 1 ? 'on' : undefined}>
          {i + 1} {text}
        </li>
      ))}
      <li className="lang-note">Language runs through all three</li>
    </ol>
  );
}

function Trail({ node }: { node: TreeNode }) {
  const { specs, select } = useNav();
  return (
    <div className="crumbs">
      {ancestors(specs, node).map((a, i) => (
        <Fragment key={a.id}>
          {i > 0 && <span className="sep">›</span>}
          <button className={'seg' + (a.id === node.id ? ' cur' : '')} onClick={() => select(a.id)} title={a.label}>
            <small>{LEVEL[a.type]}</small>
            <span>
              {mark(a)} {a.label}
            </span>
          </button>
        </Fragment>
      ))}
    </div>
  );
}

// The trail back up to the goal, plus any other trail that reaches the same spec.
export function Crumbs({ node, page }: { node: TreeNode | null; page?: string | null }) {
  const { specs } = useNav();
  if (!node) {
    return (
      <div className="crumbs">
        <span className="seg cur">
          <small>{page === DESIGN ? 'Design' : 'Language'}</small>
          <span>{page === DESIGN ? 'Look, screens and flows' : 'Glossary'}</span>
        </span>
      </div>
    );
  }
  const others = Object.values(specs.tree.nodes).filter(x => x.id !== node.id && nodeKey(x) === nodeKey(node));
  return (
    <>
      <Trail node={node} />
      {others.length > 0 && (
        <div className="also">
          Also traced through:
          {others.map(o => (
            <Trail key={o.id} node={o} />
          ))}
        </div>
      )}
    </>
  );
}
