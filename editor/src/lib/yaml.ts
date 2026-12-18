// Reads the subset of YAML used by specs/*.yml: block maps and lists, flow [...] and {...},
// quoted strings, comments and block scalars.

export type YamlValue = string | number | boolean | null | YamlValue[] | { [key: string]: YamlValue };

export interface Warning {
  line: number;
  message: string;
}

export interface YamlResult {
  data: YamlValue;
  warnings: Warning[];
}

interface Line {
  indent: number;
  text: string;
  n: number;
}

interface Cursor {
  s: string;
  pos: number;
  n: number;
}

// Marks a block scalar so it is returned as-is rather than parsed as a plain scalar.
const BLOCK = '\u0000';

export function parseYaml(src: string): YamlResult {
  const warnings: Warning[] = [];
  const warn = (line: number, message: string) => warnings.push({ line, message });
  const lines: Line[] = [];
  src.split(/\r?\n/).forEach((raw, n) => {
    const text = stripComment(raw).replace(/\s+$/, '');
    if (text.trim()) lines.push({ indent: text.length - text.trimStart().length, text: text.trim(), n: n + 1 });
  });

  const keyRe = /^("(?:[^"\\]|\\.)*"|'(?:[^']|'')*'|[^'"[{\s][^:]*?)\s*:(?:\s+|$)(.*)$/;
  const isSeq = (t: string) => t === '-' || t.startsWith('- ');
  let i = 0;

  const node = (): YamlValue => (isSeq(lines[i].text) ? seq(lines[i].indent) : map(lines[i].indent));

  function continued(value: string, indent: number): string {
    if (/^['"[{]/.test(value)) return value;
    if (/^[|>][-+]?$/.test(value)) {
      const parts: string[] = [];
      while (i < lines.length && lines[i].indent > indent) parts.push(lines[i++].text);
      return BLOCK + parts.join(value[0] === '|' ? '\n' : ' ');
    }
    while (i < lines.length && lines[i].indent > indent && !keyRe.test(lines[i].text) && !isSeq(lines[i].text)) {
      value += ' ' + lines[i++].text;
    }
    return value;
  }

  function seq(indent: number): YamlValue[] {
    const out: YamlValue[] = [];
    while (i < lines.length && lines[i].indent === indent && isSeq(lines[i].text)) {
      const line = lines[i];
      const rest = line.text.slice(1).trimStart();
      if (!rest) {
        i++;
        out.push(i < lines.length && lines[i].indent > indent ? node() : null);
      } else if (isSeq(rest) || keyRe.test(rest)) {
        lines[i] = { indent: indent + line.text.length - rest.length, text: rest, n: line.n };
        out.push(node());
      } else {
        i++;
        out.push(scalar(continued(rest, indent), line.n));
      }
    }
    return out;
  }

  function map(indent: number): { [key: string]: YamlValue } {
    const out: { [key: string]: YamlValue } = {};
    while (i < lines.length && lines[i].indent === indent && !isSeq(lines[i].text)) {
      const line = lines[i++];
      const m = line.text.match(keyRe);
      if (!m) {
        warn(line.n, 'Could not read this line.');
        continue;
      }
      const key = unquote(m[1].trim());
      const value = m[2].trim();
      if (value) out[key] = scalar(continued(value, indent), line.n);
      else if (i < lines.length && (lines[i].indent > indent || (lines[i].indent === indent && isSeq(lines[i].text)))) out[key] = node();
      else out[key] = null;
    }
    return out;
  }

  function scalar(s: string, n: number): YamlValue {
    if (s[0] === BLOCK) return s.slice(1);
    if (s[0] === '[' || s[0] === '{') {
      const p: Cursor = { s, pos: 0, n };
      const value = flow(p);
      if (s.slice(p.pos).trim()) warn(n, 'Unexpected text after the closing bracket.');
      return value;
    }
    if (s[0] === '"' || s[0] === "'") return unquote(s);
    if (/^(true|false)$/i.test(s)) return s.toLowerCase() === 'true';
    if (/^(null|~)$/.test(s)) return null;
    if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
    return s;
  }

  function flow(p: Cursor): YamlValue {
    skip(p);
    const open = p.s[p.pos];
    if (open !== '[' && open !== '{') return flowItem(p, ',]}');
    p.pos++;
    const close = open === '[' ? ']' : '}';
    const arr: YamlValue[] = [];
    const obj: { [key: string]: YamlValue } = {};
    const out = open === '[' ? arr : obj;
    let last: string | null = null;
    for (;;) {
      skip(p);
      if (p.pos >= p.s.length) {
        warn(p.n, `Missing "${close}".`);
        return out;
      }
      if (p.s[p.pos] === close) {
        p.pos++;
        return out;
      }
      if (open === '[') {
        arr.push(flowItem(p, ',]'));
      } else {
        const key = flowItem(p, ',}:');
        skip(p);
        if (p.s[p.pos] === ':') {
          p.pos++;
          last = String(key);
          obj[last] = flowItem(p, ',}');
        } else if (last !== null && typeof obj[last] === 'string') {
          warn(p.n, `Unquoted comma in "${last}". A YAML parser would end the value at the comma, so quote it.`);
          obj[last] = `${obj[last]}, ${key}`;
        } else {
          obj[String(key)] = null;
        }
      }
      skip(p);
      if (p.s[p.pos] === ',') p.pos++;
    }
  }

  function flowItem(p: Cursor, stops: string): YamlValue {
    skip(p);
    const c = p.s[p.pos];
    if (c === '[' || c === '{') return flow(p);
    if (c === '"' || c === "'") {
      let j = p.pos + 1;
      while (j < p.s.length) {
        if (p.s[j] === c) {
          if (c === "'" && p.s[j + 1] === "'") {
            j += 2;
            continue;
          }
          break;
        }
        if (c === '"' && p.s[j] === '\\') j++;
        j++;
      }
      const raw = p.s.slice(p.pos, j + 1);
      p.pos = j + 1;
      return unquote(raw);
    }
    let j = p.pos;
    while (j < p.s.length) {
      const ch = p.s[j];
      if (ch === ':' && stops.includes(':') && /[\s,}]|^$/.test(p.s[j + 1] || '')) break;
      if (ch !== ':' && stops.includes(ch)) break;
      j++;
    }
    const raw = p.s.slice(p.pos, j).trim();
    p.pos = j;
    return scalar(raw, p.n);
  }

  function skip(p: Cursor) {
    while (p.pos < p.s.length && /\s/.test(p.s[p.pos])) p.pos++;
  }

  const data = lines.length ? node() : null;
  if (i < lines.length) warn(lines[i].n, 'Unexpected indentation. The rest of the file was not read.');
  return { data, warnings };
}

function stripComment(line: string): string {
  let quote: string | null = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quote) {
      if (c === '\\' && quote === '"') i++;
      else if (c === quote) {
        if (quote === "'" && line[i + 1] === "'") i++;
        else quote = null;
      }
    } else if ((c === "'" || c === '"') && (i === 0 || /[\s[{,:]/.test(line[i - 1]))) {
      quote = c;
    } else if (c === '#' && (i === 0 || /\s/.test(line[i - 1]))) {
      return line.slice(0, i);
    }
  }
  return line;
}

function unquote(s: string): string {
  if (s.length >= 2 && s[0] === "'" && s.endsWith("'")) return s.slice(1, -1).replace(/''/g, "'");
  if (s.length >= 2 && s[0] === '"' && s.endsWith('"')) {
    try {
      return JSON.parse(s) as string;
    } catch {
      return s.slice(1, -1);
    }
  }
  return s;
}
