import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

export default function ProgramCatalog() {
  const navigate = useNavigate();
  const { profile } = useUser();
  const [programs, setPrograms] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.from('coaching_programs')
      .select('*')
      .order('name')
      .then(({ data }) => {
        setPrograms(data || []);
        setLoading(false);
      });
  }, []);

  if (loading) {
    return <Layout userName={profile?.display_name}><div className="loading"><div className="loading-spinner" /></div></Layout>;
  }

  const activePrograms = programs.filter(p => p.status === 'active');
  const availablePrograms = programs.filter(p => p.status !== 'active');

  return (
    <Layout userName={profile?.display_name}>
      <button className="btn-secondary" onClick={() => navigate('/')}
        style={{ marginBottom: 24, padding: '6px 14px', fontSize: '0.65rem' }}>
        &larr; Back
      </button>

      <h1 className="page-title" style={{ fontWeight: 300 }}>Program Catalog</h1>
      <p className="page-subtitle" style={{ marginBottom: 16 }}>
        Browse available coaching programs.
      </p>

      <div style={{ fontSize: '0.75rem', color: 'var(--text-mid)', marginBottom: 32 }}>
        {activePrograms.length} active &middot; {availablePrograms.length} available
      </div>

      {activePrograms.length > 0 && (
        <>
          <div className="eyebrow" style={{ marginBottom: 16 }}>Active Programs</div>
          {activePrograms.map(prog => (
            <div key={prog.id} className="card" style={{
              borderLeft: '3px solid var(--accent)',
              marginBottom: 16,
              padding: '24px 28px',
              cursor: 'pointer',
              transition: 'background 0.15s ease',
            }}
              onClick={() => navigate(`/coaching/program/${prog.slug}`)}
              onMouseEnter={e => e.currentTarget.style.background = 'rgba(201,169,110,0.04)'}
              onMouseLeave={e => e.currentTarget.style.background = ''}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.15rem', fontWeight: 400, margin: '0 0 6px 0' }}>
                    {prog.name}
                  </h2>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-mid)', margin: '0 0 12px 0', lineHeight: 1.5 }}>
                    {prog.description}
                  </p>
                </div>
                <span className="badge badge-active" style={{ fontSize: '0.6rem', flexShrink: 0 }}>Active</span>
              </div>
              <div style={{ display: 'flex', gap: 24, fontSize: '0.72rem', color: 'var(--text-light)' }}>
                {prog.coach_name && <span>Coach: {prog.coach_name}</span>}
                {prog.duration_weeks && <span>{prog.duration_weeks} weeks</span>}
                {prog.discovery_sessions > 0 && <span>{prog.discovery_sessions} discovery sessions</span>}
              </div>
            </div>
          ))}
        </>
      )}

      {availablePrograms.length > 0 && (
        <>
          <div className="eyebrow" style={{ marginTop: 32, marginBottom: 16 }}>Available Programs</div>
          {availablePrograms.map(prog => (
            <div key={prog.id} className="card" style={{
              marginBottom: 16,
              padding: '24px 28px',
              cursor: 'pointer',
              transition: 'background 0.15s ease',
            }}
              onClick={() => navigate(`/coaching/program/${prog.slug}`)}
              onMouseEnter={e => e.currentTarget.style.background = 'rgba(26,28,30,0.015)'}
              onMouseLeave={e => e.currentTarget.style.background = ''}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.15rem', fontWeight: 400, margin: '0 0 6px 0' }}>
                    {prog.name}
                  </h2>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-mid)', margin: '0 0 12px 0', lineHeight: 1.5 }}>
                    {prog.description}
                  </p>
                </div>
                <span className="badge" style={{ fontSize: '0.6rem', flexShrink: 0 }}>Available</span>
              </div>
              <div style={{ display: 'flex', gap: 24, fontSize: '0.72rem', color: 'var(--text-light)' }}>
                {prog.coach_name && <span>Coach: {prog.coach_name}</span>}
                {prog.duration_weeks && <span>{prog.duration_weeks} weeks</span>}
                {prog.discovery_sessions > 0 && <span>{prog.discovery_sessions} discovery sessions</span>}
                {prog.focus && <span>{prog.focus}</span>}
              </div>
            </div>
          ))}
        </>
      )}

      {programs.length === 0 && (
        <div className="empty-state">
          <h3>No programs available</h3>
          <p>Programs will appear here once they are created.</p>
        </div>
      )}
    </Layout>
  );
}
