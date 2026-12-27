import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

export default function MyLife() {
  const navigate = useNavigate();
  const { profile, user } = useUser();
  const [loading, setLoading] = useState(true);
  const [philosophy, setPhilosophy] = useState(null);
  const [priorities, setPriorities] = useState([]);
  const [patterns, setPatterns] = useState([]);
  const [beliefCount, setBeliefCount] = useState(0);
  const [commitmentCount, setCommitmentCount] = useState(0);

  useEffect(() => {
    if (!user?.id) return;
    loadData();
  }, [user?.id]);

  const loadData = async () => {
    setLoading(true);
    const results = await Promise.allSettled([
      supabase
        .from('coaching_profiles')
        .select('vision, identity, north_star')
        .eq('user_id', user.id)
        .single(),
      supabase
        .from('coaching_operating_model')
        .select('*')
        .eq('user_id', user.id)
        .eq('approved', true),
      supabase
        .from('coaching_operating_model')
        .select('*')
        .eq('user_id', user.id)
        .eq('approved', false)
        .neq('classification', 'rejected_hypothesis'),
      supabase
        .from('belief_register')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('status', 'active'),
      supabase
        .from('commitments')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('status', 'active'),
    ]);

    if (results[0].status === 'fulfilled' && results[0].value.data) {
      setPhilosophy(results[0].value.data);
    }
    if (results[1].status === 'fulfilled' && results[1].value.data) {
      setPriorities(results[1].value.data);
    }
    if (results[2].status === 'fulfilled' && results[2].value.data) {
      setPatterns(results[2].value.data);
    }
    if (results[3].status === 'fulfilled') {
      setBeliefCount(results[3].value.count || 0);
    }
    if (results[4].status === 'fulfilled') {
      setCommitmentCount(results[4].value.count || 0);
    }

    setLoading(false);
  };

  if (loading) {
    return (
      <Layout userName={profile?.display_name} backTo="/coaching" backLabel="Coaching">
        <div className="loading"><div className="loading-spinner" /></div>
      </Layout>
    );
  }

  const hasData = philosophy || priorities.length > 0 || patterns.length > 0 || beliefCount > 0 || commitmentCount > 0;

  return (
    <Layout userName={profile?.display_name} backTo="/coaching" backLabel="Coaching">
      <h1 className="page-title" style={{ fontSize: '1.6rem', fontWeight: 300 }}>My Life</h1>
      <p className="page-subtitle" style={{ marginBottom: 16, fontWeight: 300 }}>
        What your coaches understand about you
      </p>

      {/* Links to memory management */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 24, flexWrap: 'wrap' }}>
        <span onClick={() => navigate('/coaching/understanding')}
          style={{ fontSize: 13, color: 'var(--text-secondary)', cursor: 'pointer', textDecoration: 'underline' }}>
          Coach's Understanding
        </span>
        <span style={{ color: 'var(--text-secondary)' }}>·</span>
        <span onClick={() => navigate('/coaching/memory-review')}
          style={{ fontSize: 13, color: 'var(--text-secondary)', cursor: 'pointer', textDecoration: 'underline' }}>
          Memory Review
        </span>
      </div>

      {!hasData ? (
        <div className="card" style={{ textAlign: 'center', padding: '48px 32px' }}>
          <h3 style={{ fontFamily: 'var(--font-serif)', fontWeight: 300, fontSize: '1.2rem', marginBottom: 8 }}>
            No data yet
          </h3>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-mid)', fontWeight: 300 }}>
            Start a coaching session to build your personal model.
          </p>
          <button className="btn-primary" onClick={() => navigate('/coaching')}
            style={{ marginTop: 20, padding: '10px 24px', fontSize: '0.7rem' }}>
            Begin coaching
          </button>
        </div>
      ) : (
        <>
          {/* Personal Philosophy */}
          {philosophy && (philosophy.vision || philosophy.identity || philosophy.north_star) && (
            <div className="card" style={{ marginBottom: 16 }}>
              <div className="eyebrow" style={{ marginBottom: 16 }}>Personal Philosophy</div>
              {philosophy.vision && (
                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: 500, letterSpacing: '1px', textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 6 }}>Vision</div>
                  <div style={{ fontSize: '0.9rem', fontWeight: 300, lineHeight: 1.6 }}>{philosophy.vision}</div>
                </div>
              )}
              {philosophy.identity && (
                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: 500, letterSpacing: '1px', textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 6 }}>Identity</div>
                  <div style={{ fontSize: '0.9rem', fontWeight: 300, lineHeight: 1.6 }}>{philosophy.identity}</div>
                </div>
              )}
              {philosophy.north_star && (
                <div>
                  <div style={{ fontSize: '0.75rem', fontWeight: 500, letterSpacing: '1px', textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 6 }}>North Star</div>
                  <div style={{ fontSize: '0.9rem', fontWeight: 300, lineHeight: 1.6 }}>{philosophy.north_star}</div>
                </div>
              )}
            </div>
          )}

          {/* Development Priorities */}
          {priorities.length > 0 && (
            <div className="card" style={{ marginBottom: 16 }}>
              <div className="eyebrow" style={{ marginBottom: 16 }}>Development Priorities</div>
              {priorities.map((item, i) => (
                <div key={item.id || i} style={{
                  padding: '12px 0',
                  borderBottom: i < priorities.length - 1 ? '1px solid rgba(26, 28, 30, 0.06)' : 'none',
                  fontSize: '0.88rem', fontWeight: 300, lineHeight: 1.6,
                }}>
                  {item.insight || item.title || item.content || JSON.stringify(item)}
                </div>
              ))}
            </div>
          )}

          {/* Patterns to Explore */}
          {patterns.length > 0 && (
            <div className="card" style={{ marginBottom: 16 }}>
              <div className="eyebrow" style={{ marginBottom: 16 }}>Patterns to Explore</div>
              {patterns.map((item, i) => (
                <div key={item.id || i} style={{
                  padding: '12px 0',
                  borderBottom: i < patterns.length - 1 ? '1px solid rgba(26, 28, 30, 0.06)' : 'none',
                  fontSize: '0.88rem', fontWeight: 300, lineHeight: 1.6, color: 'var(--text-mid)',
                }}>
                  {item.insight || item.title || item.content || JSON.stringify(item)}
                </div>
              ))}
            </div>
          )}

          {/* Quick Access */}
          <div className="card" style={{ marginBottom: 16, padding: 0 }}>
            <div className="eyebrow" style={{ padding: '16px 32px 8px' }}>Quick Access</div>
            {[
              { label: 'Coaching Profile', path: '/coaching/profile' },
              { label: `Belief Register`, count: beliefCount, path: '/coaching/beliefs' },
              { label: `Commitments`, count: commitmentCount, path: '/coaching/commitments' },
              { label: 'Coaching Journal', path: '/coaching/journal' },
            ].map((item, i) => (
              <div key={i}
                className="doc-item"
                style={{
                  padding: '14px 32px', cursor: 'pointer',
                  borderBottom: i < 3 ? '1px solid rgba(26, 28, 30, 0.06)' : 'none',
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                }}
                onClick={() => navigate(item.path)}
              >
                <span className="doc-name" style={{ fontSize: '0.88rem', fontWeight: 300 }}>
                  {item.label}
                  {item.count !== undefined && (
                    <span style={{ color: 'var(--text-mid)', marginLeft: 8 }}>({item.count} active)</span>
                  )}
                </span>
                <span className="doc-action" style={{ color: 'var(--text-mid)' }}>&rarr;</span>
              </div>
            ))}
          </div>

          {/* Stats Footer */}
          <div style={{
            textAlign: 'center', padding: '16px 0', fontSize: '0.78rem',
            color: 'var(--text-mid)', fontWeight: 300, letterSpacing: '0.3px',
          }}>
            {priorities.length} approved insight{priorities.length !== 1 ? 's' : ''} &middot;{' '}
            {beliefCount} active belief{beliefCount !== 1 ? 's' : ''} &middot;{' '}
            {commitmentCount} commitment{commitmentCount !== 1 ? 's' : ''}
          </div>
        </>
      )}
    </Layout>
  );
}
