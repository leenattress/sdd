import { LEVEL, ancestors, mark, type TreeNode } from '../lib/model';
import { useNav } from '../nav';
import { AssumptionBadge } from './common';

interface Props {
  current: TreeNode | null;
  expanded: Set<string>;
  onToggle: (id: string) => void;
}

export function Tree({ current, expanded, onToggle }: Props) {
  const { specs, select } = useNav();
  const onPath = new Set(current ? ancestors(specs, current).map(a => a.id) : []);

  const row = (n: TreeNode) => {
    const open = expanded.has(n.id);
    const cls = ['row', n.id === current?.id && 'on', onPath.has(n.id) && 'path'].filter(Boolean).join(' ');
    return (
      <li key={n.id}>
        <div className={cls}>
          {n.children.length ? (
            <button className="caret" onClick={() => onToggle(n.id)} aria-label={open ? 'Collapse' : 'Expand'}>
              {open ? '▾' : '▸'}
            </button>
          ) : (
            <span className="caret" />
          )}
          <button className="node" onClick={() => select(n.id)} title={n.label + (n.problem ? '\n' + n.problem : '')}>
            <small>{LEVEL[n.type]}</small>
            <span className="lbl">
              {mark(n)} {n.label}
              {n.impact?.assumption && <> <AssumptionBadge /></>}
            </span>
          </button>
        </div>
        {n.children.length > 0 && open && <ul>{n.children.map(row)}</ul>}
      </li>
    );
  };

  return <ul className="t">{specs.tree.roots.map(row)}</ul>;
}
