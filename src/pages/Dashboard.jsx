import { useParams, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';
import { useSubmissions } from '../hooks/useSubmissions';

export default function Dashboard() {
  const { programId } = useParams();
  const navigate = useNavigate();
  const { profile } = useUser();
  const { submissions } = useSubmissions(programId);
  const [program, setProgram] = useState(null);
  const [sections, setSections] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const { data: prog } = await supabase
        .from('programs')
        .select('*')
        .eq('id', programId)
        .single();
      setProgram(prog);

      const { data: secs } = await supabase
        .from('sections')
        .select('*')
        .eq('program_id', programId)
        .order('sort_order');
      setSections(secs || []);
      setLoading(false);
    };
    fetch();
  }, [programId]);

  if (loading || !program) {
    return <Layout userName={profile?.display_name}><div className="loading"><div className="loading-spinner" /></div></Layout>;
  }

  const getSectionStatus = (sectionId) => {
    const sub = submissions.find(s => s.section_id === sectionId);
    if (!sub) return { label: 'Not started', className: 'badge-not-started' };
    if (sub.status === 'submitted' || sub.status === 'final') return { label: 'Submitted', className: 'badge-submitted' };
    if (sub.status === 'reviewed') return { label: 'Reviewed', className: 'badge-active' };
    return { label: 'In progress', className: 'badge-pending' };
  };

  // Calculate progress based on actual work done, not just submitted sections
  // Each section contributes proportionally: submitted = full credit, draft with answers = partial credit
  const ageKey = profile?.age?.toString() || '16';
  const calculateProgress = () => {
    if (sections.length === 0) return 0;
    let totalWeight = 0;
    let earnedWeight = 0;

    sections.forEach(section => {
      totalWeight += 1;
      const sub = submissions.find(s => s.section_id === section.id);
      if (!sub) return; // 0 credit

      if (sub.status === 'submitted' || sub.status === 'final' || sub.status === 'reviewed') {
        earnedWeight += 1; // Full credit for submitted
      } else {
        // Partial credit based on how many answers are filled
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
          earnedWeight += Math.min(filledAnswers / totalFields, 0.9); // Cap draft at 90%
        }
      }
    });

    return totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 0;
  };

  const progress = calculateProgress();

  const v1Date = program.schedule?.v1Deadline
    ? new Date(program.schedule.v1Deadline).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    : null;

  const maxReward = program.rewards?.tiers?.[0]?.amount;

  return (
    <Layout userName={profile?.display_name} backTo="/" backLabel="All Challenges">
      {/* Challenge banner */}
      <div style={{
        background: 'var(--text)', color: 'var(--bg)', padding: 32,
        marginBottom: 32, animation: 'fadeUp 0.6s ease backwards'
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

      {/* Section list */}
      <div className="eyebrow" style={{ marginBottom: 16 }}>My learning journey</div>
      {sections.map((section, i) => {
        const status = getSectionStatus(section.id);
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
              {targetDate && (
                <div style={{ fontSize: '0.78rem', color: 'var(--text-mid)', fontWeight: 300 }}>
                  Target: {targetDate}
                </div>
              )}
            </div>
            <span className={`badge ${status.className}`}>{status.label}</span>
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
    </Layout>
  );
}
