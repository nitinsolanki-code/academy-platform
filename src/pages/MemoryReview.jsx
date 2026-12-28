import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

const TYPE_LABELS = {
  confirmed_fact: { label: 'Confirmed', color: '#166534', bg: '#dcfce7' },
  stated_aspiration: { label: 'Aspiration', color: '#1e40af', bg: '#dbeafe' },
  self_reported_tendency: { label: 'Self-reported', color: '#6b21a8', bg: '#f3e8ff' },
  observed_behavior: { label: 'Observed', color: '#92400e', bg: '#fef3c7' },
  hypothesis: { label: 'Hypothesis', color: '#78716c', bg: '#f5f5f4' },
  confirmed_insight: { label: 'Insight', color: '#065f46', bg: '#d1fae5' },
  effective_intervention: { label: 'What works', color: '#0369a1', bg: '#e0f2fe' },
  rejected_hypothesis: { label: 'Rejected', color: '#991b1b', bg: '#fee2e2' },
};

const DIM_LABELS = {
  identity: 'Identity & Self-Image',
  strengths: 'Strengths & Capabilities',
  motivations: 'Goals & Motivations',
  internal_barriers: 'Internal Barriers',
  external_barriers: 'External Barriers',
  decision_patterns: 'Decision Patterns',
  emotional_triggers: 'Emotional Triggers',
  recovery_patterns: 'Recovery & Resilience',
  behavioral_tendencies: 'Behavioral Tendencies',
  relationship_patterns: 'Relationship Patterns',
  protective_behaviors: 'Protective Behaviors',
  effective_interventions: 'What Works for You',
};

