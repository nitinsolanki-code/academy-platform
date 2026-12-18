import { useState, useEffect, useRef } from 'react';

export default function QuickNotes({ programId }) {
  const key = 'academy-notes-' + programId;
  const [notes, setNotes] = useState('');
  const [saved, setSaved] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const saveTimer = useRef(null);

  useEffect(() => {
    try { setNotes(localStorage.getItem(key) || ''); } catch {}
  }, [key]);

  const handleChange = (val) => {
    setNotes(val);
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      try { localStorage.setItem(key, val); } catch {}
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    }, 1000);
  };

  if (!expanded) {
    return (
      <button className="btn-secondary"
        onClick={() => setExpanded(true)}
        style={{ padding: '8px 16px', fontSize: '0.65rem', width: '100%' }}>
        {notes ? 'Show scratchpad' : 'Open scratchpad'}
        {notes && <span style={{ marginLeft: 6, color: 'var(--text-light)' }}>({notes.split('\n').filter(Boolean).length} lines)</span>}
      </button>
    );
  }

  return (
    <div className="card" style={{ padding: '16px 20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <div className="eyebrow">Scratchpad</div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {saved && <span style={{ fontSize: '0.72rem', color: 'var(--success)' }}>Saved</span>}
          <button onClick={() => setExpanded(false)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-mid)', fontSize: '0.82rem' }}>
            {'\u2715'}
          </button>
        </div>
      </div>
      <textarea value={notes} onChange={e => handleChange(e.target.value)}
        placeholder="Jot down notes, ideas, or reminders..."
        style={{
          width: '100%', minHeight: 120, padding: 12, fontSize: '0.85rem',
          border: '1px solid var(--border)', background: 'var(--bg)',
          fontFamily: 'var(--font-sans)', color: 'var(--text)', fontWeight: 300,
          lineHeight: 1.7, resize: 'vertical',
        }} />
      <div style={{ fontSize: '0.68rem', color: 'var(--text-light)', marginTop: 4 }}>
        Saved locally in your browser. Not synced.
      </div>
    </div>
  );
}
