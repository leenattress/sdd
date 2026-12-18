import { useState, type ReactNode } from 'react';
import { PROPOSED, designProblems, idFor, type Design, type Flow, type Look, type Screen, type Section } from '../lib/design';
import { DESIGN_FILE, fileNode } from '../lib/model';
import { useNav } from '../nav';
import { Notices } from './common';

interface Props {
  design: Design;
  onChange: (d: Design) => void;
  canSave: boolean;
}

type Editing = `${Section}/${number}` | null;

export function DesignPage({ design, onChange, canSave }: Props) {
  const { specs } = useNav();
  const [editing, setEditing] = useState<Editing>(null);
  const problems = designProblems(design, specs.features.map(f => f.path));
  const file = specs.files[DESIGN_FILE];
  const proposed = [...design.look, ...design.screens, ...design.flows].filter(x => x.status === PROPOSED).length;
  const problemCount = [...problems.values()].reduce((n, p) => n + p.length, 0);

  const set = <K extends keyof Design>(k: K, xs: Design[K]) => onChange({ ...design, [k]: xs });
  const update = <K extends Section>(k: K, i: number, patch: Partial<Design[K][number]>) =>
    set(k, design[k].map((x, j) => (j === i ? { ...x, ...patch } : x)) as Design[K]);
  const remove = (k: Section, i: number, what: string) => {
    if (!confirm(`Delete ${what}?`)) return;
    set(k, design[k].filter((_, j) => j !== i) as Design[typeof k]);
    setEditing(null);
  };
  const move = (k: Section, i: number, by: number) => {
    const xs = [...design[k]];
    [xs[i], xs[i + by]] = [xs[i + by], xs[i]];
    set(k, xs as Design[typeof k]);
  };
  const append = <K extends Section>(k: K, x: Design[K][number]) => {
    set(k, [...design[k], x] as Design[K]);
    setEditing(`${k}/${design[k].length}`);
  };

  const cards = <K extends Section>(k: K, what: string, view: (x: Design[K][number]) => ReactNode, form: (x: Design[K][number], i: number) => ReactNode) =>
    (design[k] as Design[K][number][]).map((x, i) => {
      const key: Editing = `${k}/${i}`;
      return (
        <Card
          key={i}
          id={`${k}-${x.id}`}
          status={x.status}
          problems={problems.get(`${k}:${x.id}`)}
          editing={editing === key}
          onEdit={() => setEditing(key)}
          onDone={() => setEditing(null)}
          onDelete={() => remove(k, i, `the ${what} ${x.name || x.id}`)}
          onConfirm={() => update(k, i, { status: undefined } as Partial<Design[K][number]>)}
          onUp={i > 0 ? () => move(k, i, -1) : undefined}
          onDown={i < design[k].length - 1 ? () => move(k, i, 1) : undefined}
          view={view(x)}
          form={form(x, i)}
        />
      );
    });

  return (
    <>
      <p className="lvl">Design</p>
      {file && <Notices file={DESIGN_FILE} warnings={file.warnings} />}
      <p className="muted">
        How the app is presented: the look, what each screen holds, and the steps for every action. It never adds behaviour; if it disagrees with a
        scenario, the scenario wins.
      </p>
      {!file && (
        <div className="notice">
          There is no <code>specs/{DESIGN_FILE}</code> yet. Run the <code>design-ux</code> skill to work it out with the AI, or add to it here.
          {canSave ? ' Saving creates the file.' : ' Saving downloads the file for you to put in specs/.'}
        </div>
      )}
      <p className="summary">
        {count(design.look.length, 'look area')}, {count(design.screens.length, 'screen')}, {count(design.flows.length, 'flow')}
        {proposed > 0 && <span className="badge warn">{proposed} proposed to agree</span>}
        {problemCount > 0 && <span className="badge bad">❌ {count(problemCount, 'problem')}</span>}
      </p>

      <SectionBlock
        title="Look"
        hint="What the look Rules leave open: where the accent goes, which font size is for what, density, icons or words."
        addLabel="Add a look area"
        onAdd={() => append('look', { id: idFor('', design.look.map(x => x.id), 'look'), name: '', must: [], because: '' })}
      >
        {cards(
          'look',
          'look area',
          l => <LookView look={l} />,
          (l, i) => <LookForm look={l} taken={design.look.map(x => x.id)} onChange={p => update('look', i, p)} />,
        )}
      </SectionBlock>

      <SectionBlock
        title="Screens"
        hint="One per screen or panel: where things sit, and what each thing shows and when."
        addLabel="Add a screen"
        onAdd={() => append('screens', { id: idFor('', design.screens.map(x => x.id), 'screen'), name: '', layout: [], controls: [], because: '' })}
      >
        {cards(
          'screens',
          'screen',
          s => <ScreenView screen={s} />,
          (s, i) => <ScreenForm screen={s} taken={design.screens.map(x => x.id)} onChange={p => update('screens', i, p)} />,
        )}
      </SectionBlock>

      <SectionBlock
        title="Flows"
        hint="One per action. Each step is one interaction, so the number of steps is the interaction count."
        addLabel="Add a flow"
        onAdd={() => append('flows', { id: idFor('', design.flows.map(x => x.id), 'flow'), name: '', feature: '', screen: '', steps: [], keys: [] })}
      >
        {cards(
          'flows',
          'flow',
          f => <FlowView flow={f} screens={design.screens} />,
          (f, i) => <FlowForm flow={f} taken={design.flows.map(x => x.id)} screens={design.screens} onChange={p => update('flows', i, p)} />,
        )}
      </SectionBlock>

      <section className="dsection">
        <h2>
          Rejected <small>{design.rejected.length}</small>
        </h2>
        <p className="muted">Options considered and why they lost, so they aren't tried again.</p>
        {design.rejected.map((r, i) => (
          <div key={i} className="form">
            <div className="rejected">
              <input value={r.option} placeholder="Option" aria-label={`Rejected option ${i + 1}`} onChange={e => setRejected(i, { option: e.target.value })} />
              <input value={r.reason} placeholder="Why it lost" aria-label={`Why option ${i + 1} lost`} onChange={e => setRejected(i, { reason: e.target.value })} />
              <button className="btn icon" aria-label={`Remove rejected option ${i + 1}`} onClick={() => set('rejected', design.rejected.filter((_, j) => j !== i))}>
                ×
              </button>
            </div>
            {problems.get(`rejected:${i}`)?.map(p => (
              <p key={p} className="problems">
                ❌ {p}
              </p>
            ))}
          </div>
        ))}
        <button className="btn" onClick={() => set('rejected', [...design.rejected, { option: '', reason: '' }])}>
          + Add a rejected option
        </button>
      </section>
    </>
  );

  function setRejected(i: number, p: Partial<Design['rejected'][number]>) {
    set('rejected', design.rejected.map((r, j) => (j === i ? { ...r, ...p } : r)));
  }
}

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

