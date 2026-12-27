import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

const TYPE_LABELS = {
  confirmed_fact: { label: 'Confirmed fact', color: '#166534', bg: '#dcfce7' },
  stated_aspiration: { label: 'Aspiration', color: '#1e40af', bg: '#dbeafe' },
  self_reported_tendency: { label: 'Self-reported', color: '#6b21a8', bg: '#f3e8ff' },
  observed_behavior: { label: 'Observed', color: '#92400e', bg: '#fef3c7' },
  hypothesis: { label: 'Hypothesis', color: '#78716c', bg: '#f5f5f4' },
  confirmed_insight: { label: 'Insight', color: '#065f46', bg: '#d1fae5' },
  effective_intervention: { label: 'What works', color: '#0369a1', bg: '#e0f2fe' },
};

const SESSION_CATEGORIES = {
  genuine_development: { label: 'Genuine Development', color: '#166534', bg: '#dcfce7', icon: '✓' },
  mixed: { label: 'Mixed', color: '#92400e', bg: '#fef3c7', icon: '◐' },
  system_evaluation: { label: 'System Evaluation', color: '#6b7280', bg: '#f3f4f6', icon: '⚙' },
  technical_test: { label: 'Technical Test', color: '#991b1b', bg: '#fee2e2', icon: '×' },
};

const RECOMMENDATION_STYLES = {
  retain: { label: 'Retain', color: '#166534', bg: '#dcfce7' },
  review: { label: 'Review', color: '#92400e', bg: '#fef3c7' },
  exclude: { label: 'Exclude', color: '#991b1b', bg: '#fee2e2' },
};

