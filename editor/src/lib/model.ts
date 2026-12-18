import { readDesign, type Design } from './design';
import { parseFeature, type FeatureDoc, type Rule } from './gherkin';
import { parseYaml, type Warning, type YamlResult } from './yaml';

export interface Entry {
  path: string;
  text: string;
}

export type FileLevel = 'product' | 'capability' | 'behaviour' | 'other';

export interface SpecFile {
  path: string;
  folder: string;
  file: string;
  level: FileLevel;
  doc: FeatureDoc;
  warnings: Warning[];
}

export interface Goal {
  statement?: string;
  scale?: string;
  meter?: string;
  current?: string;
  target?: string;
}

export interface Impact {
  impact?: string;
  shown_by?: string;
  deliverables?: string | string[];
  assumption?: string;
}

export interface Actor {
  actor?: string;
  impacts?: Impact | Impact[];
}

export interface ImpactMap {
  goal?: Goal;
  actors?: Actor | Actor[];
  non_goals?: string | string[];
}

export type AvoidEntry = string | { word?: string; reason?: string };

export interface Term {
  term: string;
  context?: string;
  kind?: string;
  definition?: string;
  status?: string;
  has?: string | string[];
  belongs_to?: string | string[];
  instances?: string | string[];
  avoid?: AvoidEntry | AvoidEntry[];
}

export interface Avoided {
  word: string;
  reason?: string;
  term: string;
}

export interface Language {
  terms: Term[];
  byWord: Map<string, Term>;
  avoid: Map<string, Avoided>;
  re: RegExp | null;
  avoidRe: RegExp | null;
}

export type NodeType = 'goal' | 'product' | 'actor' | 'impact' | 'rule' | 'capability' | 'behaviour' | 'untraced';

export interface TreeNode {
  id: string;
  type: NodeType;
  label: string;
  parent: string | null;
  children: TreeNode[];
  problem: string | null;
  path?: string;
  cap?: string;
  rule?: Rule;
  impact?: Impact;
}

export interface Tree {
  nodes: Record<string, TreeNode>;
  roots: TreeNode[];
}

export interface Specs {
  files: Record<string, YamlResult>;
  features: SpecFile[];
  impactMap: ImpactMap | null;
  tree: Tree;
  lang: Language;
  design: Design;
}

export const GLOSSARY = 'language';
export const DESIGN = 'design';
export const DESIGN_FILE = 'design.yml';

export const LEVEL: Record<NodeType, string> = {
  goal: 'Goal',
  actor: 'Actor',
  impact: 'Impact',
  product: 'Product',
  rule: 'Product rule',
  capability: 'Capability',
  behaviour: 'Behaviour',
  untraced: 'Not traced',
};

export const STEP: Partial<Record<NodeType, number>> = { goal: 1, actor: 1, impact: 1, product: 2, rule: 2, capability: 2, behaviour: 3 };

export const mark = (n: TreeNode) => (n.problem ? '❌' : '✅');

export const list = <T,>(v: T | T[] | null | undefined): T[] => (v == null ? [] : Array.isArray(v) ? v : [v]);

export function loadSpecs(entries: Entry[]): Specs {
  const files: Record<string, YamlResult> = {};
  const features: SpecFile[] = [];
  for (const { path, text } of entries) {
    if (/\.ya?ml$/i.test(path) && !path.includes('/')) {
      files[path] = parseYaml(text);
    } else if (/\.feature$/i.test(path)) {
      const { doc, warnings } = parseFeature(text);
      const folder = path.includes('/') ? path.split('/')[0] : '';
      const file = path.split('/').pop() ?? path;
      const level: FileLevel = /\.product\.feature$/.test(file) ? 'product' : /\.capability\.feature$/.test(file) ? 'capability' : folder ? 'behaviour' : 'other';
      features.push({ path, folder, file, level, doc, warnings });
    }
  }
  features.sort((a, b) => a.path.localeCompare(b.path));
  const impactMap = (files['impact_map.yml']?.data as ImpactMap | null | undefined) ?? null;
  return {
    files,
    features,
    impactMap,
    tree: buildTree(features, impactMap),
    lang: buildLanguage(files['language.yml']),
    design: readDesign(files[DESIGN_FILE]?.data),
  };
}