function SectionBlock({ title, hint, onAdd, addLabel, children }: { title: string; hint: string; onAdd: () => void; addLabel: string; children: ReactNode[] }) {
  return (
    <section className="dsection">
      <h2>
        {title} <small>{children.length}</small>
      </h2>
      <p className="muted">{hint}</p>
      {children.length > 0 && <ol className="dlist">{children}</ol>}
      <button className="btn" onClick={onAdd}>
        + {addLabel}
      </button>
    </section>
  );
}

interface CardProps {
  id?: string;
  status?: string;
  problems?: string[];
  editing: boolean;
  view: ReactNode;
  form: ReactNode;
  onEdit: () => void;
  onDone: () => void;
  onDelete: () => void;
  onConfirm: () => void;
  onUp?: () => void;
  onDown?: () => void;
}

function Card({ id, status, problems, editing, view, form, onEdit, onDone, onDelete, onConfirm, onUp, onDown }: CardProps) {
  const isProposed = status === PROPOSED;
  return (
    <li id={id} className={'dcard' + (editing ? ' editing' : '') + (isProposed ? ' proposed' : '')}>
      <div className="dbody">
        {editing ? (
          <>
            {form}
            <div className="dfoot">
              <button className="btn primary" onClick={onDone}>
                Done
              </button>
              <button className="btn danger" onClick={onDelete}>
                Delete
              </button>
            </div>
          </>
        ) : (
          view
        )}
        {problems?.length ? (
          <ul className="problems">
            {problems.map((p, i) => (
              <li key={i}>❌ {p}</li>
            ))}
          </ul>
        ) : null}
      </div>
      {!editing && (
        <div className="dactions">
          {isProposed && (
            <button className="btn" onClick={onConfirm} title="Agree with what the AI proposed">
              Agree
            </button>
          )}
          <button className="btn" onClick={onEdit}>
            Edit
          </button>
          {(onUp || onDown) && (
            <span className="order">
              <button className="btn icon" onClick={onUp} disabled={!onUp} aria-label="Move up">
                ↑
              </button>
              <button className="btn icon" onClick={onDown} disabled={!onDown} aria-label="Move down">
                ↓
              </button>
            </span>
          )}
        </div>
      )}
    </li>
  );
}

