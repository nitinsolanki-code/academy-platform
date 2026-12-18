import { useState, useEffect } from 'react';

const shortcuts = [
  { keys: ['Ctrl', 'S'], desc: 'Save your work (in a section)' },
  { keys: ['Ctrl', 'Enter'], desc: 'Submit section for review' },
  { keys: ['Alt', '\u2190'], desc: 'Previous section' },
  { keys: ['Alt', '\u2192'], desc: 'Next section' },
  { keys: ['?'], desc: 'Show this shortcuts panel' },
];

export default function KeyboardShortcuts() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const handler = (e) => {
      if (e.key === '?' && !e.ctrlKey && !e.metaKey && !['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) {
        e.preventDefault();
        setOpen(o => !o);
      }
      if (e.key === 'Escape' && open) setOpen(false);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open]);

  if (!open) return null;

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(26, 28, 30, 0.75)', zIndex: 10000,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 24,
    }} onClick={() => setOpen(false)}>
      <div style={{
        background: 'var(--bg)', maxWidth: 380, width: '100%',
        padding: '28px 32px',
      }} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.2rem', fontWeight: 300, margin: 0 }}>
            Keyboard shortcuts
          </h2>
          <button onClick={() => setOpen(false)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-mid)', fontSize: '1rem' }}>
            {'\u2715'}
          </button>
        </div>

        {shortcuts.map((s, i) => (
          <div key={i} style={{
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            padding: '8px 0', borderBottom: i < shortcuts.length - 1 ? '1px solid var(--border)' : 'none',
          }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 300, color: 'var(--text-mid)' }}>{s.desc}</span>
            <div style={{ display: 'flex', gap: 4 }}>
              {s.keys.map(k => (
                <kbd key={k} style={{
                  display: 'inline-block', padding: '2px 8px', fontSize: '0.72rem',
                  border: '1px solid var(--border)', background: 'var(--accent)',
                  fontFamily: 'var(--font-sans)', fontWeight: 500, letterSpacing: 0.5,
                  minWidth: 24, textAlign: 'center',
                }}>
                  {k}
                </kbd>
              ))}
            </div>
          </div>
        ))}

        <div style={{ marginTop: 16, fontSize: '0.72rem', color: 'var(--text-light)', fontWeight: 300 }}>
          Press ? anywhere to toggle this panel
        </div>
      </div>
    </div>
  );
}
