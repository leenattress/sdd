import type { Warning } from './yaml';

export interface Step {
  keyword: string;
  text: string;
  line: number;
  table?: string[][];
  docString?: string;
}

interface Element {
  keyword: string;
  name: string;
  tags: string[];
  description: string[];
  line: number;
}

export interface Examples extends Element {
  rows: string[][];
}

export interface Scenario extends Element {
  type: 'scenario' | 'background';
  steps: Step[];
  examples: Examples[];
}

export interface Rule extends Element {
  type: 'rule';
  children: Scenario[];
}

export interface FeatureDoc extends Element {
  children: (Rule | Scenario)[];
}

export interface FeatureResult {
  doc: FeatureDoc;
  warnings: Warning[];
}

export function parseFeature(src: string): FeatureResult {
  const warnings: Warning[] = [];
  const feature: FeatureDoc = { keyword: '', name: '', tags: [], description: [], children: [], line: 0 };
  let tags: string[] = [];
  let rule: Rule | null = null;
  let scenario: Scenario | null = null;
  let examples: Examples | null = null;
  let step: Step | null = null;
  let doc: { fence: string; indent: number; lines: string[] } | null = null;
  // The element whose free-text description the next plain lines belong to.
  let target: Element | null = null;

  src.split(/\r?\n/).forEach((raw, index) => {
    const n = index + 1;
    const t = raw.trim();
    const indent = raw.length - raw.trimStart().length;

    if (doc) {
      if (t.startsWith(doc.fence)) {
        if (step) step.docString = doc.lines.join('\n');
        doc = null;
      } else {
        doc.lines.push(raw.slice(Math.min(doc.indent, indent)));
      }
      return;
    }
    if (!t) {
      if (target) target.description.push('');
      return;
    }
    if (t.startsWith('#')) return;
    if (t.startsWith('@')) {
      tags.push(...t.split(/\s+/).filter(x => x.startsWith('@')));
      target = null;
      return;
    }

    const kw = t.match(/^(Feature|Rule|Background|Scenario Outline|Scenario Template|Scenario|Examples|Scenarios|Example):\s*(.*)$/);
    if (kw) {
      const el: Element = { keyword: kw[1], name: kw[2], tags, description: [], line: n };
      tags = [];
      step = null;
      if (el.keyword === 'Feature') {
        Object.assign(feature, el);
        target = feature;
      } else if (el.keyword === 'Rule') {
        rule = { ...el, type: 'rule', children: [] };
        feature.children.push(rule);
        scenario = examples = null;
        target = rule;
      } else if (el.keyword === 'Examples' || el.keyword === 'Scenarios') {
        if (!scenario) {
          warnings.push({ line: n, message: 'Examples outside a scenario.' });
          target = null;
          return;
        }
        examples = { ...el, rows: [] };
        scenario.examples.push(examples);
        target = examples;
      } else {
        scenario = { ...el, type: el.keyword === 'Background' ? 'background' : 'scenario', steps: [], examples: [] };
        (rule ? rule.children : feature.children).push(scenario);
        examples = null;
        target = scenario;
      }
      return;
    }

    const st = t.match(/^(Given|When|Then|And|But|\*)\s+(.*)$/);
    if (st && scenario && !examples) {
      step = { keyword: st[1], text: st[2], line: n };
      scenario.steps.push(step);
      target = null;
      return;
    }
    if (t.startsWith('|')) {
      const cells = splitRow(t);
      if (examples) examples.rows.push(cells);
      else if (step) (step.table ??= []).push(cells);
      else warnings.push({ line: n, message: 'Table row with no step or Examples.' });
      target = null;
      return;
    }
    if ((t.startsWith('"""') || t.startsWith('```')) && step) {
      doc = { fence: t.slice(0, 3), indent, lines: [] };
      target = null;
      return;
    }
    if (target) target.description.push(t);
    else warnings.push({ line: n, message: `Line not understood: ${t}` });
  });

  if (!feature.keyword) warnings.push({ line: 1, message: 'No Feature: line.' });
  return { doc: feature, warnings };
}

function splitRow(t: string): string[] {
  const cells: string[] = [];
  let cur = '';
  for (let i = 1; i < t.length; i++) {
    const c = t[i];
    if (c === '\\' && i + 1 < t.length) {
      const next = t[++i];
      cur += next === 'n' ? '\n' : next;
    } else if (c === '|') {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += c;
    }
  }
  return cells;
}