function Title({ name, id, status, none }: { name: string; id: string; status?: string; none: string }) {
  return (
    <>
      <p className="dtitle">
        {name || <span className="muted">{none}</span>} {status === PROPOSED && <span className="badge warn">proposed</span>}
      </p>
      <p className="meta">{id}</p>
    </>
  );
}

function Lines({ label, lines, ordered }: { label: string; lines: string[]; ordered?: boolean }) {
  if (!lines.length) return null;
  const items = lines.map((l, i) => <li key={i}>{l}</li>);
  return (
    <>
      <p className="meta dlabel">{label}</p>
      {ordered ? <ol className="imperatives">{items}</ol> : <ul className="imperatives">{items}</ul>}
    </>
  );
}

const lowerFirst = (s: string) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
const Because = ({ text }: { text: string }) => (text ? <p className="because">Because {lowerFirst(text)}</p> : null);

function LookView({ look: l }: { look: Look }) {
  return (
    <>
      <Title name={l.name} id={l.id} status={l.status} none="No name yet" />
      <Lines label="Must" lines={l.must} />
      <Because text={l.because} />
    </>
  );
}

function ScreenView({ screen: s }: { screen: Screen }) {
  return (
    <>
      <Title name={s.name} id={s.id} status={s.status} none="No name yet" />
      <Lines label="Layout" lines={s.layout} />
      <Lines label="Controls" lines={s.controls} />
      <Because text={s.because} />
    </>
  );
}

