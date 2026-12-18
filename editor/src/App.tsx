import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Crumbs, Guide } from './components/Crumbs';
import { DesignHelp, DesignPage } from './components/Design';
import { Glossary } from './components/Glossary';
import { LanguagePanel } from './components/LanguagePanel';
import { Pane } from './components/Pane';
import { Tree } from './components/Tree';
import { writeDesign, type Design } from './lib/design';
import { canWrite, downloadFile, pickSpecsFolder, readSpecsFolder, writeSpecFile, type Folder } from './lib/folder';
import { DESIGN, DESIGN_FILE, GLOSSARY, ancestors, initialExpanded, loadSpecs, type Entry, type Specs } from './lib/model';
import { NavContext, type Nav } from './nav';

export interface Loaded {
  specs: Specs;
  folder: string;
  selected?: string;
  entries?: Entry[];
  dir?: FileSystemDirectoryHandle;
}

export default function App({ initial }: { initial?: Loaded }) {
  const [loaded, setLoaded] = useState<Loaded | null>(initial ?? null);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(initial?.selected ?? 'goal');
  const [expanded, setExpanded] = useState(() => (initial ? withPath(initial.specs, initialExpanded(initial.specs), initial.selected) : new Set<string>()));
  const [query, setQuery] = useState('');
  const [context, setContext] = useState('');
  const [design, setDesign] = useState<Design | null>(initial?.specs.design ?? null);
  const [dirty, setDirty] = useState(false);
  const [saveNote, setSaveNote] = useState('');
  const paneRef = useRef<HTMLElement>(null);

  const specs = loaded?.specs;
  const page = selected === GLOSSARY || selected === DESIGN ? selected : null;
  const node = specs && !page ? specs.tree.nodes[selected] ?? specs.tree.roots[0] ?? null : null;

  const nav = useMemo<Nav | null>(
    () =>
      specs
        ? {
            specs,
            select: id => {
              setSelected(id);
              setExpanded(e => withPath(specs, e, id));
            },
          }
        : null,
    [specs],
  );

  useEffect(() => {
    if (paneRef.current) paneRef.current.scrollTop = 0;
    document.querySelector('.row.on')?.scrollIntoView({ block: 'nearest' });
  }, [selected]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const discardOk = () => !dirty || confirm('Discard your unsaved design changes?');

  function open(folder: Folder | null) {
    if (!folder) {
      setError('No specs folder found in that folder.');
      return;
    }
    const next = loadSpecs(folder.entries);
    setError('');
    setLoaded({ specs: next, folder: folder.name, entries: folder.entries, dir: folder.dir });
    setDesign(next.design);
    setDirty(false);
    setSaveNote('');
    setSelected('goal');
    setExpanded(initialExpanded(next));
  }

  async function openFolder(e: ChangeEvent<HTMLInputElement>) {
    const files = [...(e.target.files ?? [])];
    e.target.value = '';
    if (!discardOk()) return;
    open(await readSpecsFolder(files));
  }

  async function pickFolder() {
    if (!discardOk()) return;
    try {
      const folder = await pickSpecsFolder();
      if (folder !== undefined) open(folder);
    } catch (e) {
      setError(`Could not open the folder: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  function changeDesign(d: Design) {
    setDesign(d);
    setDirty(true);
    setSaveNote('');
  }

  async function saveDesign() {
    if (!loaded || !design) return;
    const text = writeDesign(design);
    try {
      if (loaded.dir) {
        await writeSpecFile(loaded.dir, DESIGN_FILE, text);
        setSaveNote(`Saved specs/${DESIGN_FILE}`);
      } else {
        downloadFile(DESIGN_FILE, text);
        setSaveNote(`Downloaded ${DESIGN_FILE}. Put it in your specs folder.`);
      }
    } catch (e) {
      setSaveNote(`Could not save: ${e instanceof Error ? e.message : String(e)}`);
      return;
    }
    const entries = [...(loaded.entries ?? []).filter(x => x.path !== DESIGN_FILE), { path: DESIGN_FILE, text }];
    const next = loadSpecs(entries);
    setLoaded({ ...loaded, specs: next, entries });
    setDesign(next.design);
    setDirty(false);
  }

  const toggle = (id: string) =>
    setExpanded(e => {
      const next = new Set(e);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <>
      <header>
        <h1>Spec admin</h1>
        <button className="btn" disabled={!nav} onClick={() => nav?.select('goal')}>
          Goal
        </button>
        <button className="btn" disabled={!nav} onClick={() => nav?.select(GLOSSARY)}>
          Glossary
        </button>
        <button className="btn" disabled={!nav} onClick={() => nav?.select(DESIGN)}>
          Design
        </button>
        {canWrite ? (
          <button className="btn" onClick={pickFolder}>
            Open folder
          </button>
        ) : (
          <label className="btn">
            Open folder
            <input type="file" webkitdirectory="" multiple onChange={openFolder} />
          </label>
        )}
        {loaded && (dirty || saveNote) && (
          <span className="save">
            {dirty ? <span className="unsaved">Unsaved design changes</span> : <span className="muted">{saveNote}</span>}
            {dirty && (
              <button className="btn primary" onClick={saveDesign}>
                {loaded.dir ? `Save ${DESIGN_FILE}` : `Download ${DESIGN_FILE}`}
              </button>
            )}
          </span>
        )}
        <span id="status">
          {error || (loaded && `${loaded.folder}: ${loaded.specs.features.length} feature files, ${loaded.specs.lang.terms.length} terms${loaded.dir ? '' : ', read-only'}`)}
        </span>
      </header>
      {nav ? (
        <NavContext.Provider value={nav}>
          <main className="app">
            <aside className="tree">
              <Tree current={node} expanded={expanded} onToggle={toggle} />
            </aside>
            <section className="pane" ref={paneRef}>
              <div className="top">
                <Guide node={node} />
                <Crumbs node={node} page={page} />
              </div>
              <div className="body">
                {node ? (
                  <Pane node={node} />
                ) : page === DESIGN && design ? (
                  <DesignPage design={design} onChange={changeDesign} canSave={!!loaded?.dir} />
                ) : (
                  <Glossary query={query} context={context} onQuery={setQuery} onContext={setContext} />
                )}
              </div>
            </section>
            <aside className="lang">{page === DESIGN ? <DesignHelp /> : <LanguagePanel node={node} />}</aside>
          </main>
        </NavContext.Provider>
      ) : (
        <Intro />
      )}
    </>
  );
}

function withPath(specs: Specs, expanded: Set<string>, id: string | undefined): Set<string> {
  const n = id ? specs.tree.nodes[id] : undefined;
  if (!n) return expanded;
  const next = new Set(expanded);
  ancestors(specs, n).forEach(a => next.add(a.id));
  return next;
}

function Intro() {
  return (
    <main className="empty">
      <h2>Open a folder</h2>
      <p>
        Choose the repo folder, or its <code>specs</code> folder.
      </p>
      <p>Everything is shown as one tree, read from the top:</p>
      <ol>
        <li>Why: the goal, who has to change their behaviour, and how (the impact map)</li>
        <li>What: the product rule that shows each impact, and the capabilities that deliver it</li>
        <li>How: the behaviour files and their scenarios</li>
      </ol>
      <p>The language runs through all three. Every page shows the trail back up to the goal.</p>
      <p>
        <strong>Design</strong> holds the UX decisions the specs leave open (<code>specs/design.yml</code>). It is the one file you can edit here.
      </p>
      <p className="muted">
        Files are only read and written in this browser. Nothing is sent anywhere, and the only file ever changed is <code>specs/design.yml</code>, when you
        save it.{' '}
        {canWrite
          ? 'Your browser will ask to let this page view and save files in the folder.'
          : 'This browser cannot save to a folder, so saving downloads the file instead. Use Edge or Chrome to save in place. Your browser may ask if you want to "upload" the folder, that is just its wording for letting this page read it.'}
      </p>
    </main>
  );
}
