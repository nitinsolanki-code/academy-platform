import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import WelcomeTour from '../components/WelcomeTour';
import { useUser } from '../hooks/useUser';
import { usePrograms } from '../hooks/usePrograms';
import { supabase } from '../services/supabase';

export default function Home() {
  const navigate = useNavigate();
  const { profile } = useUser();
  const { programs, loading } = usePrograms();

  const [showTour, setShowTour] = useState(() => {
    try { return !localStorage.getItem('academy-tour-done'); } catch { return false; }
  });
  const [userRoles, setUserRoles] = useState([]);
  const [coachingCount, setCoachingCount] = useState(0);
  const [learnerNames, setLearnerNames] = useState('');

  const dismissTour = () => {
    setShowTour(false);
    try { localStorage.setItem('academy-tour-done', '1'); } catch {}
  };

  // Load user roles (graceful fallback if table doesn't exist yet)
  useEffect(() => {
    supabase.from('academy_user_roles').select('role')
      .then(({ data }) => {
        if (data) setUserRoles(data.map(r => r.role));
      })
      .catch(() => {});
  }, []);

  // Load coaching program count
  useEffect(() => {
    supabase.from('coaching_programs').select('id', { count: 'exact', head: true })
      .then(({ count }) => setCoachingCount(count || 0))
      .catch(() => {});
  }, []);

  // Derive learner names from programs
  useEffect(() => {
    if (!programs.length) return;
    const names = [...new Set(
      programs
        .filter(p => p.student_name || p.learner_name)
        .map(p => p.student_name || p.learner_name)
    )];
    setLearnerNames(names.join(' \u00b7 '));
  }, [programs]);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  if (loading) {
    return (
      <Layout userName={profile?.display_name}>
        <div className="loading"><div className="loading-spinner" /></div>
      </Layout>
    );
  }

  // Role detection with fallback
  const isParent = programs.some(p => p.roles?.includes('admin') || p.roles?.includes('evaluator'));
  const isLearner = programs.some(p => p.roles?.includes('learner'));

  const hasCoaching = userRoles.includes('coaching_participant') || coachingCount > 0 || isParent;
  const hasLearning = userRoles.includes('learner') || userRoles.includes('parent_guardian') || userRoles.includes('evaluator') || programs.length > 0;
  const isAdmin = userRoles.includes('platform_owner') || userRoles.includes('administrator') || isParent;

  const activePrograms = programs.filter(p => p.status === 'active');
  const activeProgramTitle = activePrograms.length === 1 ? activePrograms[0].title : `${activePrograms.length} active programs`;

  const firstName = profile?.display_name?.split(' ')[0] || '';

  return (
    <Layout userName={profile?.display_name}>
      {showTour && <WelcomeTour name={firstName} isParent={isParent} onComplete={dismissTour} />}

      <h1 className="page-title" style={{ fontWeight: 300, marginBottom: 4 }}>
        {getGreeting()}, <em>{firstName}</em>.
      </h1>
      <p className="page-subtitle" style={{ marginBottom: 48, color: 'var(--text-mid)' }}>
        Personal development, education and lifelong learning.
      </p>

      {/* ── YOUR ACADEMY ── */}
      <div className="eyebrow" style={{ marginBottom: 20, letterSpacing: '2px' }}>Your Academy</div>

      {/* Personal Mastery card */}
      {hasCoaching && (
        <div
          className="card"
          onClick={() => navigate('/coaching')}
          style={{
            cursor: 'pointer',
            borderLeft: '3px solid var(--accent)',
            marginBottom: 16,
            padding: '28px 32px',
            transition: 'background 0.15s ease',
          }}
          onMouseEnter={e => e.currentTarget.style.background = 'rgba(201, 169, 110, 0.04)'}
          onMouseLeave={e => e.currentTarget.style.background = ''}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <h2 style={{
                fontFamily: 'var(--font-serif)',
                fontSize: '1.35rem',
                fontWeight: 400,
                margin: '0 0 6px 0',
                color: 'var(--text)',
              }}>
                Personal Mastery
              </h2>
              <p style={{
                fontSize: '0.78rem',
                color: 'var(--text-mid)',
                margin: '0 0 14px 0',
                lineHeight: 1.5,
              }}>
                Your personal team of specialist AI coaches
              </p>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <span style={{
                  fontSize: '0.72rem',
                  color: 'var(--text-light)',
                }}>
                  {coachingCount} {coachingCount === 1 ? 'coaching program' : 'coaching programs'}
                </span>
                <span className="badge badge-active" style={{ fontSize: '0.6rem' }}>Active</span>
              </div>
            </div>
            <span style={{
              fontSize: '1.2rem',
              color: 'var(--text-light)',
              marginTop: 4,
            }}>&rsaquo;</span>
          </div>
        </div>
      )}

      {/* Learning Academy card */}
      {hasLearning && (
        <div
          className="card"
          style={{
            borderLeft: '3px solid var(--text)',
            marginBottom: 16,
            padding: 0,
            overflow: 'hidden',
          }}
        >
          <div
            onClick={() => {
              if (activePrograms.length === 1) {
                navigate(isParent && !activePrograms[0].roles?.includes('learner')
                  ? `/parent/program/${activePrograms[0].id}`
                  : `/program/${activePrograms[0].id}`);
              } else if (isParent) {
                navigate('/parent');
              }
            }}
            style={{
              cursor: 'pointer',
              padding: '28px 32px',
              transition: 'background 0.15s ease',
            }}
            onMouseEnter={e => e.currentTarget.style.background = 'rgba(26, 28, 30, 0.015)'}
            onMouseLeave={e => e.currentTarget.style.background = ''}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <h2 style={{
                  fontFamily: 'var(--font-serif)',
                  fontSize: '1.35rem',
                  fontWeight: 400,
                  margin: '0 0 6px 0',
                  color: 'var(--text)',
                }}>
                  Learning Academy
                </h2>
                <p style={{
                  fontSize: '0.78rem',
                  color: 'var(--text-mid)',
                  margin: '0 0 14px 0',
                  lineHeight: 1.5,
                }}>
                  Family education, assignments and development
                </p>
                <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                  {learnerNames && (
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-light)' }}>
                      {learnerNames}
                    </span>
                  )}
                  {activePrograms.length > 0 && (
                    <>
                      {learnerNames && <span style={{ fontSize: '0.72rem', color: 'var(--text-light)' }}>&middot;</span>}
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-light)' }}>
                        {activeProgramTitle}
                      </span>
                    </>
                  )}
                  {activePrograms.length > 0 && (
                    <span className="badge badge-active" style={{ fontSize: '0.6rem' }}>Active</span>
                  )}
                </div>
              </div>
              <span style={{
                fontSize: '1.2rem',
                color: 'var(--text-light)',
                marginTop: 4,
              }}>&rsaquo;</span>
            </div>
          </div>

          {/* Inline active programs for quick access */}
          {activePrograms.length > 1 && (
            <div style={{ borderTop: '1px solid rgba(26, 28, 30, 0.06)' }}>
              {activePrograms.map((prog, i) => (
                <div
                  key={prog.id}
                  className="doc-item"
                  style={{
                    padding: '14px 32px',
                    cursor: 'pointer',
                    borderBottom: i < activePrograms.length - 1 ? '1px solid rgba(26, 28, 30, 0.06)' : 'none',
                    transition: 'background 0.15s ease',
                  }}
                  onClick={() => navigate(
                    isParent && !prog.roles?.includes('learner')
                      ? `/parent/program/${prog.id}`
                      : `/program/${prog.id}`
                  )}
                  onMouseEnter={e => e.currentTarget.style.background = 'rgba(26, 28, 30, 0.015)'}
                  onMouseLeave={e => e.currentTarget.style.background = ''}
                >
                  <span className="doc-name" style={{ fontSize: '0.78rem' }}>{prog.title}</span>
                  <span className="doc-action" style={{ fontSize: '0.78rem', color: 'var(--text-light)' }}>&rsaquo;</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Empty state when no applications visible */}
      {!hasCoaching && !hasLearning && (
        <div className="empty-state" style={{ marginBottom: 32 }}>
          <h3>Welcome to Solanki Academy</h3>
          <p>Your programs will appear here once you are enrolled.</p>
        </div>
      )}

      {/* ── ADMINISTRATION ── */}
      {isAdmin && (
        <div style={{ marginTop: 48 }}>
          <div className="eyebrow" style={{ marginBottom: 16, letterSpacing: '2px' }}>Administration</div>
          <div className="card" style={{ padding: 0 }}>
            {[
              { label: 'People & Access', route: '/academy/people', desc: 'Manage users, roles and permissions' },
              { label: 'Gift a Program', route: '/academy/gift', desc: 'Invite someone to a coaching program' },
              { label: 'Program Catalog', route: '/academy/catalog', desc: 'Browse available programs' },
              { label: 'Usage & Spending', route: '/coaching/costs', desc: 'API costs and session analytics' },
              { label: 'Academy Settings', route: '/settings', desc: 'Platform configuration' },
            ].map((item, i, arr) => (
              <div
                key={item.route}
                className="doc-item"
                style={{
                  padding: '16px 32px',
                  cursor: 'pointer',
                  borderBottom: i < arr.length - 1 ? '1px solid rgba(26, 28, 30, 0.06)' : 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  transition: 'background 0.15s ease',
                }}
                onClick={() => navigate(item.route)}
                onMouseEnter={e => e.currentTarget.style.background = 'rgba(26, 28, 30, 0.015)'}
                onMouseLeave={e => e.currentTarget.style.background = ''}
              >
                <div>
                  <span className="doc-name" style={{ fontSize: '0.82rem', display: 'block' }}>{item.label}</span>
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-light)', marginTop: 2, display: 'block' }}>{item.desc}</span>
                </div>
                <span className="doc-action" style={{ fontSize: '0.9rem', color: 'var(--text-light)' }}>&rsaquo;</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── QUICK ACCESS ── */}
      {isParent && (
        <div style={{ marginTop: 48 }}>
          <div className="eyebrow" style={{ marginBottom: 16, letterSpacing: '2px' }}>Quick Access</div>
          <div className="card" style={{ padding: 0 }}>
            {[
              { label: 'Daily Briefing', route: '/parent/digest' },
              { label: 'View All Programs', route: '/parent' },
              { label: 'Create & Manage Assignments', route: '/admin/programs' },
            ].map((item, i, arr) => (
              <div
                key={item.route}
                className="doc-item"
                style={{
                  padding: '14px 32px',
                  cursor: 'pointer',
                  borderBottom: i < arr.length - 1 ? '1px solid rgba(26, 28, 30, 0.06)' : 'none',
                  transition: 'background 0.15s ease',
                }}
                onClick={() => navigate(item.route)}
                onMouseEnter={e => e.currentTarget.style.background = 'rgba(26, 28, 30, 0.015)'}
                onMouseLeave={e => e.currentTarget.style.background = ''}
              >
                <span className="doc-name" style={{ fontSize: '0.78rem' }}>{item.label}</span>
                <span className="doc-action" style={{ fontSize: '0.78rem', color: 'var(--text-light)' }}>&rsaquo;</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </Layout>
  );
}