function FlowView({ flow: f, screens }: { flow: Flow; screens: Screen[] }) {
  const { specs, select } = useNav();
  const node = f.feature ? fileNode(specs, f.feature) : undefined;
  const screen = screens.find(s => s.id === f.screen);
  return (
    <>
      <Title name={f.name} id={f.id} status={f.status} none="No name yet" />
      <p className="refs">
        <span className="meta">Serves</span>{' '}
        {node ? (
          <button className="chip" onClick={() => select(node.id)}>
            {f.feature}
          </button>
        ) : (
          <span className="chip missing">{f.feature || 'no feature'}</span>
        )}{' '}
        <span className="meta">from</span>{' '}
        {screen ? (
          <button className="chip" onClick={() => document.getElementById(`screens-${screen.id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })}>
            {screen.name || screen.id}
          </button>
        ) : (
          <span className="chip missing">{f.screen || 'no screen'}</span>
        )}
      </p>
      <Lines label={count(f.steps.length, 'step')} lines={f.steps} ordered />
      <Lines label="Keyboard" lines={f.keys} ordered />
    </>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span className="flabel">
        {label} {hint && <small>{hint}</small>}
      </span>
      {children}
    </label>
  );
}

// One imperative per line. Keeps the raw text while typing so blank lines don't vanish under the cursor.
function LinesField({ label, hint, lines, onChange }: { label: string; hint: string; lines: string[]; onChange: (lines: string[]) => void }) {
  const [text, setText] = useState(lines.join('\n'));
  return (
    <Field label={label} hint={hint}>
      <textarea
        rows={Math.max(3, lines.length + 1)}
        value={text}
        onChange={e => {
          setText(e.target.value);
          onChange(e.target.value.split('\n').map(l => l.trim()).filter(Boolean));
        }}
      />
    </Field>
  );
}

function NameAndId({ name, id, taken, fallback, onChange }: { name: string; id: string; taken: string[]; fallback: string; onChange: (p: { name?: string; id?: string }) => void }) {
  const others = taken.filter(t => t !== id);
  // Follow the name only while the id is still the one derived from it, so renaming never breaks a reference.
  const derived = idFor(name, others, fallback) === id;
  return (
    <>
      <Field label="Name">
        <input value={name} autoFocus onChange={e => onChange(derived ? { name: e.target.value, id: idFor(e.target.value, others, fallback) } : { name: e.target.value })} />
      </Field>
      <p className="meta">id: {id}</p>
    </>
  );
}

function LookForm({ look: l, taken, onChange }: { look: Look; taken: string[]; onChange: (p: Partial<Look>) => void }) {
  return (
    <div className="form">
      <NameAndId name={l.name} id={l.id} taken={taken} fallback="look" onChange={onChange} />
      <LinesField label="Must" hint="One imperative per line" lines={l.must} onChange={must => onChange({ must })} />
      <Field label="Because" hint="The job, volume or Rule behind it">
        <textarea rows={2} value={l.because} onChange={e => onChange({ because: e.target.value })} />
      </Field>
    </div>
  );
}

function ScreenForm({ screen: s, taken, onChange }: { screen: Screen; taken: string[]; onChange: (p: Partial<Screen>) => void }) {
  return (
    <div className="form">
      <NameAndId name={s.name} id={s.id} taken={taken} fallback="screen" onChange={onChange} />
      <LinesField label="Layout" hint="Where things sit, in order, one per line" lines={s.layout} onChange={layout => onChange({ layout })} />
      <LinesField label="Controls" hint="What each thing shows and when, one per line" lines={s.controls} onChange={controls => onChange({ controls })} />
      <Field label="Because" hint="The job, volume or Rule behind it">
        <textarea rows={2} value={s.because} onChange={e => onChange({ because: e.target.value })} />
      </Field>
    </div>
  );
}

function FlowForm({ flow: f, taken, screens, onChange }: { flow: Flow; taken: string[]; screens: Screen[]; onChange: (p: Partial<Flow>) => void }) {
  const { specs } = useNav();
  const paths = specs.features.filter(x => x.folder).map(x => x.path);
  return (
    <div className="form">
      <NameAndId name={f.name} id={f.id} taken={taken} fallback="flow" onChange={onChange} />
      <Field label="Feature" hint="The file under specs/ this action comes from">
        <select value={f.feature} onChange={e => onChange({ feature: e.target.value })}>
          <option value="">Choose a feature</option>
          {f.feature && !paths.includes(f.feature) && <option value={f.feature}>{f.feature} (not found)</option>}
          {paths.map(p => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </Field>
      <Field label="Starts on">
        <select value={f.screen} onChange={e => onChange({ screen: e.target.value })}>
          <option value="">Choose a screen</option>
          {f.screen && !screens.some(s => s.id === f.screen) && <option value={f.screen}>{f.screen} (not found)</option>}
          {screens.map(s => (
            <option key={s.id} value={s.id}>
              {s.name || s.id}
            </option>
          ))}
        </select>
      </Field>
      <LinesField label="Steps" hint="One interaction per line, ending with what I see" lines={f.steps} onChange={steps => onChange({ steps })} />
      <LinesField label="Keyboard" hint="Only if the keyboard route differs" lines={f.keys} onChange={keys => onChange({ keys })} />
    </div>
  );
}

export function DesignHelp() {
  return (
    <>
      <h3>Design</h3>
      <p className="muted">
        Saved as <code>specs/{DESIGN_FILE}</code>. <code>align-app</code> builds the presentation from it, and only for what the scenarios already
        require.
      </p>
      <h3>Reading order</h3>
      <ol className="help">
        <li>Look says what the look Rules leave open.</li>
        <li>Screens say where things sit and which controls show when.</li>
        <li>Flows say the exact steps for every action, each traced to its feature.</li>
      </ol>
      <h3>Good imperatives</h3>
      <p className="muted">One thing each, specific enough to fail a screenshot: "The add field sits at the top and has focus when the app opens".</p>
      <h3>Changing it</h3>
      <p className="muted">
        Run the <code>design-ux</code> skill to explore options with the AI. Anything it suggests is marked proposed until you agree it here.
      </p>
    </>
  );
}
