import type { YamlValue } from './yaml';

// specs/design.yml: the imperatives for how the app is presented. See .agents/skills/design-ux/SKILL.md.

export const PROPOSED = 'proposed';

export interface Look {
  id: string;
  name: string;
  must: string[];
  because: string;
  status?: string;
}

export interface Screen {
  id: string;
  name: string;
  layout: string[];
  controls: string[];
  because: string;
  status?: string;
}

export interface Flow {
  id: string;
  name: string;
  feature: string;
  screen: string;
  steps: string[];
  keys: string[];
  status?: string;
}

export interface Rejected {
  option: string;
  reason: string;
}

export interface Design {
  look: Look[];
  screens: Screen[];
  flows: Flow[];
  rejected: Rejected[];
}

export type Section = 'look' | 'screens' | 'flows';
export type DesignKey = `${Section | 'rejected'}:${string}`;

const str = (v: YamlValue | undefined): string => (v == null ? '' : typeof v === 'object' ? '' : String(v));
const strs = (v: YamlValue | undefined): string[] => (v == null ? [] : Array.isArray(v) ? v : [v]).map(str).filter(Boolean);
const obj = (v: YamlValue | undefined): Record<string, YamlValue> => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const items = (v: YamlValue | undefined) => (Array.isArray(v) ? v : v == null ? [] : [v]).map(obj);
const status = (v: YamlValue | undefined) => (str(v) ? { status: str(v) } : {});

export const emptyDesign = (): Design => ({ look: [], screens: [], flows: [], rejected: [] });

export function readDesign(data: YamlValue | undefined): Design {
  const d = obj(data);
  return {
    look: items(d.look).map(l => ({ id: str(l.id), name: str(l.name), must: strs(l.must), because: str(l.because), ...status(l.status) })),
    screens: items(d.screens).map(s => ({
      id: str(s.id),
      name: str(s.name),
      layout: strs(s.layout),
      controls: strs(s.controls),
      because: str(s.because),
      ...status(s.status),
    })),
    flows: items(d.flows).map(f => ({
      id: str(f.id),
      name: str(f.name),
      feature: str(f.feature),
      screen: str(f.screen),
      steps: strs(f.steps),
      keys: strs(f.keys),
      ...status(f.status),
    })),
    rejected: items(d.rejected).map(r => ({ option: str(r.option), reason: str(r.reason) })),
  };
}

// A readable, unused id from a name, e.g. "Add a task" -> "add-a-task".
export function idFor(name: string, taken: string[], fallback: string): string {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || fallback;
  let id = base;
  for (let n = 2; taken.includes(id); n++) id = `${base}-${n}`;
  return id;
}

// Problems per entry, keyed so the page can show them on the right card.
export function designProblems(d: Design, features: string[]): Map<DesignKey, string[]> {
  const out = new Map<DesignKey, string[]>();
  const add = (k: DesignKey, msg: string | false) => {
    if (msg) out.set(k, [...(out.get(k) ?? []), msg]);
  };
  const common = (section: Section, xs: { id: string; name: string }[]) => {
    const ids = xs.map(x => x.id);
    for (const x of xs) {
      const k: DesignKey = `${section}:${x.id}`;
      add(k, !x.id ? 'No id.' : ids.indexOf(x.id) !== ids.lastIndexOf(x.id) && `The id ${x.id} is used twice.`);
      add(k, !x.name.trim() && 'No name.');
    }
  };
  common('look', d.look);
  common('screens', d.screens);
  common('flows', d.flows);

  for (const l of d.look) add(`look:${l.id}`, !l.must.length && 'Say what it must be.');
  for (const s of d.screens) {
    const k: DesignKey = `screens:${s.id}`;
    add(k, !s.layout.length && !s.controls.length && 'Say what the screen holds.');
    add(k, !s.because.trim() && 'Say why, from a job, a volume or a Rule.');
  }
  const screenIds = d.screens.map(s => s.id);
  for (const f of d.flows) {
    const k: DesignKey = `flows:${f.id}`;
    add(k, !f.feature ? 'Not traced to a feature, so nothing in the specs needs it.' : !features.includes(f.feature) && `There is no specs/${f.feature}.`);
    add(k, !f.screen ? 'No screen.' : !screenIds.includes(f.screen) && `There is no screen ${f.screen}.`);
    add(k, !f.steps.length && 'No steps.');
  }
  d.rejected.forEach((r, i) => add(`rejected:${i}`, (!r.option.trim() || !r.reason.trim()) && 'Needs an option and why it lost.'));
  return out;
}

