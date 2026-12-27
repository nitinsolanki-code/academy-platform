import { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

export default function CoachingJournal() {
  const { profile } = useUser();
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    event: '', interpretation: '', feeling: '', reaction: '',
    alternative: '', next_move: '', life_area: '', notes: ''
  });

  useEffect(() => { fetchEntries(); }, []);

  const fetchEntries = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    // Reuse the existing journal_entries table but with coaching-specific fields
    const { data } = await supabase.from('journal_entries')
      .select('*').eq('user_id', user.id)
      .order('created_at', { ascending: false }).limit(50);
    setEntries(data || []);
    setLoading(false);
  };

  const saveEntry = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    await supabase.from('journal_entries').insert({
      user_id: user.id,
      content: JSON.stringify({
        event: form.event,
        interpretation: form.interpretation,
        feeling: form.feeling,
        reaction: form.reaction,
        alternative: form.alternative,
        next_move: form.next_move,
        life_area: form.life_area,
      }),
      entry_type: 'coaching_incident',
    });
    setForm({ event: '', interpretation: '', feeling: '', reaction: '', alternative: '', next_move: '', life_area: '', notes: '' });
    setShowAdd(false);
    fetchEntries();
  };

  const parseContent = (entry) => {
    try {
      const parsed = JSON.parse(entry.content);
      return typeof parsed === 'object' ? parsed : { event: entry.content };
    } catch {
      return { event: entry.content || '' };
    }
  };

  if (loading) {
    return <Layout userName={profile?.display_name}><div className="loading"><div className="loading-spinner" /></div></Layout>;
  }

  return (
    <Layout userName={profile?.display_name} backTo="/coaching" backLabel="Today">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h1 className="page-title" style={{ fontWeight: 300 }}>Experience Journal</h1>
          <p className="page-subtitle">Record real-life incidents using the PLAY framework.</p>
        </div>
        {!showAdd && (
          <button className="btn-primary" onClick={() => setShowAdd(true)}
            style={{ fontSize: '0.7rem', padding: '10px 20px' }}>
            + New entry
          </button>
        )}
      </div>

      {showAdd && (
        <div className="card" style={{ borderLeft: '3px solid var(--text)', marginBottom: 24 }}>
          <div className="eyebrow" style={{ marginBottom: 16 }}>New incident — PLAY loop</div>

          <div className="form-group" style={{ marginBottom: 16 }}>
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontFamily: 'var(--font-serif)', fontSize: '1.1rem', color: 'var(--accent-warm)', fontWeight: 400 }}>P</span>
              <span>Pause — What happened? (facts only)</span>
            </label>
            <textarea className="form-textarea" rows={2}
              placeholder="Describe the event without interpretation..."
              value={form.event} onChange={e => setForm(f => ({ ...f, event: e.target.value }))} />
          </div>

          <div className="form-group" style={{ marginBottom: 16 }}>
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontFamily: 'var(--font-serif)', fontSize: '1.1rem', color: 'var(--accent-warm)', fontWeight: 400 }}>L</span>
              <span>Look — What story did I tell myself?</span>
            </label>
            <textarea className="form-textarea" rows={2}
              placeholder="The interpretation I attached to the event..."
              value={form.interpretation} onChange={e => setForm(f => ({ ...f, interpretation: e.target.value }))} />
          </div>

          <div className="form-group" style={{ marginBottom: 16 }}>
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ opacity: 0.3, width: 14 }}></span>
              <span>What did I feel?</span>
            </label>
            <textarea className="form-textarea" rows={1}
              placeholder="Frustration, fear, doubt, excitement..."
              value={form.feeling} onChange={e => setForm(f => ({ ...f, feeling: e.target.value }))} />
          </div>

          <div className="form-group" style={{ marginBottom: 16 }}>
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ opacity: 0.3, width: 14 }}></span>
              <span>What did I actually do?</span>
            </label>
            <textarea className="form-textarea" rows={2}
              placeholder="How I responded in the moment..."
              value={form.reaction} onChange={e => setForm(f => ({ ...f, reaction: e.target.value }))} />
          </div>

          <div className="form-group" style={{ marginBottom: 16 }}>
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontFamily: 'var(--font-serif)', fontSize: '1.1rem', color: 'var(--accent-warm)', fontWeight: 400 }}>A</span>
              <span>Act — What else might be true?</span>
            </label>
            <textarea className="form-textarea" rows={2}
              placeholder="A different interpretation, an alternative explanation..."
              value={form.alternative} onChange={e => setForm(f => ({ ...f, alternative: e.target.value }))} />
          </div>

          <div className="form-group" style={{ marginBottom: 16 }}>
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontFamily: 'var(--font-serif)', fontSize: '1.1rem', color: 'var(--accent-warm)', fontWeight: 400 }}>Y</span>
              <span>Yield — Next move (what is in my control)</span>
            </label>
            <textarea className="form-textarea" rows={2}
              placeholder="One concrete action I can take..."
              value={form.next_move} onChange={e => setForm(f => ({ ...f, next_move: e.target.value }))} />
          </div>

          <div className="form-group" style={{ marginBottom: 16 }}>
            <label className="form-label">Life area</label>
            <select className="form-input" value={form.life_area}
              onChange={e => setForm(f => ({ ...f, life_area: e.target.value }))}>
              <option value="">Select...</option>
              <option value="business">Business</option>
              <option value="tennis">Tennis / Sport</option>
              <option value="relationships">Relationships</option>
              <option value="finances">Finances</option>
              <option value="family">Family</option>
              <option value="self">Self / Identity</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div style={{ display: 'flex', gap: 12 }}>
            <button className="btn-primary" onClick={saveEntry} disabled={!form.event.trim()}>Save</button>
            <button className="btn-secondary" onClick={() => setShowAdd(false)}>Cancel</button>
          </div>
        </div>
      )}

      {entries.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '48px 24px' }}>
          <h3 style={{ fontFamily: 'var(--font-serif)', fontWeight: 300, margin: '0 0 8px' }}>No entries yet</h3>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-mid)', margin: 0 }}>
            When something triggers a strong reaction, capture it here.
          </p>
        </div>
      ) : (
        entries.map(entry => {
          const c = parseContent(entry);
          return (
            <div key={entry.id} className="card" style={{ marginBottom: 12, borderLeft: '3px solid var(--accent)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-mid)', fontWeight: 300 }}>
                  {new Date(entry.created_at).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                </span>
                {c.life_area && (
                  <span className="eyebrow" style={{ fontSize: '0.58rem' }}>
                    {c.life_area}
                  </span>
                )}
              </div>
              <div style={{ fontSize: '0.92rem', fontWeight: 400, lineHeight: 1.6, marginBottom: 8 }}>{c.event}</div>
              {c.interpretation && (
                <div style={{ fontSize: '0.84rem', color: 'var(--text-mid)', fontStyle: 'italic', lineHeight: 1.6, marginBottom: 6, paddingLeft: 12, borderLeft: '2px solid var(--border)' }}>
                  {c.interpretation}
                </div>
              )}
              {c.feeling && (
                <div style={{ fontSize: '0.78rem', color: 'var(--text-mid)', marginBottom: 4 }}>
                  Felt: {c.feeling}
                </div>
              )}
              {c.alternative && (
                <div style={{ fontSize: '0.84rem', color: 'var(--success)', marginTop: 8, lineHeight: 1.6 }}>
                  Alternative: {c.alternative}
                </div>
              )}
              {c.next_move && (
                <div style={{ fontSize: '0.84rem', marginTop: 8, color: 'var(--text)', fontWeight: 400, display: 'flex', alignItems: 'baseline', gap: 6 }}>
                  <span style={{ color: 'var(--accent-warm)', fontFamily: 'var(--font-serif)', fontSize: '0.9rem' }}>→</span>
                  {c.next_move}
                </div>
              )}
            </div>
          );
        })
      )}
    </Layout>
  );
}
