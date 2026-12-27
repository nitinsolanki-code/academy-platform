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
  rejected_hypothesis: { label: 'Rejected', color: '#991b1b', bg: '#fee2e2' },
  effective_intervention: { label: 'What works', color: '#0369a1', bg: '#e0f2fe' },
};

const DIMENSION_ORDER = [
  'ambition', 'professional_strengths', 'growth_opportunity', 'interference',
  'business_aspiration', 'relationship_aspiration', 'spiritual_foundation',
  'philosophy', 'values', 'identity', 'purpose', 'communication_style',
];

export default function CoachUnderstanding() {
  const { profile } = useUser();
  const navigate = useNavigate();
  const [dimensions, setDimensions] = useState([]);
  const [coachingProfile, setCoachingProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessions, setSessions] = useState([]);

  useEffect(() => {
    const load = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Load operating model dimensions (exclude rejected)
      const { data: dims } = await supabase
        .from('coaching_operating_model')
        .select('*')
        .eq('user_id', user.id)
        .neq('classification', 'rejected_hypothesis')
        .order('dimension');
      setDimensions(dims || []);

      // Load coaching profile
      const { data: cp } = await supabase
        .from('coaching_profiles')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();
      setCoachingProfile(cp);

      // Load session insights
      const { data: sess } = await supabase
        .from('coaching_sessions')
        .select('id, focus, session_date, discovery_insight, commitment_made, summary, session_status')
        .eq('user_id', user.id)
        .neq('session_status', 'test')
        .order('session_date', { ascending: false })
        .limit(20);
      setSessions(sess || []);

      setLoading(false);
    };
    load();
  }, []);

  const approveInsight = async (id) => {
    await supabase.from('coaching_operating_model')
      .update({ approved: true, approved_at: new Date().toISOString() })
      .eq('id', id);
    setDimensions(prev => prev.map(d => d.id === id ? { ...d, approved: true } : d));
  };

  const rejectInsight = async (id) => {
    await supabase.from('coaching_operating_model')
      .update({ classification: 'rejected_hypothesis', approved: false })
      .eq('id', id);
    setDimensions(prev => prev.filter(d => d.id !== id));
  };

  if (loading) return <Layout userName={profile?.display_name}><div className="loading"><div className="loading-spinner" /></div></Layout>;

  const insights = sessions.filter(s => s.discovery_insight);
  const commitments = sessions.filter(s => s.commitment_made);

  // Group dimensions by category
  const grouped = {};
  for (const dim of dimensions) {
    const key = dim.dimension || 'other';
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(dim);
  }

  return (
    <Layout userName={profile?.display_name} backTo="/coaching" backLabel="Today">
      <h1 className="page-title" style={{ fontWeight: 300, marginBottom: 8 }}>
        My Coach's Understanding
      </h1>
      <p className="page-subtitle" style={{ marginBottom: 16, lineHeight: 1.6 }}>
        What your coach has learned about you through conversations.
        Everything here is a working understanding — correct anything that doesn't fit.
      </p>

      <div
        onClick={() => navigate('/coaching/memory-review')}
        style={{
          padding: '12px 16px', marginBottom: 24, borderRadius: 8,
          border: '1px solid var(--border)', background: 'var(--surface)',
          cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 12,
        }}
      >
        <span style={{ fontSize: 20 }}>◎</span>
        <div>
          <div style={{ fontSize: 14, fontWeight: 500 }}>Review Historical Memory</div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            Reconcile coaching insights from previous sessions — retain what's real, exclude testing artifacts
          </div>
        </div>
        <span style={{ marginLeft: 'auto', color: 'var(--text-secondary)' }}>→</span>
      </div>

      {/* Profile snapshot */}
      {coachingProfile && (coachingProfile.vision || coachingProfile.values?.length > 0) && (
        <div className="card" style={{ marginBottom: 24 }}>
          <div style={{ fontSize: '0.65rem', fontWeight: 600, letterSpacing: '1.5px',
            textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 16 }}>
            Foundation
          </div>
          {coachingProfile.vision && (
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 500, color: 'var(--text-mid)', marginBottom: 4 }}>Vision</div>
              <div style={{ fontSize: '0.9rem', lineHeight: 1.6 }}>{coachingProfile.vision}</div>
            </div>
          )}
          {coachingProfile.identity_statement && (
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 500, color: 'var(--text-mid)', marginBottom: 4 }}>Identity</div>
              <div style={{ fontSize: '0.9rem', lineHeight: 1.6 }}>{coachingProfile.identity_statement}</div>
            </div>
          )}
          {coachingProfile.north_star && (
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 500, color: 'var(--text-mid)', marginBottom: 4 }}>North Star</div>
              <div style={{ fontSize: '0.9rem', lineHeight: 1.6 }}>{coachingProfile.north_star}</div>
            </div>
          )}
          {coachingProfile.values?.length > 0 && (
            <div>
              <div style={{ fontSize: '0.75rem', fontWeight: 500, color: 'var(--text-mid)', marginBottom: 4 }}>Values</div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {coachingProfile.values.map((v, i) => (
                  <span key={i} style={{ padding: '4px 12px', borderRadius: 20, fontSize: '0.8rem',
                    border: '1px solid var(--border)', color: 'var(--text)' }}>{v}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Operating model dimensions */}
      {dimensions.length > 0 ? (
        <div style={{ marginBottom: 24 }}>
          <div style={{ fontSize: '0.65rem', fontWeight: 600, letterSpacing: '1.5px',
            textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 16 }}>
            Your Coach's Understanding
          </div>
          <div style={{ display: 'grid', gap: 12 }}>
            {Object.entries(grouped).sort(([a], [b]) => {
              const ai = DIMENSION_ORDER.indexOf(a);
              const bi = DIMENSION_ORDER.indexOf(b);
              return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
            }).map(([dimension, items]) => (
              <div key={dimension} className="card" style={{ padding: '16px 20px' }}>
                <div style={{ fontSize: '0.82rem', fontWeight: 500, marginBottom: 8,
                  textTransform: 'capitalize' }}>
                  {dimension.replace(/_/g, ' ')}
                </div>
                {items.map((item, i) => {
                  const typeInfo = TYPE_LABELS[item.classification] || TYPE_LABELS.hypothesis;
                  return (
                    <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', marginBottom: 6 }}>
                      <span style={{
                        fontSize: '0.6rem', padding: '2px 6px', borderRadius: 4,
                        background: typeInfo.bg, color: typeInfo.color, fontWeight: 500,
                        whiteSpace: 'nowrap', marginTop: 2,
                      }}>
                        {typeInfo.label}
                      </span>
                      <span style={{ fontSize: '0.85rem', lineHeight: 1.5, color: 'var(--text)', flex: 1 }}>
                        {item.content || item.observation}
                      </span>
                      {item.approved && (
                        <span style={{ fontSize: '0.6rem', padding: '2px 6px', borderRadius: 4,
                          background: '#dcfce7', color: '#166534', fontWeight: 500, whiteSpace: 'nowrap', marginTop: 2 }}>
                          Approved
                        </span>
                      )}
                      {!item.approved && (
                        <span style={{ display: 'flex', gap: 4, marginLeft: 8, flexShrink: 0 }}>
                          <button onClick={() => approveInsight(item.id)}
                            style={{ background: '#dcfce7', color: '#166534', border: 'none',
                              borderRadius: 4, padding: '2px 8px', fontSize: '0.65rem',
                              cursor: 'pointer', fontWeight: 500 }}>✓</button>
                          <button onClick={() => rejectInsight(item.id)}
                            style={{ background: '#fee2e2', color: '#991b1b', border: 'none',
                              borderRadius: 4, padding: '2px 8px', fontSize: '0.65rem',
                              cursor: 'pointer', fontWeight: 500 }}>✕</button>
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="card" style={{ textAlign: 'center', padding: '48px 24px', marginBottom: 24 }}>
          <h3 style={{ fontFamily: 'var(--font-serif)', fontWeight: 300, margin: '0 0 8px' }}>
            Still getting to know you
          </h3>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-mid)', margin: '0 0 8px' }}>
            Your coach builds its understanding through conversations.
            Complete your Discovery Sessions to develop a detailed picture.
          </p>
        </div>
      )}

      {/* Discoveries from sessions */}
      {insights.length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <div style={{ fontSize: '0.65rem', fontWeight: 600, letterSpacing: '1.5px',
            textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 12 }}>
            Discoveries
          </div>
          <div style={{ display: 'grid', gap: 8 }}>
            {insights.map(s => (
              <div key={s.id} style={{
                padding: '12px 16px', borderRadius: 8,
                background: 'var(--card-bg, #f7f5f0)',
                display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start',
              }}>
                <div style={{ fontSize: '0.85rem', lineHeight: 1.5, flex: 1 }}>{s.discovery_insight}</div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-mid)', whiteSpace: 'nowrap', marginLeft: 12 }}>
                  {new Date(s.session_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Commitments */}
      {commitments.length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <div style={{ fontSize: '0.65rem', fontWeight: 600, letterSpacing: '1.5px',
            textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 12 }}>
            Commitments from sessions
          </div>
          <div style={{ display: 'grid', gap: 8 }}>
            {commitments.map(s => (
              <div key={s.id} style={{
                padding: '12px 16px', borderRadius: 8,
                border: '1px solid var(--border)',
              }}>
                <div style={{ fontSize: '0.85rem', lineHeight: 1.5 }}>{s.commitment_made}</div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-mid)', marginTop: 4 }}>
                  {new Date(s.session_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · {s.focus}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Session count */}
      <div style={{ textAlign: 'center', paddingTop: 16, borderTop: '1px solid var(--border)',
        fontSize: '0.75rem', color: 'var(--text-mid)' }}>
        Based on {sessions.length} coaching session{sessions.length !== 1 ? 's' : ''}
        {' · '}
        <span style={{ cursor: 'pointer', textDecoration: 'underline' }}
          onClick={() => navigate('/coaching/history')}>View history</span>
      </div>
    </Layout>
  );
}
