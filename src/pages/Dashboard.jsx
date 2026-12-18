import StudyTimer from '../components/StudyTimer';
import LoadingSkeleton from '../components/LoadingSkeleton';
import QuickNotes from '../components/QuickNotes';
import { useParams, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';
import { useSubmissions } from '../hooks/useSubmissions';
import Achievements from '../components/Achievements';

export default function Dashboard() {
  const { programId } = useParams();
  const navigate = useNavigate();
  const { profile } = useUser();
  const { submissions } = useSubmissions(programId);
  const [program, setProgram] = useState(null);
  const [sections, setSections] = useState([]);
  const [checkins, setCheckins] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const { data: prog } = await supabase
        .from('programs').select('*').eq('id', programId).single();
      setProgram(prog);

      const { data: secs } = await supabase
        .from('sections').select('*').eq('program_id', programId).order('sort_order');
      setSections(secs || []);

      // Fetch checkins for streak calculation
      const { data: { user } } = await supabase.auth.getUser();
      const { data: checks } = await supabase
        .from('checkins').select('checkin_date')
        .eq('program_id', programId).eq('user_id', user.id)
        .order('checkin_date', { ascending: false }).limit(30);
      setCheckins(checks || []);

      setLoading(false);
    };
    fetch();
  }, [programId]);

  if (loading || !program) {
    return <Layout userName={profile?.display_name}><LoadingSkeleton type="dashboard" /></Layout>;
  }

  const getSectionStatus = (sectionId) => {
    const sub = submissions.find(s => s.section_id === sectionId);
    if (!sub) return { label: 'Not started', className: 'badge-not-started' };
    if (sub.status === 'submitted' || sub.status === 'final') return { label: 'Submitted', className: 'badge-submitted' };
    if (sub.status === 'reviewed') return { label: 'Reviewed', className: 'badge-active' };
    return { label: 'In progress', className: 'badge-pending' };
  };

  // Pacing: compare target_date to actual status
  const getPacing = (section) => {
    if (!section.target_date) return null;
    const sub = submissions.find(s => s.section_id === section.id);
    const target = new Date(section.target_date + 'T23:59:59');
    const now = new Date();
    const isSubmitted = sub?.status === 'submitted' || sub?.status === 'final' || sub?.status === 'reviewed';

    if (isSubmitted) return { label: 'Done', color: 'var(--success)', icon: '✓' };
    if (now > target && !isSubmitted) return { label: 'Overdue', color: 'var(--error)', icon: '!' };
    const daysLeft = Math.ceil((target - now) / 86400000);
    if (daysLeft <= 1 && !sub) return { label: 'Due today', color: 'var(--warning)', icon: '•' };
    if (daysLeft <= 2 && !sub) return { label: 'Due soon', color: 'var(--warning)', icon: '•' };
    return null;
  };

  // Streak calculation
  const calculateStreak = () => {
    if (!checkins.length) return 0;
    const dates = checkins.map(c => c.checkin_date).sort().reverse();
    const today = new Date().toISOString().split('T')[0];
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];

    // Must have checked in today or yesterday to have an active streak
    if (dates[0] !== today && dates[0] !== yesterday) return 0;

    let streak = 1;
    for (let i = 1; i < dates.length; i++) {
      const prev = new Date(dates[i - 1] + 'T12:00:00');
      const curr = new Date(dates[i] + 'T12:00:00');
      const diff = (prev - curr) / 86400000;
      if (diff === 1) streak++;
      else break;
    }
    return streak;
  };

  // Progress calculation
  const ageKey = profile?.age?.toString() || '16';
  const calculateProgress = () => {
    if (sections.length === 0) return 0;
    let totalWeight = 0;
    let earnedWeight = 0;
    sections.forEach(section => {
      totalWeight += 1;
      const sub = submissions.find(s => s.section_id === section.id);
      if (!sub) return;
      if (sub.status === 'submitted' || sub.status === 'final' || sub.status === 'reviewed') {
        earnedWeight += 1;
      } else {
        const answers = sub.answers || {};
        const filledAnswers = Object.values(answers).filter(v => v && v.toString().trim().length > 0).length;
        const questions = section.questions?.[ageKey] || section.questions?.['16'] || [];
        let totalFields = 0;
        questions.forEach(q => {
          if (q.type === 'repeating') {
            totalFields += (q.count || 5) * (q.fields?.length || 1);
          } else {
            totalFields += 1;
          }
        });
        if (totalFields > 0) {
          earnedWeight += Math.min(filledAnswers / totalFields, 0.9);
        }
      }
    });
    return totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 0;
  };

  const progress = calculateProgress();
  const streak = calculateStreak();
  const submittedCount = submissions.filter(s => s.status === 'submitted' || s.status === 'final' || s.status === 'reviewed').length;
  const totalCheckins = checkins.length;

  const v1Date = program.schedule?.v1Deadline
    ? new Date(program.schedule.v1Deadline).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    : null;
  const maxReward = program.rewards?.tiers?.[0]?.amount;
  const criteria = program.rubric?.criteria || [];

  const getEncouragement = (pct) => {
    if (pct === 0) return 'Time to get started! Open your first section below.';
    if (pct < 25) return 'Great start! Keep the momentum going.';
    if (pct < 50) return 'You are making solid progress. Keep it up!';
    if (pct < 75) return 'More than halfway there. You are doing amazing!';
    if (pct < 100) return 'Almost done! The finish line is in sight.';
    return 'All sections complete! Time to review and polish.';
  };

  const getSectionDifficulty = (sec) => {
    const ageKey = String((profile?.age || 16) <= 12 ? 10 : 16);
    const qs = sec.questions?.[ageKey] || sec.questions || [];
    const count = Array.isArray(qs) ? qs.length : 0;
    if (count <= 3) return { level: 'Easy', time: '15-20 min', dots: 1 };
    if (count <= 6) return { level: 'Medium', time: '25-35 min', dots: 2 };
    return { level: 'Challenging', time: '40-60 min', dots: 3 };
  };

  return (
    <Layout userName={profile?.display_name} backTo="/" backLabel="All Challenges">
      {/* Challenge banner */}
      <div style={{
        background: 'var(--text)', color: 'var(--bg)', padding: 32,
        marginBottom: 24, animation: 'fadeUp 0.6s ease backwards'
      }}>
        <div className="eyebrow" style={{ color: 'var(--accent)', marginBottom: 10 }}>
          {program.program_name || 'Program'}
        </div>
        <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.6rem', fontWeight: 300, color: 'var(--white)', marginBottom: 4 }}>
          {program.title}
        </h2>
        <p style={{ fontSize: '0.88rem', fontWeight: 300, color: 'var(--accent)' }}>
          {program.description}
        </p>

        <div style={{ display: 'flex', gap: 36, marginTop: 24, paddingTop: 20, borderTop: '1px solid rgba(255,255,255,0.12)', flexWrap: 'wrap' }}>
          {maxReward && (
            <div>
              <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.4rem', fontWeight: 300, color: 'var(--white)' }}>${maxReward}</div>
              <div style={{ fontSize: '0.6rem', fontWeight: 500, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--text-light)' }}>Maximum reward</div>
            </div>
          )}
          {v1Date && (
            <div>
              <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.4rem', fontWeight: 300, color: 'var(--white)' }}>{v1Date}</div>
              <div style={{ fontSize: '0.6rem', fontWeight: 500, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--text-light)' }}>Version 1 due</div>
            </div>
          )}
          <div>
            <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.4rem', fontWeight: 300, color: 'var(--white)' }}>{progress}%</div>
            <div style={{ fontSize: '0.6rem', fontWeight: 500, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--text-light)' }}>Progress</div>
          </div>
        </div>

        <div style={{ height: 3, background: 'rgba(255,255,255,0.12)', marginTop: 20, overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${progress}%`, background: 'var(--accent-warm)', transition: 'width 0.6s ease' }} />
        </div>
      </div>

      {/* Stats row — streaks, submissions, checkins */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 28 }}>
        <div className="card" style={{ textAlign: 'center', padding: '16px 12px' }}>
          <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.6rem', fontWeight: 300, color: streak >= 3 ? 'var(--success)' : 'var(--text)' }}>
            {streak}
          </div>
          <div style={{ fontSize: '0.6rem', fontWeight: 500, letterSpacing: 1.5, textTransform: 'uppercase', color: 'var(--text-mid)' }}>
            Day streak {streak >= 3 ? '🔥' : ''}
          </div>
        </div>
        <div className="card" style={{ textAlign: 'center', padding: '16px 12px' }}>
          <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.6rem', fontWeight: 300 }}>
            {submittedCount}/{sections.length}
          </div>
          <div style={{ fontSize: '0.6rem', fontWeight: 500, letterSpacing: 1.5, textTransform: 'uppercase', color: 'var(--text-mid)' }}>
            Sections done
          </div>
        </div>
        <div className="card" style={{ textAlign: 'center', padding: '16px 12px' }}>
          <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.6rem', fontWeight: 300 }}>
            {totalCheckins}
          </div>
          <div style={{ fontSize: '0.6rem', fontWeight: 500, letterSpacing: 1.5, textTransform: 'uppercase', color: 'var(--text-mid)' }}>
            Check-ins
          </div>
        </div>
      </div>

      {/* V1 Countdown */}
      {program.schedule?.v1Deadline && (() => {
        const deadline = new Date(program.schedule.v1Deadline + 'T17:00:00');
        const now = new Date();
        const diff = deadline - now;
        if (diff <= 0) return null;
        const days = Math.floor(diff / 86400000);
        const hours = Math.floor((diff % 86400000) / 3600000);
        return days <= 14 ? (
          <div style={{
            textAlign: 'center', padding: '14px 20px', marginBottom: 20,
            background: days <= 2 ? 'var(--error-bg)' : days <= 5 ? 'var(--warning-bg)' : 'var(--success-bg)',
            border: `1px solid ${days <= 2 ? 'var(--error)' : days <= 5 ? 'var(--warning)' : 'var(--success)'}`,
            fontSize: '0.85rem', fontWeight: 300
          }}>
            <strong>{days}d {hours}h</strong> until Version 1 is due
            {days <= 2 ? ' — finish strong!' : days <= 5 ? ' — keep up the pace' : ''}
          </div>
        ) : null;
      })()}

      {/* Today's focus */}
      {(() => {
        const today = new Date();
        const nextSection = sections.find(sec => {
          const sub = submissions.find(s => s.section_id === sec.id);
          return !sub || (sub.status !== 'submitted' && sub.status !== 'final' && sub.status !== 'reviewed');
        });
        const daysUntilV1 = program.schedule?.v1Deadline
          ? Math.ceil((new Date(program.schedule.v1Deadline) - today) / 86400000)
          : null;
        if (!nextSection) return null;
        return (
          <div className="card" style={{
            background: 'var(--bg-card)', border: '1px solid var(--border)',
            padding: '20px 24px', marginBottom: 24
          }}>
            <div className="eyebrow" style={{ marginBottom: 8, color: 'var(--success)' }}>Today's focus</div>
            <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.1rem', fontWeight: 300, marginBottom: 6 }}>
              {nextSection.title}
            </h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-mid)', fontWeight: 300, marginBottom: 12 }}>
              {daysUntilV1 !== null && daysUntilV1 > 0
                ? `${daysUntilV1} day${daysUntilV1 !== 1 ? 's' : ''} until Version 1 is due.`
                : daysUntilV1 === 0 ? 'Version 1 is due today!'
                : 'Keep working at your own pace.'
              }
              {' '}
              {(() => {
                const sub = submissions.find(s => s.section_id === nextSection.id);
                if (!sub) return 'You haven\'t started this section yet — jump in!';
                const filled = Object.values(sub.answers || {}).filter(v => v && v.toString().trim()).length;
                return `You have ${filled} answer${filled !== 1 ? 's' : ''} saved — keep going.`;
              })()}
            </p>
            <button className="btn-primary" style={{ padding: '10px 20px', fontSize: '0.65rem' }}
              onClick={() => navigate(`/program/${programId}/section/${nextSection.id}`)}>
              Continue working
            </button>
          </div>
        );
      })()}

      {/* Tools */}
      <div className="card" style={{ padding: '14px 24px', marginBottom: 24, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 12 }}
        onClick={() => navigate(`/program/${programId}/calculator`)}>
        <span style={{ fontSize: '1.2rem' }}>🧮</span>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 500, fontSize: '0.85rem' }}>Business Financial Calculator</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-mid)', fontWeight: 300 }}>Will your business idea make money? Find out.</div>
        </div>
        <span style={{ color: 'var(--text-mid)' }}>→</span>
      </div>

      {/* Journal link */}
      <div className="card" style={{ padding: '14px 24px', marginBottom: 16, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 12 }}
        onClick={() => navigate(`/program/${programId}/journal`)}>
        <span style={{ fontSize: '1.2rem' }}>📝</span>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 500, fontSize: '0.85rem' }}>My Journal</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-mid)', fontWeight: 300 }}>Reflect on what you're learning and how you're feeling.</div>
        </div>
        <span style={{ color: 'var(--text-mid)' }}>→</span>
      </div>

      {/* Section list */}
      <div className="eyebrow" style={{ marginBottom: 16 }}>My learning journey</div>
      {sections.map((section, i) => {
        const status = getSectionStatus(section.id);
        const pacing = getPacing(section);
        const targetDate = section.target_date
          ? new Date(section.target_date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
          : null;

        return (
          <div
            key={section.id}
            className="section-item"
            onClick={() => navigate(`/program/${programId}/section/${section.id}`)}
            style={{ animationDelay: `${i * 0.05}s` }}
          >
            <span style={{ fontWeight: 500, fontSize: '0.7rem', color: 'var(--text-light)', width: 24, letterSpacing: 0.5 }}>
              {String(i + 1).padStart(2, '0')}
            </span>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 500, fontSize: '0.88rem', marginBottom: 3 }}>{section.title}</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-mid)', fontWeight: 300, display: 'flex', gap: 12, alignItems: 'center' }}>
                {targetDate && <span>Target: {targetDate}</span>}
                {pacing && (
                  <span style={{ color: pacing.color, fontWeight: 500, fontSize: '0.72rem' }}>
                    {pacing.icon} {pacing.label}
                  </span>
                )}
              </div>
            </div>
            <div style={{ textAlign: 'right', minWidth: 80 }}>
              <span className={`badge ${status.className}`}>{status.label}</span>
              {(() => {
                const sub = submissions.find(s => s.section_id === section.id);
                if (!sub || sub.status === 'submitted' || sub.status === 'final' || sub.status === 'reviewed') return null;
                const filled = Object.values(sub.answers || {}).filter(v => v && v.toString().trim()).length;
                const qs = section.questions?.[ageKey] || section.questions?.['16'] || [];
                let total = 0;
                (Array.isArray(qs) ? qs : []).forEach(q => {
                  if (q.type === 'repeating') total += (q.count || 5) * (q.fields?.length || 1);
                  else total += 1;
                });
                if (total === 0) return null;
                const pct = Math.round((filled / total) * 100);
                return (
                  <div style={{ height: 3, background: 'var(--border)', marginTop: 6, overflow: 'hidden', width: 80 }}>
                    <div style={{ height: '100%', width: `${pct}%`, background: 'var(--accent-warm)', transition: 'width 0.3s' }} />
                  </div>
                );
              })()}
            </div>
          </div>
        );
      })}

      {/* Daily check-in */}
      {program.features?.dailyCheckins && (
        <div style={{ marginTop: 32 }}>
          <div className="eyebrow" style={{ marginBottom: 16 }}>Daily accountability</div>
          <div
            className="card"
            style={{ cursor: 'pointer', background: 'var(--bg-card)', border: '1px solid var(--border)' }}
            onClick={() => navigate(`/program/${programId}/checkin`)}
          >
            <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.1rem', fontWeight: 300, marginBottom: 4 }}>
              Daily check-in
            </h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-mid)', fontWeight: 300 }}>
              Takes about 2 minutes. What did you work on today?
            </p>
          </div>
        </div>
      )}

      {/* Achievements */}
      <div style={{ marginTop: 32 }}>
        <Achievements programId={programId} />
      </div>

      {/* Rubric preview */}
      {criteria.length > 0 && (
        <div style={{ marginTop: 32 }}>
          <div className="eyebrow" style={{ marginBottom: 16 }}>How you'll be graded</div>
          <div className="card" style={{ padding: 0 }}>
            <div style={{ padding: '16px 24px', borderBottom: '1px solid var(--border)', fontSize: '0.82rem', color: 'var(--text-mid)', fontWeight: 300 }}>
              Your final score: 40% AI analysis · 30% Dad · 30% Mom
            </div>
            {criteria.map((c, i) => (
              <div key={c.name} style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                padding: '12px 24px',
                borderBottom: i < criteria.length - 1 ? '1px solid var(--border)' : 'none',
                fontSize: '0.85rem'
              }}>
                <span style={{ fontWeight: 300 }}>{c.name}</span>
                <span style={{ fontWeight: 500, color: 'var(--text-mid)', fontSize: '0.82rem' }}>{c.maxPoints} pts</span>
              </div>
            ))}
            <div style={{
              display: 'flex', justifyContent: 'space-between', padding: '14px 24px',
              borderTop: '2px solid var(--text)', fontWeight: 500, fontSize: '0.88rem'
            }}>
              <span>Total</span>
              <span>{criteria.reduce((sum, c) => sum + c.maxPoints, 0)} points</span>
            </div>
          </div>
          {program.rewards?.tiers && (
            <div className="card" style={{ marginTop: 8, padding: '16px 24px' }}>
              <div style={{ fontSize: '0.78rem', fontWeight: 500, color: 'var(--text-mid)', marginBottom: 8, letterSpacing: 1, textTransform: 'uppercase' }}>
                Reward tiers
              </div>
              {program.rewards.tiers.map((tier, i) => (
                <div key={i} style={{
                  display: 'flex', justifyContent: 'space-between', padding: '6px 0',
                  fontSize: '0.85rem', fontWeight: 300
                }}>
                  <span>{tier.minScore ?? tier.min ?? 0}+ points — {tier.label || ''}</span>
                  <span style={{ fontWeight: 500 }}>${tier.amount}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Presentations */}
      {program.features?.presentations && (
        <div style={{ marginTop: 32 }}>
          <div className="eyebrow" style={{ marginBottom: 16 }}>My presentations</div>
          <div className="card">
            <div className="doc-item">
              <span className="doc-name">Presentation to Dad</span>
              <span className="doc-meta">January 3–16 · Pending</span>
            </div>
            <div className="doc-item">
              <span className="doc-name">Presentation to Mom</span>
              <span className="doc-meta">January 3–16 · Pending</span>
            </div>
          </div>
        </div>
      )}
    
      {/* Quick links */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 16 }}>
        <button className="btn-secondary" style={{ padding: '8px 14px', fontSize: '0.6rem' }}
          onClick={() => navigate(`/time/${programId}`)}>
          Time log
        </button>
        <button className="btn-secondary" style={{ padding: '8px 14px', fontSize: '0.6rem' }}
          onClick={() => navigate(`/goals/${programId}`)}>
          Goals
        </button>
        <button className="btn-secondary" style={{ padding: '8px 14px', fontSize: '0.6rem' }}
          onClick={() => navigate(`/resources/${programId}`)}>
          Resources
        </button>
        <button className="btn-secondary" style={{ padding: '8px 14px', fontSize: '0.6rem' }}
          onClick={() => navigate('/glossary')}>
          Glossary
        </button>
      </div>

      {/* Study tools */}
      <div style={{ marginTop: 24 }}>
        <StudyTimer />
      </div>
      <div style={{ marginTop: 8 }}>
        <QuickNotes programId={programId} />
      </div>

</Layout>
  );
}
