import { Fragment } from 'react';
import { LEVEL, featureAt, list, mark, nodesOf, type TreeNode } from '../lib/model';
import { useNav } from '../nav';
import { AssumptionBadge, NodeLink, Notices, Problem } from './common';
import { FeatureView, RuleView } from './Gherkin';

export function Pane({ node }: { node: TreeNode }) {
  const { specs } = useNav();
  switch (node.type) {
    case 'goal':
      return <GoalView node={node} />;
    case 'actor':
      return <><Problem node={node} /><ActorView node={node} /></>;
    case 'impact':
      return <><Problem node={node} /><ImpactView node={node} /></>;
    case 'rule':
      return <><Problem node={node} /><RuleNodeView node={node} /></>;
    case 'product':
    case 'capability':
    case 'behaviour': {
      const f = featureAt(specs, node.path);
      return (
        <>
          <Problem node={node} />
          {f ? <FeatureView file={f} node={node} /> : <><p className="lvl">{LEVEL[node.type]}</p><h2>{node.label}</h2></>}
        </>
      );
    }
    case 'untraced':
      return (
        <>
          <p className="lvl">Not traced</p>
          <h2>Not traced to the goal</h2>
          <p>No impact in the impact map lists these as a deliverable. Either an impact needs them and the map is missing it, or they shouldn't be built.</p>
          <p>{node.children.map(c => <NodeLink key={c.id} node={c} />)}</p>
        </>
      );
  }
}

function GoalView({ node }: { node: TreeNode }) {
  const { specs } = useNav();
  const file = specs.files['impact_map.yml'];
  if (!file) {
    return (
      <>
        <p className="lvl">Goal</p>
        <h2>No impact map</h2>
        <p>There is no <code>specs/impact_map.yml</code>, so nothing can be traced to a goal. Everything is listed under Not traced.</p>
      </>
    );
  }
  const m = specs.impactMap ?? {};
  const g = m.goal ?? {};
  const actors = node.children.filter(c => c.type === 'actor');
  const product = node.children.find(c => c.type === 'product');
  const broken = Object.values(specs.tree.nodes).filter(x => x.problem && x.id !== 'goal');
  return (
    <>
      <p className="lvl">Goal</p>
      <Notices file="impact_map.yml" warnings={file.warnings} />
      <div className="card">
        <p className="goal">{mark(node)} {g.statement}</p>
        <dl>
          {(['scale', 'meter', 'current', 'target'] as const).filter(k => g[k] != null).map(k => (
            <Fragment key={k}>
              <dt>{k}</dt>
              <dd>{String(g[k])}</dd>
            </Fragment>
          ))}
        </dl>
      </div>
      <Problem node={node} />
      <h3>Who has to change for this to happen</h3>
      <p>{actors.length ? actors.map(a => <NodeLink key={a.id} node={a} />) : <span className="muted">No actors.</span>}</p>
      {product && (
        <>
          <h3>Product</h3>
          <p>
            <NodeLink node={product} /> <span className="muted">The product journeys. Each product rule shows one impact.</span>
          </p>
        </>
      )}
      {broken.length ? (
        <>
          <h3>❌ {broken.length} broken link{broken.length > 1 ? 's' : ''}</h3>
          <ul>
            {broken.map(b => (
              <li key={b.id}>
                <NodeLink node={b} variant="link" /> <span className="muted">{LEVEL[b.type]}. {b.problem}</span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <h3>✅ Every capability traces to the goal</h3>
      )}
      <h3>Non-goals</h3>
      <p className="muted">Nothing at any level may describe these.</p>
      <ul>{list(m.non_goals).map((x, i) => <li key={i}>{x}</li>)}</ul>
    </>
  );
}

function ActorView({ node }: { node: TreeNode }) {
  return (
    <>
      <p className="lvl">Actor</p>
      <h2>{node.label}</h2>
      <h3>Impacts</h3>
      <p className="muted">How this person's behaviour has to change for the goal to be met.</p>
      <ul>
        {node.children.map(i => (
          <li key={i.id}>
            {mark(i)} <NodeLink node={i} variant="link" />
            {i.impact?.assumption && <> <AssumptionBadge /></>}
          </li>
        ))}
      </ul>
    </>
  );
}

function ImpactView({ node }: { node: TreeNode }) {
  const rule = node.children.find(c => c.type === 'rule');
  const caps = node.children.filter(c => c.type === 'capability');
  return (
    <>
      <p className="lvl">Impact</p>
      <h2>{node.label}</h2>
      {node.impact?.assumption && (
        <p>
          <AssumptionBadge /> <span className="muted">We believe this moves the goal but haven't shown it yet.</span>
        </p>
      )}
      <h3>Delivered by</h3>
      <p>
        {caps.length
          ? caps.map(c => <span key={c.id}>{mark(c)} <NodeLink node={c} /> </span>)
          : <>❌ <span className="muted">No capabilities.</span></>}
      </p>
      <h3>Shown by</h3>
      {rule?.rule ? (
        <>
          <p className="muted">The product rule that proves this impact is supported.</p>
          <RuleView rule={rule.rule} isProduct />
        </>
      ) : (
        <p>❌ <span className="muted">No product rule.</span></p>
      )}
    </>
  );
}

function RuleNodeView({ node }: { node: TreeNode }) {
  const { specs } = useNav();
  const product = nodesOf(specs, 'product')[0];
  return (
    <>
      <p className="lvl">Product rule</p>
      {!node.rule ? (
        <h2>{node.label}</h2>
      ) : (
        <>
          {product && <p className="muted">From <NodeLink node={product} /></p>}
          <RuleView rule={node.rule} isProduct />
        </>
      )}
    </>
  );
}