export default function MemoryReview() {
  const { profile } = useUser();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('insights'); // 'insights' | 'sessions' | 'discovery'
  const [filter, setFilter] = useState('all'); // 'all' | 'retain' | 'review' | 'exclude'
  const [actions, setActions] = useState({}); // { insightId: 'retain' | 'exclude' }
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    runReconciliation();
  }, []);

  const runReconciliation = async () => {
    setLoading(true);
    setError(null);
    try {
      const { data: result, error: fnError } = await supabase.functions.invoke('reconcile-sessions');
      if (fnError) throw fnError;
      if (result.error) throw new Error(result.error);
      setData(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const setAction = (id, action) => {
    setActions(prev => ({ ...prev, [id]: action }));
  };

  const applyDecisions = async () => {
    setApplying(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Process excludes — delete those insights
      const excludeIds = Object.entries(actions)
        .filter(([, action]) => action === 'exclude')
        .map(([id]) => id);

      if (excludeIds.length > 0) {
        await supabase.from('coaching_operating_model')
          .delete()
          .in('id', excludeIds);
      }

      // Process retains — approve those insights
      const retainIds = Object.entries(actions)
        .filter(([, action]) => action === 'retain')
        .map(([id]) => id);

      if (retainIds.length > 0) {
        await supabase.from('coaching_operating_model')
          .update({ approved: true, approved_at: new Date().toISOString() })
          .in('id', retainIds);
      }

      // Refresh
      setActions({});
      await runReconciliation();
    } catch (err) {
      setError(err.message);
    } finally {
      setApplying(false);
    }
  };

  const pendingCount = Object.keys(actions).length;

  if (loading) return (
    <Layout userName={profile?.display_name}>
      <div className="loading"><div className="loading-spinner" /></div>
      <p style={{ textAlign: 'center', marginTop: 16, color: 'var(--text-secondary)' }}>
        Analyzing your coaching history...
      </p>
    </Layout>
  );

  if (error) return (
    <Layout userName={profile?.display_name}>
      <h1 className="page-title" style={{ fontWeight: 300 }}>Memory Review</h1>
      <div style={{ background: '#fee2e2', padding: 16, borderRadius: 8, color: '#991b1b' }}>
        Error: {error}
      </div>
      <button onClick={runReconciliation} style={{ marginTop: 16, padding: '8px 16px', cursor: 'pointer' }}>
        Retry
      </button>
    </Layout>
  );

  if (!data) return null;

  const filteredInsights = data.insights.filter(i =>
    filter === 'all' || i.recommendation.recommendation === filter
  );

  return (
    <Layout userName={profile?.display_name} backTo="/coaching/understanding" backLabel="Coach Understanding">
      <h1 className="page-title" style={{ fontWeight: 300, marginBottom: 8 }}>
        Personal Memory Review
      </h1>
      <p className="page-subtitle" style={{ marginBottom: 24, lineHeight: 1.6 }}>
        Before beginning regular coaching, review what your coach has learned from previous sessions.
        Retain what's accurate, exclude what came from testing, and correct anything that doesn't fit.
      </p>

      {/* Stats summary */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12, marginBottom: 32 }}>
        <StatCard label="Sessions" value={data.stats.total_sessions} sub={`${data.stats.genuine_development} genuine`} />
        <StatCard label="Insights" value={data.stats.total_insights} sub={`${data.stats.retain} retain`} />
        <StatCard label="Need Review" value={data.stats.review} sub="from mixed sessions" color="#92400e" />
        <StatCard label="Recommend Exclude" value={data.stats.exclude} sub="from tests" color="#991b1b" />
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 24, borderBottom: '1px solid var(--border)' }}>
        {[
          { key: 'insights', label: `Coaching Memory (${data.insights.length})` },
          { key: 'sessions', label: `Session Classification (${data.sessions.length})` },
          { key: 'discovery', label: `Discovery Progress (${data.discovery.sessions.length})` },
        ].map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            style={{
              padding: '8px 16px',
              background: 'none',
              border: 'none',
              borderBottom: tab === t.key ? '2px solid var(--text)' : '2px solid transparent',
              fontWeight: tab === t.key ? 600 : 400,
              cursor: 'pointer',
              color: 'var(--text)',
              fontSize: 14,
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Insights Tab */}
      {tab === 'insights' && (
        <>
          {/* Filter bar */}
          <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
            {['all', 'retain', 'review', 'exclude'].map(f => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                style={{
                  padding: '4px 12px',
                  borderRadius: 16,
                  border: filter === f ? '1px solid var(--text)' : '1px solid var(--border)',
                  background: filter === f ? 'var(--surface-alt)' : 'transparent',
                  cursor: 'pointer',
                  fontSize: 13,
                  color: 'var(--text)',
                }}
              >
                {f === 'all' ? 'All' : f.charAt(0).toUpperCase() + f.slice(1)}
                {f !== 'all' && ` (${data.insights.filter(i => i.recommendation.recommendation === f).length})`}
              </button>
            ))}
            {pendingCount > 0 && (
              <button
                onClick={applyDecisions}
                disabled={applying}
                style={{
                  marginLeft: 'auto',
                  padding: '6px 16px',
                  borderRadius: 8,
                  border: 'none',
                  background: '#166534',
                  color: 'white',
                  cursor: 'pointer',
                  fontSize: 13,
                  fontWeight: 500,
                }}
              >
                {applying ? 'Applying...' : `Apply ${pendingCount} decision${pendingCount > 1 ? 's' : ''}`}
              </button>
            )}
          </div>

          {/* Insight cards */}
          {filteredInsights.map(insight => {
            const type = TYPE_LABELS[insight.classification_type] || { label: insight.classification_type, color: '#6b7280', bg: '#f3f4f6' };
            const rec = RECOMMENDATION_STYLES[insight.recommendation.recommendation];
            const action = actions[insight.id];

            return (
              <div key={insight.id} style={{
                padding: 16,
                marginBottom: 12,
                borderRadius: 8,
                border: action === 'exclude' ? '1px solid #fca5a5' :
                         action === 'retain' ? '1px solid #86efac' :
                         '1px solid var(--border)',
                background: action === 'exclude' ? '#fef2f2' :
                             action === 'retain' ? '#f0fdf4' :
                             'var(--surface)',
                opacity: action === 'exclude' ? 0.7 : 1,
              }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8, flexWrap: 'wrap' }}>
                  <span style={{
                    fontSize: 11, padding: '2px 8px', borderRadius: 12,
                    background: type.bg, color: type.color, fontWeight: 500,
                  }}>
                    {type.label}
                  </span>
                  <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                    {insight.dimension}
                  </span>
                  <span style={{
                    fontSize: 11, padding: '2px 8px', borderRadius: 12,
                    background: rec.bg, color: rec.color, fontWeight: 500,
                    marginLeft: 'auto',
                  }}>
                    {rec.label}
                  </span>
                </div>

                <p style={{ margin: '0 0 8px 0', fontSize: 14, lineHeight: 1.5 }}>
                  {insight.content}
                </p>

                {insight.evidence && (
                  <p style={{ margin: '0 0 8px 0', fontSize: 12, color: 'var(--text-secondary)', fontStyle: 'italic' }}>
                    Evidence: "{insight.evidence}"
                  </p>
                )}

                <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 12, flexWrap: 'wrap' }}>
                  {insight.source_focus && (
                    <span style={{ color: 'var(--text-secondary)' }}>
                      {insight.source_focus}
                    </span>
                  )}
                  {insight.source_date && (
                    <span style={{ color: 'var(--text-secondary)' }}>
                      · {new Date(insight.source_date).toLocaleDateString()}
                    </span>
                  )}
                  <span style={{ color: 'var(--text-secondary)' }}>
                    · {insight.recommendation.reasoning}
                  </span>
                  {insight.approved && (
                    <span style={{ fontSize: 11, color: '#166534', fontWeight: 500 }}>Already approved</span>
                  )}
                </div>

                {/* Action buttons */}
                <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                  <ActionButton
                    label="Retain"
                    active={action === 'retain'}
                    color="#166534"
                    onClick={() => setAction(insight.id, action === 'retain' ? undefined : 'retain')}
                  />
                  <ActionButton
                    label="Exclude"
                    active={action === 'exclude'}
                    color="#991b1b"
                    onClick={() => setAction(insight.id, action === 'exclude' ? undefined : 'exclude')}
                  />
                </div>
              </div>
            );
          })}

          {filteredInsights.length === 0 && (
            <p style={{ color: 'var(--text-secondary)', textAlign: 'center', padding: 32 }}>
              No insights match this filter.
            </p>
          )}
        </>
      )}

      {/* Sessions Tab */}
      {tab === 'sessions' && (
        <div>
          {data.sessions.map(session => {
            const cat = SESSION_CATEGORIES[session.classification.category] || SESSION_CATEGORIES.technical_test;
            return (
              <div key={session.id} style={{
                padding: 12,
                marginBottom: 8,
                borderRadius: 8,
                border: '1px solid var(--border)',
                background: 'var(--surface)',
              }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6 }}>
                  <span style={{
                    fontSize: 11, padding: '2px 8px', borderRadius: 12,
                    background: cat.bg, color: cat.color, fontWeight: 500,
                  }}>
                    {cat.icon} {cat.label}
                  </span>
                  <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    {new Date(session.date).toLocaleDateString()} · {Math.round(session.duration / 60)}min · {session.exchanges} exchanges
                  </span>
                  <span style={{ fontSize: 11, color: 'var(--text-secondary)', marginLeft: 'auto' }}>
                    {Math.round(session.classification.confidence * 100)}% confidence
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: 13, fontWeight: 500 }}>{session.focus}</p>
                {session.summary && (
                  <p style={{ margin: '4px 0 0 0', fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                    {session.summary.substring(0, 200)}{session.summary.length > 200 ? '...' : ''}
                  </p>
                )}
                <p style={{ margin: '4px 0 0 0', fontSize: 11, color: 'var(--text-secondary)' }}>
                  {session.classification.reasoning}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Discovery Tab */}
      {tab === 'discovery' && (
        <div>
          <div style={{
            padding: 16, marginBottom: 16, borderRadius: 8,
            background: 'var(--surface)', border: '1px solid var(--border)',
          }}>
            <h3 style={{ margin: '0 0 8px 0', fontWeight: 500, fontSize: 15 }}>Discovery Progression</h3>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              {data.discovery.sessions.length} discovery sessions found.
              {' '}{data.discovery.sessions.filter(d => d.meaningful).length} achieved meaningful objectives.
              {' '}Sessions should be counted based on objectives achieved, not sessions started.
            </p>
          </div>

          {data.discovery.sessions.map((d, i) => (
            <div key={i} style={{
              padding: 12,
              marginBottom: 8,
              borderRadius: 8,
              border: '1px solid var(--border)',
              background: d.meaningful ? '#f0fdf4' : 'var(--surface)',
            }}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <span style={{
                  fontSize: 11, padding: '2px 8px', borderRadius: 12,
                  background: d.meaningful ? '#dcfce7' : '#fee2e2',
                  color: d.meaningful ? '#166534' : '#991b1b',
                  fontWeight: 500,
                }}>
                  {d.meaningful ? 'Meaningful' : 'Not meaningful'}
                </span>
                <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  {new Date(d.date).toLocaleDateString()} · {Math.round(d.duration_seconds / 60)}min · {d.exchanges} exchanges
                </span>
              </div>
              <div style={{ display: 'flex', gap: 16, marginTop: 6, fontSize: 12, color: 'var(--text-secondary)' }}>
                <span>Insight: {d.has_insight ? 'Yes' : 'No'}</span>
                <span>Commitment: {d.has_commitment ? 'Yes' : 'No'}</span>
                <span>Classification: {d.classification}</span>
              </div>
            </div>
          ))}

          {data.discovery.sessions.length === 0 && (
            <p style={{ color: 'var(--text-secondary)', textAlign: 'center', padding: 32 }}>
              No discovery sessions found.
            </p>
          )}
        </div>
      )}
    </Layout>
  );
}

function StatCard({ label, value, sub, color }) {
  return (
    <div style={{
      padding: 16, borderRadius: 8, border: '1px solid var(--border)',
      background: 'var(--surface)', textAlign: 'center',
    }}>
      <div style={{ fontSize: 28, fontWeight: 300, color: color || 'var(--text)' }}>{value}</div>
      <div style={{ fontSize: 13, fontWeight: 500, marginTop: 4 }}>{label}</div>
      {sub && <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

function ActionButton({ label, active, color, onClick }) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: '4px 12px',
        borderRadius: 6,
        border: active ? `1px solid ${color}` : '1px solid var(--border)',
        background: active ? `${color}10` : 'transparent',
        color: active ? color : 'var(--text-secondary)',
        cursor: 'pointer',
        fontSize: 12,
        fontWeight: active ? 500 : 400,
      }}
    >
      {label}
    </button>
  );
}