// The page that shows a feature file.
export const fileNode = (specs: Specs, path: string): TreeNode | undefined =>
  Object.values(specs.tree.nodes).find(n => n.path === path && n.type !== 'rule');

// One tree from the goal down. A capability served by several impacts appears once under each.
function buildTree(features: SpecFile[], m: ImpactMap | null): Tree {
  const nodes: Record<string, TreeNode> = {};
  const roots: TreeNode[] = [];
  const add = (n: Omit<TreeNode, 'parent' | 'children'>, parent: TreeNode | null): TreeNode => {
    const node: TreeNode = { ...n, parent: parent ? parent.id : null, children: [] };
    nodes[node.id] = node;
    (parent ? parent.children : roots).push(node);
    return node;
  };
  const g: Goal = m?.goal ?? {};
  const caps = [...new Set(features.filter(f => f.folder).map(f => f.folder))].sort();
  const product = features.find(f => f.level === 'product');
  const rules = new Map(product ? product.doc.children.filter((c): c is Rule => c.type === 'rule').map(r => [r.name, r]) : []);
  const delivered = new Set<string>();
  const fileProblem = (f: SpecFile) => (f.warnings.length ? 'The file has problems.' : null);

  const goal = add({
    id: 'goal',
    type: 'goal',
    label: g.statement || 'No goal',
    problem: !m
      ? 'There is no specs/impact_map.yml.'
      : (['statement', 'scale', 'meter', 'target'] as const).filter(k => g[k] == null).map(k => `No ${k}.`).join(' ') || null,
  }, null);

  if (product) add({ id: 'goal/product', type: 'product', label: product.doc.name || product.file, path: product.path, problem: fileProblem(product) }, goal);

  const addCapability = (cap: string, parent: TreeNode) => {
    const file = features.find(f => f.folder === cap && f.level === 'capability');
    const problem = !caps.includes(cap) ? `There is no specs/${cap}/ folder.`
      : !file ? `There is no ${cap}.capability.feature.`
      : fileProblem(file);
    const node = add({ id: `${parent.id}/c:${cap}`, type: 'capability', label: file?.doc.name || cap, cap, path: file?.path, problem }, parent);
    for (const f of features.filter(f => f.folder === cap && f.level === 'behaviour')) {
      add({ id: `${node.id}/f:${f.path}`, type: 'behaviour', label: f.doc.name || f.file, path: f.path, problem: fileProblem(f) }, node);
    }
  };

  list(m?.actors).forEach((a, ai) => {
    a = a || {};
    const impacts = list(a.impacts);
    const actor = add({ id: `goal/a${ai}`, type: 'actor', label: a.actor || 'Unnamed actor', problem: impacts.length ? null : 'No impacts.' }, goal);
    impacts.forEach((im, ii) => {
      im = im || {};
      const ds = list(im.deliverables);
      const problem = [
        !im.shown_by && 'No product Rule shows it.',
        im.shown_by && !rules.has(im.shown_by) && 'Its product Rule does not exist.',
        !ds.length && 'No deliverables.',
      ].filter(Boolean).join(' ') || null;
      const impact = add({ id: `${actor.id}/i${ii}`, type: 'impact', label: im.impact || 'Unnamed impact', impact: im, problem }, actor);
      if (im.shown_by) {
        add({
          id: `${impact.id}/r`,
          type: 'rule',
          label: im.shown_by,
          rule: rules.get(im.shown_by),
          path: product?.path,
          problem: rules.has(im.shown_by) ? null : 'There is no product Rule with this name.',
        }, impact);
      }
      for (const d of ds) {
        delivered.add(d);
        addCapability(d, impact);
      }
    });
  });

  const orphans = caps.filter(c => !delivered.has(c));
  const loose = features.filter(f => f.level === 'other');
  if (orphans.length || loose.length) {
    const un = add({ id: 'untraced', type: 'untraced', label: 'Not traced to the goal', problem: 'No impact needs these.' }, null);
    orphans.forEach(c => addCapability(c, un));
    loose.forEach(f => add({ id: `untraced/f:${f.path}`, type: 'behaviour', label: f.doc.name || f.file, path: f.path, problem: 'Not in a capability folder.' }, un));
  }
  return { nodes, roots };
}

