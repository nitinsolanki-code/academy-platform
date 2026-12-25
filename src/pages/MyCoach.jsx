import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

export default function MyCoach() {
  const navigate = useNavigate();
  const { profile } = useUser();
  const [programs, setPrograms] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.from('coaching_programs')
      .select('*')
      .order('slug')
      .then(({ data }) => {
        setPrograms(data || []);
        setLoading(false);
      });
  }, []);

  if (loading) {
    return <Layout userName={profile?.display_name}><div className="loading"><div className="loading-spinner" /></div></Layout>;
  }

  const activePrograms = programs.filter(p => p.status === 'active');
  const otherPrograms = programs.filter(p => p.status !== 'active');

  const CoachCard = ({ prog, featured }) => (
    <div className="card" style={{
      borderLeft: featured ? '3px solid var(--accent)' : '1px solid var(--border)',
      marginBottom: 16,
      padding: '24px 32px',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h2 style={{
            fontFamily: 'var(--font-serif)',
            fontSize: featured ? '1.3rem' : '1.1rem',
            fontWeight: 400,
            margin: '0 0 4px 0',
          }}>
            {prog.coach_name || 'Coach'}
          </h2>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-mid)', margin: '0 0 16px 0' }}>
            {prog.name} Coach
          </p>
        </div>
        <span className={`badge ${prog.status === 'active' ? 'badge-active' : ''}`}
          style={{ fontSize: '0.6rem' }}>
          {prog.status === 'active' ? 'Active' : 'Available'}
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 32px' }}>
        <div>
          <div className="stat-label">Personality</div>
          <div style={{ fontSize: '0.82rem', fontWeight: 300 }}>{prog.coach_personality || '—'}</div>
        </div>
        <div>
          <div className="stat-label">Style</div>
          <div style={{ fontSize: '0.82rem', fontWeight: 300 }}>{prog.coach_style || '—'}</div>
        </div>
        <div>
          <div className="stat-label">Intensity</div>
          <div style={{ fontSize: '0.82rem', fontWeight: 300 }}>{prog.coach_intensity || '—'}</div>
        </div>
        <div>
          <div className="stat-label">Model</div>
          <div style={{ fontSize: '0.82rem', fontWeight: 300 }}>{prog.coach_model || 'Default'}</div>
        </div>
        <div>
          <div className="stat-label">Voice</div>
          <div style={{ fontSize: '0.82rem', fontWeight: 300 }}>
            {prog.coach_voice_id ? prog.coach_voice_id.slice(0, 12) + '...' : '—'}
          </div>
        </div>
        <div>
          <div className="stat-label">Mode</div>
          <div style={{ fontSize: '0.82rem', fontWeight: 300 }}>{prog.coaching_mode || '—'}</div>
        </div>
      </div>
    </div>
  );

  return (
    <Layout userName={profile?.display_name}>
      <button className="btn-secondary" onClick={() => navigate('/coaching')}
        style={{ marginBottom: 24, padding: '6px 14px', fontSize: '0.65rem' }}>
        &larr; Back
      </button>

      <h1 className="page-title" style={{ fontWeight: 300 }}>My Coaches</h1>
      <p className="page-subtitle" style={{ marginBottom: 32 }}>
        Your team of specialist AI coaches — one for each program.
      </p>

      {activePrograms.length > 0 && (
        <>
          <div className="eyebrow" style={{ marginBottom: 16 }}>Active Coaches</div>
          {activePrograms.map(p => <CoachCard key={p.id} prog={p} featured />)}
        </>
      )}

      {otherPrograms.length > 0 && (
        <>
          <div className="eyebrow" style={{ marginTop: 32, marginBottom: 16 }}>Available Coaches</div>
          {otherPrograms.map(p => <CoachCard key={p.id} prog={p} />)}
        </>
      )}

      {programs.length === 0 && (
        <div className="empty-state">
          <h3>No coaches configured</h3>
          <p>Activate a program to meet your coach.</p>
        </div>
      )}
    </Layout>
  );
}
