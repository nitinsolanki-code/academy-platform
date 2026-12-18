import { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

export default function Commitments() {
  const { profile } = useUser();
  const [commitments, setCommitments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState(null);
  const [filter, setFilter] = useState('active');
  const [form, setForm] = useState({ title: '', description: '', life_area: '', due_date: '', status: 'planned' });

  useEffect(() => { fetchCommitments(); }, [filter]);

  const fetchCommitments = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    let query = supabase.from('commitments').select('*').eq('user_id', user.id).order('created_at', { ascending: false });
    if (filter === 'active') query = query.in('status', ['planned', 'in_progress']);
    else if (filter !== 'all') query = query.eq('status', filter);
    const { data } = await query;
    setCommitments(data || []);
    setLoading(false);
  };

  const saveCommitment = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (editing) {
      await supabase.from('commitments').update({
        ...form, updated_at: new Date().toISOString()
      }).eq('id', editing);
    } else {
      await supabase.from('commitments').insert({ user_id: user.id, ...form });
    }
    setForm({ title: '', description: '', life_area: '', due_date: '', status: 'planned' });
    setEditing(null);
    setShowAdd(false);
    fetchCommitments();
  };

  const updateStatus = async (id, status, outcome, learning) => {
    await supabase.from('commitments').update({
      status, outcome: outcome || null, learning: learning || null, updated_at: new Date().toISOString()
    }).eq('id', id);
    fetchCommitments();
  };

  const statusColors = {
    planned: '#888', in_progress: '#C9A96E', completed: '#4A7C59', revised: '#5B7BA5', dropped: '#999',
  };

  if (loading) {
    return <Layout userName={profile?.display_name}><div className="loading"><div className="loading-spinner" /></div></Layout>;
  }

  return (
    <Layout userName={profile?.display_name} backTo="/coaching" backLabel="Today">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <h1 className="page-title" style={{ fontWeight: 300 }}>Commitments</h1>
        {!showAdd && (
          <button className="btn-primary" onClick={() => { setShowAdd(true); setEditing(null); setForm({ title: '', description: '', life_area: '', due_date: '', status: 'planned' }); }}
            style={{ fontSize: '0.7rem', padding: '10px 20px' }}>
            + New
          </button>
        )}
      </div>
      <p className="page-subtitle" style={{ marginBottom: 16 }}>Real-world experiments and meaningful actions.</p>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 24, flexWrap: 'wrap' }}>
        {['active', 'completed', 'all'].map(f => (
          <button key={f} className={f === filter ? 'btn-primary' : 'btn-secondary'}
            style={{ fontSize: '0.65rem', padding: '6px 14px' }}
            onClick={() => setFilter(f)}>
            {f === 'active' ? 'Active' : f === 'completed' ? 'Completed' : 'All'}
          </button>
        ))}
      </div>

      {showAdd && (
        <div className="card" style={{ borderLeft: '3px solid var(--text)', marginBottom: 24 }}>
          <div className="eyebrow" style={{ marginBottom: 16 }}>{editing ? 'Edit' : 'New commitment'}</div>

          <div className="form-group" style={{ marginBottom: 16 }}>
            <label className="form-label">What will I do?</label>
            <input className="form-input" placeholder="One specific, reversible action"
              value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
          </div>

          <div className="form-group" style={{ marginBottom: 16 }}>
            <label className="form-label">Why this matters</label>
            <textarea className="form-textarea" rows={2} placeholder="What am I testing or practicing?"
              value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
          </div>

          <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
            <div className="form-group" style={{ flex: 1 }}>
              <label className="form-label">Life area</label>
              <select className="form-input" value={form.life_area}
                onChange={e => setForm(f => ({ ...f, life_area: e.target.value }))}>
                <option value="">Select...</option>
                <option value="Business">Business</option>
                <option value="Tennis">Tennis / Sport</option>
                <option value="Relationships">Relationships</option>
                <option value="Finances">Finances</option>
                <option value="Family">Family</option>
                <option value="Self">Self / Identity</option>
              </select>
            </div>
            <div className="form-group" style={{ flex: 1 }}>
              <label className="form-label">By when</label>
              <input className="form-input" type="date" value={form.due_date}
                onChange={e => setForm(f => ({ ...f, due_date: e.target.value }))} />
            </div>
          </div>

          {editing && (
            <>
              <div className="form-group" style={{ marginBottom: 16 }}>
                <label className="form-label">Status</label>
                <select className="form-input" value={form.status}
                  onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
                  <option value="planned">Planned</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                  <option value="revised">Revised</option>
                  <option value="dropped">Dropped</option>
                </select>
              </div>
              <div className="form-group" style={{ marginBottom: 16 }}>
                <label className="form-label">What happened?</label>
                <textarea className="form-textarea" rows={2} placeholder="The outcome..."
                  value={form.outcome || ''} onChange={e => setForm(f => ({ ...f, outcome: e.target.value }))} />
              </div>
              <div className="form-group" style={{ marginBottom: 16 }}>
                <label className="form-label">What did I learn?</label>
                <textarea className="form-textarea" rows={2} placeholder="Insight from this experiment..."
                  value={form.learning || ''} onChange={e => setForm(f => ({ ...f, learning: e.target.value }))} />
              </div>
            </>
          )}

          <div style={{ display: 'flex', gap: 12 }}>
            <button className="btn-primary" onClick={saveCommitment} disabled={!form.title.trim()}>Save</button>
            <button className="btn-secondary" onClick={() => { setShowAdd(false); setEditing(null); }}>Cancel</button>
          </div>
        </div>
      )}

      {commitments.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '48px 24px' }}>
          <h3 style={{ fontFamily: 'var(--font-serif)', fontWeight: 300, margin: '0 0 8px' }}>No commitments yet</h3>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-mid)', margin: 0 }}>
            Start with one small, reversible action you can take this week.
          </p>
        </div>
      ) : (
        commitments.map(c => (
          <div key={c.id} className="card" style={{ marginBottom: 12, cursor: 'pointer' }}
            onClick={() => { setForm({ ...c }); setEditing(c.id); setShowAdd(true); }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '0.95rem', fontWeight: 400 }}>{c.title}</div>
                {c.description && <div style={{ fontSize: '0.82rem', color: 'var(--text-mid)', marginTop: 4 }}>{c.description}</div>}
              </div>
              <span style={{
                fontSize: '0.6rem', fontWeight: 600, letterSpacing: '1px', textTransform: 'uppercase',
                padding: '4px 10px', borderRadius: 4,
                background: `${statusColors[c.status]}15`, color: statusColors[c.status],
              }}>
                {c.status.replace('_', ' ')}
              </span>
            </div>
            <div style={{ display: 'flex', gap: 16, marginTop: 8, fontSize: '0.75rem', color: 'var(--text-mid)' }}>
              {c.life_area && <span>{c.life_area}</span>}
              {c.due_date && <span>Due {new Date(c.due_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>}
            </div>
            {c.learning && <div style={{ marginTop: 8, fontSize: '0.82rem', fontStyle: 'italic', color: 'var(--text-mid)' }}>💡 {c.learning}</div>}
          </div>
        ))
      )}
    </Layout>
  );
}
