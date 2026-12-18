import { GLOSSARY, languageOf, type TreeNode } from '../lib/model';
import { useNav } from '../nav';

// The domain terms and avoided words that appear on the current page.
export function LanguagePanel({ node }: { node: TreeNode | null }) {
  const { specs, select } = useNav();
  if (!specs.files['language.yml']) {
    return (
      <>
        <h3>Language</h3>
        <p className="muted">There is no specs/language.yml.</p>
      </>
    );
  }
  if (!node) {
    return (
      <>
        <h3>Language</h3>
        <p className="muted">Showing the full glossary.</p>
      </>
    );
  }
  const { used, avoided } = languageOf(specs, node);
  return (
    <>
      <h3>Language used here</h3>
      <p className="muted">
        {used.length} term{used.length === 1 ? '' : 's'}. Terms are underlined in the steps, hover for the meaning.
      </p>
      {used.map(t => (
        <div key={t.term} className="lt">
          <span className="term">{t.term}</span>{' '}
          <small>
            {t.kind}, {t.context}
          </small>
          {t.status && <> <span className="badge warn">{t.status}</span></>}
          <div className="rel">{t.definition}</div>
        </div>
      ))}
      {avoided.length > 0 && (
        <>
          <h3>❌ Avoided words to check</h3>
          <p className="muted">Some are allowed in one place, the reason says where.</p>
          {avoided.map(a => (
            <div key={a.word} className="lt">
              <span className="avoid">{a.word}</span> <small>use "{a.term}"</small>
              <div className="rel">{a.reason}</div>
            </div>
          ))}
        </>
      )}
      <p>
        <button className="chip" onClick={() => select(GLOSSARY)}>
          Full glossary
        </button>
      </p>
    </>
  );
}