function buildLanguage(file: YamlResult | undefined): Language {
  const data = file?.data as { terms?: Term[] } | null | undefined;
  const terms = list(data?.terms).filter(t => t && t.term != null);
  const byWord = new Map<string, Term>();
  const avoid = new Map<string, Avoided>();
  for (const t of terms) {
    byWord.set(String(t.term).toLowerCase(), t);
    for (const a of list(t.avoid)) {
      const word = a && typeof a === 'object' ? a.word : a;
      const reason = a && typeof a === 'object' ? a.reason : undefined;
      if (word != null) avoid.set(String(word).toLowerCase(), { word: String(word), reason, term: t.term });
    }
  }
  return { terms, byWord, avoid, re: wordRe([...byWord.keys()]), avoidRe: wordRe([...avoid.keys()]) };
}

// Matches any of the words, including simple plurals, as whole words.
function wordRe(words: string[]): RegExp | null {
  if (!words.length) return null;
  const alt = [...words].sort((a, b) => b.length - a.length).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  return new RegExp(`(?<![\\w-])(?:${alt})(?:s|es)?(?![\\w-])`, 'gi');
}

export function lookup<T>(map: Map<string, T>, word: string): T | undefined {
  const w = word.toLowerCase();
  return map.get(w) ?? map.get(w.replace(/s$/, '')) ?? map.get(w.replace(/es$/, ''));
}

export function ancestors(specs: Specs, n: TreeNode): TreeNode[] {
  const out: TreeNode[] = [];
  for (let x: TreeNode | undefined = n; x; x = x.parent ? specs.tree.nodes[x.parent] : undefined) out.unshift(x);
  return out;
}

// Nodes with the same key are the same spec reached through different impacts.
export const nodeKey = (n: TreeNode) => n.type + ':' + (n.path || n.cap || n.label);

export const nodesOf = (specs: Specs, type: NodeType) => Object.values(specs.tree.nodes).filter(n => n.type === type);

export const featureAt = (specs: Specs, path: string | undefined) => (path ? specs.features.find(f => f.path === path) : undefined);

export function initialExpanded(specs: Specs): Set<string> {
  return new Set(Object.values(specs.tree.nodes).filter(n => ['goal', 'actor', 'impact', 'untraced'].includes(n.type)).map(n => n.id));
}

// All the spec text shown on a node's page, used to find the language it uses.
function nodeText(specs: Specs, n: TreeNode): string {
  const out: string[] = [];
  const push = (s: unknown) => {
    if (s != null) out.push(String(s));
  };
  const docText = (el: FeatureDoc | Rule | FeatureDoc['children'][number]) => {
    push(el.name);
    el.description.forEach(push);
    if ('steps' in el) {
      el.steps.forEach(s => {
        push(s.text);
        list(s.table).flat().forEach(push);
        push(s.docString);
      });
      el.examples.forEach(e => {
        push(e.name);
        e.rows.flat().forEach(push);
      });
    }
    if ('children' in el) el.children.forEach(docText);
  };
  if (n.type === 'rule') {
    if (n.rule) docText(n.rule);
  } else if (n.path) {
    const f = featureAt(specs, n.path);
    if (f) docText(f.doc);
  } else if (n.type === 'impact') {
    push(n.label);
    n.children.forEach(c => c.rule && docText(c.rule));
  } else if (n.type === 'actor') {
    push(n.label);
    n.children.forEach(c => push(c.label));
  } else if (n.type === 'goal') {
    Object.values(specs.impactMap?.goal ?? {}).forEach(push);
  }
  return out.join('\n');
}

export function languageOf(specs: Specs, n: TreeNode): { used: Term[]; avoided: Avoided[] } {
  const { terms, byWord, avoid, re, avoidRe } = specs.lang;
  const text = nodeText(specs, n);
  const used = new Set<Term>();
  if (re) for (const m of text.matchAll(re)) {
    const t = lookup(byWord, m[0]);
    if (t) used.add(t);
  }
  const avoided = new Map<string, Avoided>();
  if (avoidRe) for (const m of text.matchAll(avoidRe)) {
    const a = lookup(avoid, m[0]);
    if (a) avoided.set(a.word, a);
  }
  return { used: terms.filter(t => used.has(t)), avoided: [...avoided.values()] };
}
