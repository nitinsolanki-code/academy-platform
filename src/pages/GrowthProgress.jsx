import { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

export default function GrowthProgress() {
  const { profile } = useUser();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase
        .from('coaching_sessions')
        .select('id, session_date, quality_rating, quality_notes, coaching_context, summary, session_category, session_status, program_slug, focus')
        .eq('user_id', user.id)
        .order('session_date', { ascending: true });
      setSessions(data || []);
      setLoading(false);
    };
    load();
  }, []);

  if (loading) return <Layout userName={profile?.display_name}><div className="loading"><div className="loading-spinner" /></div></Layout>;

  // Filter out test/system sessions
  const isTestSession = (s) => {
    if (s.session_category === 'system_evaluation') return true;
    if (s.session_status === 'test' || s.session_status === 'system' || s.session_status === 'cancelled') return true;
    const ctx = s.coaching_context;
    const dur = ctx && typeof ctx === 'object' ? ctx.duration : null;
    if (dur === 0 && !s.summary) return true;
    if (!s.quality_rating && !s.summary && dur != null) return true;
    return false;
  };

  const real = sessions.filter(s => !isTestSession(s));
  const test = sessions.filter(s => isTestSession(s));

  const parseGrades = (s) => {
    if (!s.quality_notes) return null;
    try { return typeof s.quality_notes === 'string' ? JSON.parse(s.quality_notes) : s.quality_notes; } catch { return null; }
  };

  // Compute stats
  const totalMinutes = real.reduce((sum, s) => {
    const ctx = s.coaching_context;
    return sum + (ctx?.duration ? Math.round(ctx.duration / 60) : 0);
  }, 0);

  const gradedSessions = real.filter(s => {
    const g = parseGrades(s);
    return g?.average != null;
  });

  const avgScore = gradedSessions.length > 0
    ? Math.round(gradedSessions.reduce((sum, s) => sum + parseGrades(s).average, 0) / gradedSessions.length)
    : null;

  // Score trend — last 5 graded sessions
  const recentGraded = gradedSessions.slice(-5);

  // Weekly session frequency
  const weekMap = {};
  real.forEach(s => {
    const d = new Date(s.session_date);
    const weekStart = new Date(d);
    weekStart.setDate(d.getDate() - d.getDay() + 1);
    const key = weekStart.toISOString().split('T')[0];
    weekMap[key] = (weekMap[key] || 0) + 1;
  });
  const weeks = Object.entries(weekMap).sort(([a], [b]) => a.localeCompare(b));

  // Session type breakdown
  const typeCount = {};
  real.forEach(s => {
    const t = s.session_category || s.coaching_context?.session_type || 'coaching';
    typeCount[t] = (typeCount[t] || 0) + 1;
  });

  // Program breakdown
  const programCount = {};
  real.forEach(s => {
    const p = s.program_slug || s.coaching_context?.program_slug || 'personal-mastery';
    const label = p.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    programCount[label] = (programCount[label] || 0) + 1;
  });

  // PE/SE trends
  const peTrend = gradedSessions.map(s => {
    const g = parseGrades(s);
    return { date: new Date(s.session_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), pe: g?.participant_engagement_avg, se: g?.session_effectiveness_avg, ce: g?.average };
  }).filter(d => d.ce != null);

  // Milestones
  const milestones = [];
  if (real.length >= 1) milestones.push({ label: 'First session', date: new Date(real[0].session_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) });
  if (real.length >= 10) milestones.push({ label: '10 sessions', date: new Date(real[9].session_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) });
  if (real.length >= 25) milestones.push({ label: '25 sessions', date: new Date(real[24].session_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) });
  if (totalMinutes >= 60) milestones.push({ label: '1 hour of coaching', achieved: true });
  if (totalMinutes >= 120) milestones.push({ label: '2 hours of coaching', achieved: true });
  const bestSession = gradedSessions.reduce((best, s) => {
    const g = parseGrades(s);
    return (!best || (g?.average || 0) > (parseGrades(best)?.average || 0)) ? s : best;
  }, null);
  if (bestSession) {
    const bg = parseGrades(bestSession);
    milestones.push({ label: `Best session: ${bg.average}/100`, date: new Date(bestSession.session_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), detail: bestSession.focus || 'Coaching session' });
  }

  const sColor = (score, max) => {
    const pct = (score / max) * 100;
    return pct >= 70 ? '#059669' : pct >= 50 ? '#d97706' : '#dc2626';
  };

  const cardStyle = { padding: '20px 24px', background: 'var(--accent)', borderRadius: 12, marginBottom: 12 };
  const labelStyle = { fontSize: '0.65rem', fontWeight: 600, letterSpacing: '1px', textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 12 };

  return (
    <Layout userName={profile?.display_name} backTo="/coaching" backLabel="Today">
      <h1 className="page-title" style={{ fontWeight: 300, marginBottom: 4 }}>Growth & Progress</h1>
      <p style={{ fontSize: '0.78rem', color: 'var(--text-mid)', margin: '0 0 24px' }}>Your coaching journey so far</p>

      {/* Stats row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(100px, 1fr))', gap: 12, marginBottom: 24 }}>
        {[
          { label: 'Sessions', value: real.length },
          { label: 'Minutes', value: totalMinutes },
          { label: 'Avg Score', value: avgScore ? `${avgScore}/100` : '—' },
          { label: 'Graded', value: `${gradedSessions.length}/${real.length}` },
        ].map((stat, i) => (
          <div key={i} style={{ padding: '16px', background: 'var(--accent)', borderRadius: 10, textAlign: 'center' }}>
            <div style={{ fontSize: '1.4rem', fontWeight: 300, fontFamily: 'var(--font-serif)' }}>{stat.value}</div>
            <div style={{ fontSize: '0.65rem', fontWeight: 600, letterSpacing: '0.5px', textTransform: 'uppercase', color: 'var(--text-mid)', marginTop: 4 }}>{stat.label}</div>
          </div>
        ))}
      </div>

      {/* Score trend */}
      {peTrend.length >= 2 && (
        <div style={cardStyle}>
          <div style={labelStyle}>Coach Quality Trend</div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 80 }}>
            {peTrend.slice(-10).map((d, i) => {
              const h = Math.max(8, (d.ce / 100) * 70);
              return (
                <div key={i} style={{ flex: 1, textAlign: 'center' }}>
                  <div style={{ fontSize: '0.6rem', fontWeight: 500, color: sColor(d.ce, 100), marginBottom: 2 }}>{d.ce}</div>
                  <div style={{ height: h, background: sColor(d.ce, 100), borderRadius: '3px 3px 0 0', opacity: 0.7, transition: 'height 0.3s' }} />
                  <div style={{ fontSize: '0.5rem', color: 'var(--text-mid)', marginTop: 3, whiteSpace: 'nowrap' }}>{d.date}</div>
                </div>
              );
            })}
          </div>
          {peTrend.length > 2 && (() => {
            const first3 = peTrend.slice(0, 3).reduce((s, d) => s + d.ce, 0) / Math.min(3, peTrend.length);
            const last3 = peTrend.slice(-3).reduce((s, d) => s + d.ce, 0) / Math.min(3, peTrend.length);
            const diff = Math.round(last3 - first3);
            return diff !== 0 ? (
              <div style={{ marginTop: 8, fontSize: '0.72rem', color: diff > 0 ? '#059669' : '#d97706' }}>
                {diff > 0 ? '↑' : '↓'} {Math.abs(diff)} pts from early to recent sessions
              </div>
            ) : null;
          })()}
        </div>
      )}

      {/* Weekly frequency */}
      {weeks.length >= 2 && (
        <div style={cardStyle}>
          <div style={labelStyle}>Weekly Session Frequency</div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 60 }}>
            {weeks.slice(-8).map(([week, count], i) => {
              const maxCount = Math.max(...weeks.map(([, c]) => c));
              const h = Math.max(8, (count / maxCount) * 50);
              return (
                <div key={i} style={{ flex: 1, textAlign: 'center' }}>
                  <div style={{ fontSize: '0.6rem', color: 'var(--text-mid)', marginBottom: 2 }}>{count}</div>
                  <div style={{ height: h, background: '#6366f1', borderRadius: '3px 3px 0 0', opacity: 0.6 }} />
                  <div style={{ fontSize: '0.5rem', color: 'var(--text-mid)', marginTop: 3 }}>{new Date(week).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Session breakdown */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
        <div style={cardStyle}>
          <div style={labelStyle}>By Session Type</div>
          {Object.entries(typeCount).sort(([,a], [,b]) => b - a).map(([type, count]) => (
            <div key={type} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', padding: '3px 0' }}>
              <span style={{ textTransform: 'capitalize' }}>{type.replace(/_/g, ' ')}</span>
              <span style={{ color: 'var(--text-mid)' }}>{count}</span>
            </div>
          ))}
        </div>
        <div style={cardStyle}>
          <div style={labelStyle}>By Program</div>
          {Object.entries(programCount).sort(([,a], [,b]) => b - a).map(([prog, count]) => (
            <div key={prog} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', padding: '3px 0' }}>
              <span>{prog}</span>
              <span style={{ color: 'var(--text-mid)' }}>{count}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Milestones */}
      {milestones.length > 0 && (
        <div style={cardStyle}>
          <div style={labelStyle}>Milestones</div>
          <div style={{ display: 'grid', gap: 8 }}>
            {milestones.map((m, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.82rem' }}>
                <span style={{ width: 20, height: 20, borderRadius: '50%', background: '#d1fae5', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.6rem', flexShrink: 0 }}>✓</span>
                <div>
                  <div>{m.label}</div>
                  {(m.date || m.detail) && <div style={{ fontSize: '0.68rem', color: 'var(--text-mid)' }}>{[m.date, m.detail].filter(Boolean).join(' · ')}</div>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Summary */}
      <div style={{ padding: '16px 20px', background: 'var(--accent)', borderRadius: 10, fontSize: '0.78rem', color: 'var(--text-mid)', lineHeight: 1.6 }}>
        {real.length} coaching sessions over {Math.ceil((new Date() - new Date(real[0]?.session_date || Date.now())) / 86400000)} days · {totalMinutes} minutes of coaching · {test.length} test sessions excluded
      </div>
    </Layout>
  );
}
