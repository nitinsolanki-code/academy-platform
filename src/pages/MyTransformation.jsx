import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../services/supabase';

export default function MyTransformation() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [objectives, setObjectives] = useState([]);
  const [commitments, setCommitments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const [profileRes, objectivesRes, commitmentsRes] = await Promise.all([
      supabase.from('coaching_profiles').select('*').eq('user_id', user.id).maybeSingle(),
      supabase.from('transformation_objectives').select('*').eq('user_id', user.id).order('priority').order('created_at', { ascending: false }),
      supabase.from('coaching_commitments').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(20),
    ]);

    if (profileRes.data) setProfile(profileRes.data);
    if (objectivesRes.data) setObjectives(objectivesRes.data);
    if (commitmentsRes.data) setCommitments(commitmentsRes.data);
    setLoading(false);
  };

  const updateObjectiveStatus = async (id, newStatus) => {
    const updates = { status: newStatus };
    if (newStatus === 'active') updates.activated_at = new Date().toISOString();
    if (newStatus === 'achieved') updates.achieved_at = new Date().toISOString();

    const { error } = await supabase.from('transformation_objectives').update(updates).eq('id', id);
    if (!error) {
      setObjectives(prev => prev.map(o => o.id === id ? { ...o, ...updates } : o));
    }
  };

  const updateObjectivePriority = async (id, newPriority) => {
    const { error } = await supabase.from('transformation_objectives').update({ priority: newPriority }).eq('id', id);
    if (!error) {
      setObjectives(prev => prev.map(o => o.id === id ? { ...o, priority: newPriority } : o).sort((a, b) => a.priority - b.priority));
    }
  };

  const saveEdit = async (id) => {
    const { error } = await supabase.from('transformation_objectives').update(editForm).eq('id', id);
    if (!error) {
      setObjectives(prev => prev.map(o => o.id === id ? { ...o, ...editForm } : o));
      setEditingId(null);
      setEditForm({});
    }
  };

  const updateCommitmentStatus = async (id, newStatus) => {
    const updates = { status: newStatus };
    if (newStatus === 'completed') updates.completed_at = new Date().toISOString();
    const { error } = await supabase.from('coaching_commitments').update(updates).eq('id', id);
    if (!error) {
      setCommitments(prev => prev.map(c => c.id === id ? { ...c, ...updates } : c));
    }
  };

  if (loading) return <div style={{ padding: '2rem', textAlign: 'center' }}>Loading...</div>;

  const active = objectives.filter(o => o.status === 'active');
  const proposed = objectives.filter(o => o.status === 'proposed');
  const paused = objectives.filter(o => o.status === 'paused');
  const achieved = objectives.filter(o => o.status === 'achieved');
  const archived = objectives.filter(o => ['revised', 'archived'].includes(o.status));
  const activeCommitments = commitments.filter(c => c.status === 'active');
  const recentCompleted = commitments.filter(c => c.status === 'completed').slice(0, 5);

  const statusColors = {
    proposed: '#6b7280', active: '#2563eb', paused: '#d97706',
    achieved: '#16a34a', revised: '#9333ea', archived: '#9ca3af',
  };

  const commitmentStatusColors = {
    active: '#2563eb', completed: '#16a34a', missed: '#dc2626',
    revised: '#d97706', cancelled: '#9ca3af',
  };

  return (
    <div style={{ maxWidth: 800, margin: '0 auto', padding: '1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 600 }}>My Transformation</h1>
        <button onClick={() => navigate('/coaching')} style={{ background: 'none', border: '1px solid #e5e7eb', borderRadius: 8, padding: '0.5rem 1rem', cursor: 'pointer' }}>← Back</button>
      </div>

      {/* Identity & Vision */}
      {profile && (
        <div style={{ background: '#f8fafc', borderRadius: 12, padding: '1.25rem', marginBottom: '1.5rem', border: '1px solid #e2e8f0' }}>
          <h2 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '0.75rem', color: '#1e293b' }}>Who I Want to Become</h2>
          {profile.vision && <p style={{ fontSize: '0.9rem', color: '#475569', marginBottom: '0.5rem' }}><strong>Vision:</strong> {profile.vision}</p>}
          {profile.north_star && <p style={{ fontSize: '0.9rem', color: '#475569', marginBottom: '0.5rem' }}><strong>North Star:</strong> {profile.north_star}</p>}
          {profile.values?.length > 0 && <p style={{ fontSize: '0.9rem', color: '#475569' }}><strong>Values:</strong> {profile.values.join(' · ')}</p>}
        </div>
      )}

      {/* Active Objectives */}
      {active.length > 0 && (
        <section style={{ marginBottom: '2rem' }}>
          <h2 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '0.75rem', color: '#1e293b' }}>Active Objectives ({active.length})</h2>
          {active.map(obj => renderObjective(obj))}
        </section>
      )}

      {/* Active Commitments */}
      {activeCommitments.length > 0 && (
        <section style={{ marginBottom: '2rem' }}>
          <h2 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '0.75rem', color: '#1e293b' }}>Active Commitments ({activeCommitments.length})</h2>
          {activeCommitments.map(c => (
            <div key={c.id} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 10, padding: '1rem', marginBottom: '0.75rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <p style={{ fontWeight: 500, marginBottom: '0.25rem' }}>{c.action}</p>
                  {c.context && <p style={{ fontSize: '0.85rem', color: '#6b7280' }}>{c.context}</p>}
                  {c.due_date && <p style={{ fontSize: '0.8rem', color: '#9ca3af', marginTop: '0.25rem' }}>Due: {new Date(c.due_date).toLocaleDateString()}</p>}
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button onClick={() => updateCommitmentStatus(c.id, 'completed')} style={{ fontSize: '0.8rem', padding: '0.25rem 0.5rem', borderRadius: 6, border: '1px solid #16a34a', color: '#16a34a', background: '#fff', cursor: 'pointer' }}>Complete</button>
                  <button onClick={() => updateCommitmentStatus(c.id, 'missed')} style={{ fontSize: '0.8rem', padding: '0.25rem 0.5rem', borderRadius: 6, border: '1px solid #dc2626', color: '#dc2626', background: '#fff', cursor: 'pointer' }}>Missed</button>
                </div>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Proposed Objectives */}
      {proposed.length > 0 && (
        <section style={{ marginBottom: '2rem' }}>
          <h2 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '0.75rem', color: '#6b7280' }}>Proposed Objectives ({proposed.length})</h2>
          <p style={{ fontSize: '0.85rem', color: '#9ca3af', marginBottom: '0.75rem' }}>These will be explored and validated during your Discovery Integration session.</p>
          {proposed.map(obj => renderObjective(obj))}
        </section>
      )}

      {/* Recently Completed Commitments */}
      {recentCompleted.length > 0 && (
        <section style={{ marginBottom: '2rem' }}>
          <h2 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '0.75rem', color: '#16a34a' }}>Recently Completed</h2>
          {recentCompleted.map(c => (
            <div key={c.id} style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 10, padding: '0.75rem 1rem', marginBottom: '0.5rem', fontSize: '0.9rem' }}>
              ✓ {c.action}
              {c.completed_at && <span style={{ color: '#9ca3af', marginLeft: '0.5rem', fontSize: '0.8rem' }}>{new Date(c.completed_at).toLocaleDateString()}</span>}
            </div>
          ))}
        </section>
      )}

      {/* Paused Objectives */}
      {paused.length > 0 && (
        <section style={{ marginBottom: '2rem' }}>
          <h2 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '0.75rem', color: '#d97706' }}>Paused ({paused.length})</h2>
          {paused.map(obj => renderObjective(obj, true))}
        </section>
      )}

      {/* Achieved Objectives */}
      {achieved.length > 0 && (
        <section style={{ marginBottom: '2rem' }}>
          <h2 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '0.75rem', color: '#16a34a' }}>Achieved ({achieved.length})</h2>
          {achieved.map(obj => renderObjective(obj, true))}
        </section>
      )}

      {/* Archived */}
      {archived.length > 0 && (
        <section style={{ marginBottom: '2rem' }}>
          <details>
            <summary style={{ cursor: 'pointer', color: '#9ca3af', fontSize: '0.9rem' }}>Archived ({archived.length})</summary>
            <div style={{ marginTop: '0.5rem' }}>{archived.map(obj => renderObjective(obj, true))}</div>
          </details>
        </section>
      )}

      {objectives.length === 0 && (
        <div style={{ textAlign: 'center', padding: '3rem 1rem', color: '#9ca3af' }}>
          <p style={{ fontSize: '1.1rem', marginBottom: '0.5rem' }}>No transformation objectives yet.</p>
          <p style={{ fontSize: '0.9rem' }}>Your coach will help you discover and define these through your coaching sessions.</p>
        </div>
      )}
    </div>
  );

  function renderObjective(obj, collapsed = false) {
    const isExpanded = expandedId === obj.id;
    const isEditing = editingId === obj.id;
    const relatedCommits = commitments.filter(c => c.related_objective_ids?.includes(obj.id));

    return (
      <div key={obj.id} style={{ background: '#fff', border: `1px solid ${isExpanded ? '#93c5fd' : '#e5e7eb'}`, borderRadius: 12, padding: '1rem 1.25rem', marginBottom: '0.75rem', transition: 'border-color 0.2s' }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', cursor: 'pointer' }} onClick={() => setExpandedId(isExpanded ? null : obj.id)}>
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
              <span style={{ fontSize: '0.7rem', fontWeight: 600, textTransform: 'uppercase', color: statusColors[obj.status] || '#6b7280', background: `${statusColors[obj.status] || '#6b7280'}15`, padding: '2px 8px', borderRadius: 4 }}>{obj.status}</span>
              <span style={{ fontSize: '0.75rem', color: '#9ca3af' }}>P{obj.priority}</span>
              {obj.target_timeframe && <span style={{ fontSize: '0.75rem', color: '#9ca3af' }}>{obj.target_timeframe}</span>}
            </div>
            <p style={{ fontWeight: 500, fontSize: '0.95rem', color: '#1e293b' }}>{obj.objective}</p>
            <p style={{ fontSize: '0.8rem', color: '#9ca3af', marginTop: '0.15rem' }}>{obj.development_domain}{obj.related_programs?.length > 0 ? ` · ${obj.related_programs.join(', ')}` : ''}</p>
          </div>
          <span style={{ color: '#9ca3af', fontSize: '1.2rem' }}>{isExpanded ? '−' : '+'}</span>
        </div>

        {/* Expanded Detail */}
        {isExpanded && !collapsed && (
          <div style={{ marginTop: '1rem', borderTop: '1px solid #f1f5f9', paddingTop: '1rem' }}>
            {isEditing ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <label style={{ fontSize: '0.8rem', color: '#6b7280' }}>Objective</label>
                <textarea value={editForm.objective || ''} onChange={e => setEditForm(f => ({ ...f, objective: e.target.value }))} style={{ padding: '0.5rem', borderRadius: 6, border: '1px solid #e5e7eb', fontSize: '0.9rem', minHeight: 60 }} />
                <label style={{ fontSize: '0.8rem', color: '#6b7280' }}>Motivation</label>
                <textarea value={editForm.motivation || ''} onChange={e => setEditForm(f => ({ ...f, motivation: e.target.value }))} style={{ padding: '0.5rem', borderRadius: 6, border: '1px solid #e5e7eb', fontSize: '0.9rem', minHeight: 40 }} />
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button onClick={() => saveEdit(obj.id)} style={{ padding: '0.4rem 1rem', borderRadius: 6, background: '#2563eb', color: '#fff', border: 'none', cursor: 'pointer', fontSize: '0.85rem' }}>Save</button>
                  <button onClick={() => { setEditingId(null); setEditForm({}); }} style={{ padding: '0.4rem 1rem', borderRadius: 6, background: '#fff', color: '#6b7280', border: '1px solid #e5e7eb', cursor: 'pointer', fontSize: '0.85rem' }}>Cancel</button>
                </div>
              </div>
            ) : (
              <>
                {obj.current_state && <div style={{ marginBottom: '0.75rem' }}><span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748b' }}>Current state:</span><p style={{ fontSize: '0.85rem', color: '#475569', marginTop: '0.15rem' }}>{obj.current_state}</p></div>}
                {obj.desired_state && <div style={{ marginBottom: '0.75rem' }}><span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748b' }}>Desired state:</span><p style={{ fontSize: '0.85rem', color: '#475569', marginTop: '0.15rem' }}>{obj.desired_state}</p></div>}
                {obj.motivation && <div style={{ marginBottom: '0.75rem' }}><span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748b' }}>Why this matters:</span><p style={{ fontSize: '0.85rem', color: '#475569', marginTop: '0.15rem' }}>{obj.motivation}</p></div>}
                {obj.behavioral_indicators?.length > 0 && <div style={{ marginBottom: '0.75rem' }}><span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748b' }}>Behavioral indicators:</span><ul style={{ margin: '0.25rem 0 0 1rem', fontSize: '0.85rem', color: '#475569' }}>{obj.behavioral_indicators.map((b, i) => <li key={i}>{b}</li>)}</ul></div>}
                {obj.success_criteria?.length > 0 && <div style={{ marginBottom: '0.75rem' }}><span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748b' }}>Success criteria:</span><ul style={{ margin: '0.25rem 0 0 1rem', fontSize: '0.85rem', color: '#475569' }}>{obj.success_criteria.map((s, i) => <li key={i}>{s}</li>)}</ul></div>}

                {/* Related commitments */}
                {relatedCommits.length > 0 && (
                  <div style={{ marginBottom: '0.75rem' }}>
                    <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748b' }}>Supporting commitments:</span>
                    {relatedCommits.map(c => (
                      <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.25rem', fontSize: '0.85rem' }}>
                        <span style={{ color: commitmentStatusColors[c.status] || '#6b7280' }}>{c.status === 'completed' ? '✓' : '○'}</span>
                        <span style={{ color: '#475569' }}>{c.action}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Actions */}
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.75rem' }}>
                  {obj.status === 'proposed' && (
                    <>
                      <button onClick={() => updateObjectiveStatus(obj.id, 'active')} style={btnStyle('#2563eb')}>Activate</button>
                      <button onClick={() => updateObjectiveStatus(obj.id, 'archived')} style={btnStyle('#9ca3af')}>Reject</button>
                    </>
                  )}
                  {obj.status === 'active' && (
                    <>
                      <button onClick={() => updateObjectiveStatus(obj.id, 'paused')} style={btnStyle('#d97706')}>Pause</button>
                      <button onClick={() => updateObjectiveStatus(obj.id, 'achieved')} style={btnStyle('#16a34a')}>Mark Achieved</button>
                    </>
                  )}
                  {obj.status === 'paused' && (
                    <button onClick={() => updateObjectiveStatus(obj.id, 'active')} style={btnStyle('#2563eb')}>Resume</button>
                  )}
                  <button onClick={() => { setEditingId(obj.id); setEditForm({ objective: obj.objective, motivation: obj.motivation }); }} style={btnStyle('#6b7280')}>Edit</button>
                  <select value={obj.priority} onChange={e => updateObjectivePriority(obj.id, parseInt(e.target.value))} style={{ fontSize: '0.8rem', padding: '0.25rem 0.5rem', borderRadius: 6, border: '1px solid #e5e7eb' }}>
                    {[1,2,3,4,5,6,7,8,9,10].map(p => <option key={p} value={p}>P{p}</option>)}
                  </select>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    );
  }
}

function btnStyle(color) {
  return { fontSize: '0.8rem', padding: '0.3rem 0.75rem', borderRadius: 6, border: `1px solid ${color}`, color, background: '#fff', cursor: 'pointer' };
}