export default function MemoryReview() {
  const { profile } = useUser();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [insights, setInsights] = useState([]);
  const [filter, setFilter] = useState('all'); // all | pending | approved
  const [editing, setEditing] = useState(null); // id of insight being edited
  const [editText, setEditText] = useState('');
  const [saving, setSaving] = useState(false);
  const [discoveryProgress, setDiscoveryProgress] = useState(null);

  const DISCOVERY_OBJECTIVES = {
    1: { title: 'Understanding the participant', focus: 'What transformation would look like in behavior and experience' },
    2: { title: 'Identity and self-image', focus: 'Self-concept vs observable behavior' },
    3: { title: 'Potential and internal interference', focus: 'Separating event from interpretation' },
    4: { title: 'Success and failure', focus: 'How setbacks are evaluated' },
    5: { title: 'Personal power and action', focus: 'What meaningful action is being avoided' },
    6: { title: 'Transformation strategy', focus: 'Synthesize findings and agree priorities' },
  };

  useEffect(() => { loadInsights(); }, []);

  const loadInsights = async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data, error } = await supabase
      .from('coaching_operating_model')
      .select('*')
      .eq('user_id', user.id)
      .order('dimension')
      .order('created_at', { ascending: false });
    if (!error) setInsights(data || []);

    // Load discovery progress
    const { data: prog } = await supabase
      .from('coaching_progress')
      .select('discovery_completed, discovery_sessions_done')
      .eq('user_id', user.id)
      .eq('program_slug', insights?.[0]?.program_slug || 'personal-mastery')
      .maybeSingle();
    setDiscoveryProgress(prog);

    setLoading(false);
  };

  const approve = async (id) => {
    setSaving(true);
    await supabase.from('coaching_operating_model')
      .update({ approved: true, approved_at: new Date().toISOString() })
      .eq('id', id);
    setInsights(prev => prev.map(i => i.id === id ? { ...i, approved: true, approved_at: new Date().toISOString() } : i));
    setSaving(false);
  };

  const exclude = async (id) => {
    setSaving(true);
    // Store original classification in supporting_context prefix before excluding
    const insight = insights.find(i => i.id === id);
    const origClass = insight?.classification || 'hypothesis';
    const ctx = insight?.supporting_context || '';
    const newCtx = ctx.startsWith('[orig:') ? ctx : `[orig:${origClass}] ${ctx}`;
    await supabase.from('coaching_operating_model')
      .update({ classification: 'rejected_hypothesis', approved: false, supporting_context: newCtx })
      .eq('id', id);
    setInsights(prev => prev.map(i => i.id === id ? { ...i, classification: 'rejected_hypothesis', approved: false, supporting_context: newCtx } : i));
    setSaving(false);
  };

  const restore = async (id) => {
    setSaving(true);
    // Recover original classification from supporting_context prefix
    const insight = insights.find(i => i.id === id);
    const ctx = insight?.supporting_context || '';
    const origMatch = ctx.match(/^\[orig:(\w+)\]\s*/);
    const origClass = origMatch ? origMatch[1] : 'hypothesis';
    const cleanCtx = origMatch ? ctx.replace(origMatch[0], '') : ctx;
    await supabase.from('coaching_operating_model')
      .update({ classification: origClass, approved: false, supporting_context: cleanCtx })
      .eq('id', id);
    setInsights(prev => prev.map(i => i.id === id ? { ...i, classification: origClass, approved: false, supporting_context: cleanCtx } : i));
    setSaving(false);
  };

  const startEdit = (insight) => {
    setEditing(insight.id);
    setEditText(insight.content);
  };

  const saveEdit = async (id) => {
    if (!editText.trim()) return;
    setSaving(true);
    await supabase.from('coaching_operating_model')
      .update({ content: editText.trim(), updated_at: new Date().toISOString() })
      .eq('id', id);
    setInsights(prev => prev.map(i => i.id === id ? { ...i, content: editText.trim() } : i));
    setEditing(null);
    setEditText('');
    setSaving(false);
  };

  const cancelEdit = () => { setEditing(null); setEditText(''); };

  if (loading) return (
    <Layout userName={profile?.display_name}>
      <div className="loading"><div className="loading-spinner" /></div>
    </Layout>
  );

  const pending = insights.filter(i => !i.approved && i.classification !== 'rejected_hypothesis');
  const approved = insights.filter(i => i.approved);
  const excluded = insights.filter(i => i.classification === 'rejected_hypothesis');

  const filtered = filter === 'pending' ? pending :
    filter === 'approved' ? approved :
    filter === 'excluded' ? excluded : insights;

  // Group by dimension
  const grouped = {};
  for (const i of filtered) {
    const dim = i.dimension || 'other';
    if (!grouped[dim]) grouped[dim] = [];
    grouped[dim].push(i);
  }

  return (
    <Layout userName={profile?.display_name} backTo="/coaching/understanding" backLabel="Coach Understanding">
      <h1 className="page-title" style={{ fontWeight: 300, marginBottom: 8 }}>
        Personal Memory Review
      </h1>
      <p className="page-subtitle" style={{ marginBottom: 24, lineHeight: 1.6 }}>
        Review what your coach has learned about you. Approve what's accurate, correct what needs rewording,
        and exclude what came from testing. Only approved insights reach your coaching sessions.
      </p>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 12, marginBottom: 24 }}>
        <StatCard label="Pending" value={pending.length} color="#92400e" onClick={() => setFilter('pending')} active={filter === 'pending'} />
        <StatCard label="Approved" value={approved.length} color="#166534" onClick={() => setFilter('approved')} active={filter === 'approved'} />
        <StatCard label="Excluded" value={excluded.length} color="#991b1b" onClick={() => setFilter('excluded')} active={filter === 'excluded'} />
        <StatCard label="Total" value={insights.length} onClick={() => setFilter('all')} active={filter === 'all'} />
      </div>

      {/* Discovery Progress */}
      <div style={{ marginBottom: 24 }}>
        <h3 style={{ fontSize: 13, fontWeight: 600, letterSpacing: '1px', textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 12 }}>
          Discovery Objectives
        </h3>
        <div style={{ display: 'grid', gap: 8 }}>
          {Object.entries(DISCOVERY_OBJECTIVES).map(([num, obj]) => {
            const done = discoveryProgress?.discovery_sessions_done || [];
            const completed = done.includes(parseInt(num));
            return (
              <div key={num} style={{
                padding: '10px 14px', borderRadius: 8, display: 'flex', alignItems: 'center', gap: 10,
                border: '1px solid var(--border)',
                background: completed ? '#f0fdf4' : 'var(--surface)',
                opacity: completed ? 1 : 0.7,
              }}>
                <span style={{
                  width: 24, height: 24, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 12, fontWeight: 600,
                  background: completed ? '#166534' : 'var(--border)',
                  color: completed ? '#fff' : 'var(--text-secondary)',
                }}>
                  {completed ? '✓' : num}
                </span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 500 }}>{obj.title}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{obj.focus}</div>
                </div>
                <span style={{ fontSize: 11, color: completed ? '#166534' : 'var(--text-secondary)' }}>
                  {completed ? 'Complete' : 'Outstanding'}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Insight cards grouped by dimension */}
      {Object.entries(grouped)
        .sort(([a], [b]) => (DIM_LABELS[a] || a).localeCompare(DIM_LABELS[b] || b))
        .map(([dim, items]) => (
        <div key={dim} style={{ marginBottom: 24 }}>
          <h3 style={{ fontSize: 13, fontWeight: 600, letterSpacing: '1px', textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 12 }}>
            {DIM_LABELS[dim] || dim} ({items.length})
          </h3>
          {items.map(insight => {
            const type = TYPE_LABELS[insight.classification] || { label: insight.classification, color: '#6b7280', bg: '#f3f4f6' };
            const isExcluded = insight.classification === 'rejected_hypothesis';
            const isEditing = editing === insight.id;

            return (
              <div key={insight.id} style={{
                padding: 16, marginBottom: 8, borderRadius: 8,
                border: insight.approved ? '1px solid #86efac' :
                        isExcluded ? '1px solid #fca5a5' : '1px solid var(--border)',
                background: insight.approved ? '#f0fdf4' :
                             isExcluded ? '#fef2f2' : 'var(--surface)',
                opacity: isExcluded ? 0.6 : 1,
              }}>
                {/* Header */}
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8, flexWrap: 'wrap' }}>
                  <span style={{
                    fontSize: 11, padding: '2px 8px', borderRadius: 12,
                    background: type.bg, color: type.color, fontWeight: 500,
                  }}>
                    {type.label}
                  </span>
                  {insight.approved && (
                    <span style={{ fontSize: 11, color: '#166534', fontWeight: 500 }}>Approved</span>
                  )}
                  {isExcluded && (
                    <span style={{ fontSize: 11, color: '#991b1b', fontWeight: 500 }}>Excluded</span>
                  )}
                </div>

                {/* Content — editable or display */}
                {isEditing ? (
                  <div style={{ marginBottom: 8 }}>
                    <textarea
                      value={editText}
                      onChange={e => setEditText(e.target.value)}
                      style={{
                        width: '100%', minHeight: 80, padding: 8, borderRadius: 6,
                        border: '1px solid var(--border)', fontSize: 14, lineHeight: 1.5,
                        fontFamily: 'inherit', resize: 'vertical',
                      }}
                    />
                    <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                      <button onClick={() => saveEdit(insight.id)} disabled={saving}
                        style={{ padding: '4px 12px', borderRadius: 6, border: '1px solid #166534', background: '#dcfce7', color: '#166534', cursor: 'pointer', fontSize: 12 }}>
                        Save
                      </button>
                      <button onClick={cancelEdit}
                        style={{ padding: '4px 12px', borderRadius: 6, border: '1px solid var(--border)', background: 'transparent', cursor: 'pointer', fontSize: 12 }}>
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <p style={{ margin: '0 0 8px 0', fontSize: 14, lineHeight: 1.5 }}>
                    {insight.content}
                  </p>
                )}

                {/* Evidence */}
                {insight.supporting_context && !isEditing && (
                  <p style={{ margin: '0 0 8px 0', fontSize: 12, color: 'var(--text-secondary)', fontStyle: 'italic', lineHeight: 1.4 }}>
                    {insight.supporting_context.substring(0, 200)}{insight.supporting_context.length > 200 ? '...' : ''}
                  </p>
                )}

                {/* Actions */}
                {!isEditing && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {!insight.approved && !isExcluded && (
                      <Btn label="Approve" color="#166534" onClick={() => approve(insight.id)} />
                    )}
                    {!isExcluded && (
                      <Btn label="Correct" color="#1e40af" onClick={() => startEdit(insight)} />
                    )}
                    {!isExcluded && (
                      <Btn label="Exclude" color="#991b1b" onClick={() => exclude(insight.id)} />
                    )}
                    {isExcluded && (
                      <Btn label="Restore" color="#92400e" onClick={() => restore(insight.id)} />
                    )}
                    {insight.approved && (
                      <Btn label="Unapprove" color="#78716c" onClick={async () => {
                        await supabase.from('coaching_operating_model')
                          .update({ approved: false, approved_at: null }).eq('id', insight.id);
                        setInsights(prev => prev.map(i => i.id === insight.id ? { ...i, approved: false, approved_at: null } : i));
                      }} />
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ))}

      {filtered.length === 0 && (
        <p style={{ color: 'var(--text-secondary)', textAlign: 'center', padding: 32 }}>
          {filter === 'all' ? 'No insights yet. Start a coaching session to build your personal memory.' :
           filter === 'approved' ? 'No approved insights yet. Review your pending insights above.' :
           filter === 'excluded' ? 'No excluded insights.' :
           'No pending insights — all reviewed.'}
        </p>
      )}
    </Layout>
  );
}

function StatCard({ label, value, color, onClick, active }) {
  return (
    <div onClick={onClick} style={{
      padding: '14px 12px', textAlign: 'center', cursor: 'pointer',
      border: active ? `2px solid ${color || 'var(--text)'}` : '1px solid var(--border)',
      background: active ? (color ? `${color}08` : 'var(--bg-card-light)') : 'transparent',
      transition: 'all 0.2s ease',
    }}>
      <div style={{ fontSize: '1.4rem', fontWeight: 300, fontFamily: 'var(--font-serif)', color: color || 'var(--text)' }}>{value}</div>
      <div style={{ fontSize: '0.62rem', fontWeight: 500, letterSpacing: '1px', textTransform: 'uppercase', marginTop: 4, color: 'var(--text-mid)' }}>{label}</div>
    </div>
  );
}

function Btn({ label, color, onClick }) {
  return (
    <button onClick={onClick} style={{
      padding: '5px 14px', border: `1px solid ${color}`,
      background: 'transparent', color, cursor: 'pointer', fontSize: '0.72rem', fontWeight: 500,
      letterSpacing: '0.5px', transition: 'opacity 0.2s',
    }}>
      {label}
    </button>
  );
}
