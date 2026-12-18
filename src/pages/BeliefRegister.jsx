import { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

export default function BeliefRegister() {
  const { profile } = useUser();
  const [beliefs, setBeliefs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ limiting_belief: '', alternative_belief: '', category: 'unconfirmed', notes: '' });

  useEffect(() => { fetchBeliefs(); }, []);

  const fetchBeliefs = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    const { data } = await supabase.from('belief_register')
      .select('*').eq('user_id', user.id).eq('is_active', true)
      .order('created_at', { ascending: false });
    setBeliefs(data || []);
    setLoading(false);
  };

  const saveBelief = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (editing) {
      await supabase.from('belief_register').update({
        limiting_belief: form.limiting_belief,
        alternative_belief: form.alternative_belief,
        category: form.category,
        notes: form.notes,
        updated_at: new Date().toISOString(),
      }).eq('id', editing);
    } else {
      await supabase.from('belief_register').insert({
        user_id: user.id,
        limiting_belief: form.limiting_belief,
        alternative_belief: form.alternative_belief,
        category: form.category,
        notes: form.notes,
      });
    }
    setForm({ limiting_belief: '', alternative_belief: '', category: 'unconfirmed', notes: '' });
    setEditing(null);
    setShowAdd(false);
    fetchBeliefs();
  };

  const editBelief = (b) => {
    setForm({ limiting_belief: b.limiting_belief, alternative_belief: b.alternative_belief || '', category: b.category, notes: b.notes || '' });
    setEditing(b.id);
    setShowAdd(true);
  };

  const archiveBelief = async (id) => {
    await supabase.from('belief_register').update({ is_active: false, updated_at: new Date().toISOString() }).eq('id', id);
    fetchBeliefs();
  };

  const categoryColors = {
    unconfirmed: '#888',
    exploring: '#C9A96E',
    confirmed: '#D4654A',
    diminishing: '#4A7C59',
    resolved: '#6B8E6B',
  };

  if (loading) {
    return <Layout userName={profile?.display_name}><div className="loading"><div className="loading-spinner" /></div></Layout>;
  }

  return (
    <Layout userName={profile?.display_name} backTo="/coaching" backLabel="Today">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h1 className="page-title" style={{ fontWeight: 300 }}>Belief Register</h1>
          <p className="page-subtitle">Identify, question, and reduce the influence of beliefs that hold you back.</p>
        </div>
        {!showAdd && (
          <button className="btn-primary" onClick={() => { setShowAdd(true); setEditing(null); setForm({ limiting_belief: '', alternative_belief: '', category: 'unconfirmed', notes: '' }); }}
            style={{ fontSize: '0.7rem', padding: '10px 20px' }}>
            + Add belief
          </button>
        )}
      </div>

      {/* Add/Edit Form */}
      {showAdd && (
        <div className="card" style={{ borderLeft: '3px solid var(--text)', marginBottom: 24 }}>
          <div className="eyebrow" style={{ marginBottom: 16 }}>{editing ? 'Edit belief' : 'New belief'}</div>

          <div className="form-group" style={{ marginBottom: 16 }}>
            <label className="form-label">Limiting belief</label>
            <textarea className="form-textarea" rows={2}
              placeholder="e.g., I have failed in the past, so I will fail again"
              value={form.limiting_belief}
              onChange={e => setForm(f => ({ ...f, limiting_belief: e.target.value }))} />
          </div>

          <div className="form-group" style={{ marginBottom: 16 }}>
            <label className="form-label">Alternative belief to develop</label>
            <textarea className="form-textarea" rows={2}
              placeholder="e.g., My previous failures are experiences, not my identity"
              value={form.alternative_belief}
              onChange={e => setForm(f => ({ ...f, alternative_belief: e.target.value }))} />
          </div>

          <div className="form-group" style={{ marginBottom: 16 }}>
            <label className="form-label">Status</label>
            <select className="form-input" value={form.category}
              onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
              <option value="unconfirmed">Unconfirmed — just a hypothesis</option>
              <option value="exploring">Exploring — gathering evidence</option>
              <option value="confirmed">Confirmed — this pattern is real</option>
              <option value="diminishing">Diminishing — losing its hold</option>
              <option value="resolved">Resolved — no longer influential</option>
            </select>
          </div>

          <div className="form-group" style={{ marginBottom: 16 }}>
            <label className="form-label">Notes</label>
            <textarea className="form-textarea" rows={2}
              placeholder="When does this show up? What triggers it?"
              value={form.notes}
              onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
          </div>

          <div style={{ display: 'flex', gap: 12 }}>
            <button className="btn-primary" onClick={saveBelief} disabled={!form.limiting_belief.trim()}>Save</button>
            <button className="btn-secondary" onClick={() => { setShowAdd(false); setEditing(null); }}>Cancel</button>
          </div>
        </div>
      )}

      {/* Belief List */}
      {beliefs.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '48px 24px' }}>
          <h3 style={{ fontFamily: 'var(--font-serif)', fontWeight: 300, margin: '0 0 8px' }}>No beliefs recorded yet</h3>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-mid)', margin: 0 }}>
            Start by identifying one belief that might be limiting you.
          </p>
        </div>
      ) : (
        beliefs.map(b => (
          <div key={b.id} className="card" style={{ marginBottom: 12, cursor: 'pointer' }} onClick={() => editBelief(b)}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '0.95rem', fontWeight: 400, marginBottom: 4 }}>"{b.limiting_belief}"</div>
                {b.alternative_belief && (
                  <div style={{ fontSize: '0.85rem', fontWeight: 300, color: 'var(--text-mid)', fontStyle: 'italic' }}>
                    → {b.alternative_belief}
                  </div>
                )}
              </div>
              <span style={{
                fontSize: '0.6rem', fontWeight: 600, letterSpacing: '1px', textTransform: 'uppercase',
                padding: '4px 10px', borderRadius: 4,
                background: `${categoryColors[b.category]}15`,
                color: categoryColors[b.category],
              }}>
                {b.category}
              </span>
            </div>
            {b.notes && <p style={{ fontSize: '0.8rem', color: 'var(--text-mid)', margin: '8px 0 0', fontWeight: 300 }}>{b.notes}</p>}
            <div style={{ marginTop: 8 }}>
              <button className="btn-secondary" style={{ fontSize: '0.6rem', padding: '4px 10px' }}
                onClick={(e) => { e.stopPropagation(); archiveBelief(b.id); }}>
                Archive
              </button>
            </div>
          </div>
        ))
      )}
    </Layout>
  );
}
