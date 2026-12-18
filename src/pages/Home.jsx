import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import WelcomeTour from '../components/WelcomeTour';
import { useUser } from '../hooks/useUser';
import { usePrograms } from '../hooks/usePrograms';

export default function Home() {
  const navigate = useNavigate();
  const { profile } = useUser();
  const { programs, loading } = usePrograms();

  const [showTour, setShowTour] = useState(() => {
    try { return !localStorage.getItem('academy-tour-done'); } catch { return false; }
  });

  const dismissTour = () => {
    setShowTour(false);
    try { localStorage.setItem('academy-tour-done', '1'); } catch {}
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  if (loading) {
    return <Layout userName={profile?.display_name}><div className="loading"><div className="loading-spinner" /></div></Layout>;
  }

  const isParent = programs.some(p => p.roles?.includes('admin') || p.roles?.includes('evaluator'));
  const isLearner = programs.some(p => p.roles?.includes('learner'));

  const activePrograms = programs.filter(p => p.status === 'active');
  const completedPrograms = programs.filter(p => p.status === 'completed');

return (
    <Layout userName={profile?.display_name}>
      <h1 className="page-title" style={{ fontWeight: 300 }}>
        Welcome, <em>{profile?.display_name?.split(' ')[0]}</em>.
      </h1>
      <p className="page-subtitle" style={{ marginBottom: 32 }}>
        {isParent
          ? 'Monitor progress, review work and evaluate presentations.'
          : 'Your learning journey. Your achievements. Your growth.'}
      </p>

      {activePrograms.length > 0 && (
        <>
          <div className="eyebrow" style={{ marginBottom: 16 }}>Active Challenges</div>
          {activePrograms.map(prog => (
            <div key={prog.id} className="card" style={{ borderLeft: '3px solid var(--text)' }}>
              <div
                style={{ cursor: 'pointer' }}
                onClick={() => navigate(
                  isParent && !prog.roles?.includes('learner')
                    ? `/parent/program/${prog.id}`
                    : `/program/${prog.id}`
                )}
              >
                <div className="eyebrow" style={{ marginBottom: 8 }}>
                  {prog.program_name || 'Program'}
                </div>
                <h2 className="card-title" style={{ fontSize: '1.4rem' }}>{prog.title}</h2>
                <p className="card-meta">{prog.description}</p>
                <div style={{ display: 'flex', gap: 32, marginTop: 20, flexWrap: 'wrap' }}>
                  {prog.rewards?.enabled && (
                    <div>
                      <div className="stat-label">Maximum reward</div>
                      <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.3rem', fontWeight: 300 }}>
                        {(() => {
                          const tiers = prog.rewards.tiers || [];
                          const maxVal = tiers.reduce((max, t) => {
                            const val = t.amount || parseInt(String(t.reward || '').replace(/[^0-9]/g, '')) || t.value || 0;
                            return Math.max(max, val);
                          }, 0);
                          return maxVal > 0 ? `$${maxVal}` : (prog.rewards.maxReward || '—');
                        })()}
                      </div>
                    </div>
                  )}
                  {prog.schedule?.v1Deadline && (
                    <div>
                      <div className="stat-label">Version 1 due</div>
                      <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.3rem', fontWeight: 300 }}>
                        {new Date(prog.schedule.v1Deadline).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </div>
                    </div>
                  )}
                </div>
                <div style={{ marginTop: 16 }}>
                  <span className="badge badge-active">In Progress</span>
                </div>
              </div>

              {/* Start Here button for learners */}
              {prog.roles?.includes('learner') && (
                <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
                  <button
                    className="btn-secondary"
                    onClick={(e) => { e.stopPropagation(); navigate(`/program/${prog.id}/start`); }}
                    style={{ padding: '10px 20px', fontSize: '0.7rem' }}
                  >
                    📋 Read instructions from Dad
                  </button>
                </div>
              )}
            </div>
          ))}
        </>
      )}

      {completedPrograms.length > 0 && (
        <>
          <div className="eyebrow" style={{ marginTop: 40, marginBottom: 16 }}>Completed</div>
          {completedPrograms.map(prog => (
            <div
              key={prog.id}
              className="card"
              style={{ cursor: 'pointer', opacity: 0.8 }}
              onClick={() => navigate(`/program/${prog.id}`)}
            >
              <h2 className="card-title">{prog.title}</h2>
              <p className="card-meta">{prog.description}</p>
              <span className="badge badge-active" style={{ marginTop: 12 }}>Completed</span>
            </div>
          ))}
        </>
      )}

      {programs.length === 0 && (
        <div className="empty-state">
          <h3>No active programs</h3>
          <p>Your next learning challenge will appear here.</p>
        </div>
      )}

      {/* Personal Mastery — admin only */}
      {isParent && (
        <div style={{ marginTop: 40 }}>
          <div className="eyebrow" style={{ marginBottom: 16 }}>Personal Mastery</div>
          <div className="card" style={{ cursor: 'pointer', borderLeft: '3px solid var(--accent)', background: 'rgba(201, 169, 110, 0.04)' }}
            onClick={() => navigate('/coaching')}>
            <h2 className="card-title" style={{ fontSize: '1.3rem' }}>My Coaching Dashboard</h2>
            <p className="card-meta">Daily practice, AI coach, belief register, and personal growth tracking.</p>
            <span className="badge badge-active" style={{ marginTop: 12 }}>Active</span>
          </div>
        </div>
      )}

      {isParent && (
        <div style={{ marginTop: 40 }}>
          <div className="eyebrow" style={{ marginBottom: 16 }}>Administration</div>
          <div className="card" style={{ padding: 0 }}>
            <div className="doc-item" style={{ padding: '16px 32px', cursor: 'pointer', borderBottom: '1px solid rgba(26, 28, 30, 0.06)' }}
              onClick={() => navigate('/parent/digest')}>
              <span className="doc-name">📋 Daily briefing</span>
              <span className="doc-action">→</span>
            </div>
            <div className="doc-item" style={{ padding: '16px 32px', cursor: 'pointer', borderBottom: '1px solid rgba(26, 28, 30, 0.06)' }}
              onClick={() => navigate('/parent')}>
              <span className="doc-name">View all programs</span>
              <span className="doc-action">→</span>
            </div>
            <div className="doc-item" style={{ padding: '16px 32px', cursor: 'pointer', borderBottom: '1px solid rgba(26, 28, 30, 0.06)' }}
              onClick={() => navigate('/admin/programs')}>
              <span className="doc-name">Create & manage assignments</span>
              <span className="doc-action">→</span>
            </div>
            <div className="doc-item" style={{ padding: '16px 32px', cursor: 'pointer' }}
              onClick={() => navigate('/admin/users')}>
              <span className="doc-name">Manage users</span>
              <span className="doc-action">→</span>
            </div>
          </div>
        </div>
      )}
      {/* Quick links */}
      <div style={{ marginTop: 40, display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
        <button className="btn-secondary" style={{ padding: '8px 16px', fontSize: '0.65rem' }}
          onClick={() => navigate('/settings')}>
          ⚙️ Settings
        </button>
        <button className="btn-secondary" style={{ padding: '8px 16px', fontSize: '0.65rem' }}
          onClick={() => navigate('/help')}>
          ❓ Help
        </button>
        <button className="btn-secondary" style={{ padding: '8px 16px', fontSize: '0.65rem' }}
          onClick={() => navigate('/glossary')}>
          Glossary
        </button>
      </div>
    </Layout>
  );
}