const HEADER = `# Design: the imperatives for how the app is presented. See .agents/skills/design-ux/SKILL.md.
# The feature files say what the app does. This file only says how it is presented.
# It never adds behaviour, and if it disagrees with a scenario, the scenario wins.
# Written by the design-ux skill and the editor. Edit it in the editor, or keep to this layout.
#
# look:      what the look Rules leave open. must: the imperatives for that area.
# screens:   one per screen or panel. layout: where things sit, in order. controls: what each
#            thing shows and when controls appear. because: the job, volume or Rule behind it.
# flows:     one per action. feature: the file under specs/ it serves. screen: where it starts.
#            steps: one interaction each, ending with what I see. keys: the keyboard route,
#            if it differs.
# rejected:  options considered and why they lost, so they aren't tried again.
# status:    proposed = suggested by the AI, not yet agreed by a person.
`;

// Writes the YAML subset that parseYaml reads. Every value sits in block context, one per line.
export function writeDesign(d: Design): string {
  const out: string[] = [HEADER];
  const field = (indent: string, key: string, value: string) => out.push(`${indent}${key}: ${quote(value)}`);
  const listField = (key: string, values: string[], optional = false) => {
    if (!values.length) {
      if (!optional) out.push(`    ${key}: []`);
      return;
    }
    out.push(`    ${key}:`);
    values.forEach(v => out.push(`      - ${quote(v)}`));
  };
  const section = <T,>(name: string, xs: T[], write: (x: T) => void) => {
    out.push(xs.length ? `${name}:` : `${name}: []`);
    xs.forEach(x => {
      out.push('');
      write(x);
    });
    out.push('');
  };
  const done = (s?: string) => s && field('    ', 'status', s);

  section('look', d.look, l => {
    field('  - ', 'id', l.id);
    field('    ', 'name', l.name);
    listField('must', l.must);
    field('    ', 'because', l.because);
    done(l.status);
  });
  section('screens', d.screens, s => {
    field('  - ', 'id', s.id);
    field('    ', 'name', s.name);
    listField('layout', s.layout);
    listField('controls', s.controls);
    field('    ', 'because', s.because);
    done(s.status);
  });
  section('flows', d.flows, f => {
    field('  - ', 'id', f.id);
    field('    ', 'name', f.name);
    field('    ', 'feature', f.feature);
    field('    ', 'screen', f.screen);
    listField('steps', f.steps);
    listField('keys', f.keys, true);
    done(f.status);
  });
  section('rejected', d.rejected, r => {
    field('  - ', 'option', r.option);
    field('    ', 'reason', r.reason);
  });
  return out.join('\n').replace(/\n+$/, '\n');
}

// Plain when the YAML subset would read it back unchanged, otherwise a JSON string, which is valid YAML.
function quote(s: string): string {
  const plain =
    s !== '' &&
    s === s.trim() &&
    !/[\n\r\t"]/.test(s) &&
    !/^[-?:,[\]{}#&*!|>'%@`]/.test(s) &&
    !/: |:$| #/.test(s) &&
    !/^(true|false|null|~)$/i.test(s) &&
    !/^-?\d+(\.\d+)?$/.test(s);
  return plain ? s : JSON.stringify(s);
}
