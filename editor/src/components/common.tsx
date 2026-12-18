import type { Warning } from '../lib/yaml';
import type { TreeNode } from '../lib/model';
import { useNav } from '../nav';

export function NodeLink({ node, variant = 'chip' }: { node: TreeNode; variant?: 'chip' | 'link' }) {
  const { select } = useNav();
  return (
    <button className={variant} onClick={() => select(node.id)}>
      {node.label}
    </button>
  );
}

export function AssumptionBadge() {
  return <span className="badge warn">assumption</span>;
}

export function Problem({ node }: { node: TreeNode }) {
  return node.problem ? <div className="notice">❌ {node.problem}</div> : null;
}

export function Notices({ file, warnings }: { file: string; warnings: Warning[] }) {
  if (!warnings.length) return null;
  return (
    <div className="notice">
      <span className="badge warn">
        {warnings.length} problem{warnings.length > 1 ? 's' : ''}
      </span>{' '}
      in {file}
      <ul>
        {warnings.map((w, i) => (
          <li key={i}>
            Line {w.line}: {w.message}
          </li>
        ))}
      </ul>
    </div>
  );
}
