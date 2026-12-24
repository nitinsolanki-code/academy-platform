import { useParams, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import LoadingSkeleton from '../components/LoadingSkeleton';
import ProgressRing from '../components/ProgressRing';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

export default function ParentProgram() {
  const { programId } = useParams();
  const navigate = useNavigate();
  const { profile } = useUser();
  const [program, setProgram] = useState(null);
  const [students, setStudents] = useState([]);
  const [sections, setSections] = useState([]);
  const [allSubmissions, setAllSubmissions] = useState([]);
  const [allCheckins, setAllCheckins] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const { data: prog } = await supabase
        .from('programs').select('*').eq('id', programId).single();
      setProgram(prog);

      const { data: parts } = await supabase
        .from('participants').select('user_id, roles').eq('program_id', programId);
      const learnerIds = parts?.filter(p => p.roles.includes('learner')).map(p => p.user_id) || [];

      if (learnerIds.length) {
        const { data: users } = await supabase
          .from('users').select('*').in('id', learnerIds);
        setStudents(users || []);

        const { data: subs } = await supabase
          .from('submissions').select('*').eq('program_id', programId).in('user_id', learnerIds);
        setAllSubmissions(subs || []);

        const { data: checks } = await supabase
          .from('checkins').select('*').eq('program_id', programId).in('user_id', learnerIds)
          .order('checkin_date', { ascending: false }).limit(60);
        setAllCheckins(checks || []);
      }

      const { data: secs } = await supabase
        .from('sections').select('*').eq('program_id', programId).order('sort_order');
      setSections(secs || []);
      setLoading(false);
    };
    fetch();
  }, [programId]);

  if (loading || !program) {
    return <Layout userName={profile?.display_name}><LoadingSkeleton type="list" /></Layout>;
  }

  const getStudentProgress = (studentId) => {
    const studentSubs = allSubmissions.filter(s => s.user_id === studentId);
    const completed = studentSubs.filter(s => s.status === 'submitted' || s.status === 'final').length;
    return sections.length > 0 ? Math.round((completed / sections.length) * 100) : 0;
  };

  const getStreak = (studentId) => {
    const dates = allCheckins
      .filter(c => c.user_id === studentId)
      .map(c => c.checkin_date)
      .sort().reverse();
    if (!dates.length) return 0;
    const today = new Date().toISOString().split('T')[0];
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
    if (dates[0] !== today && dates[0] !== yesterday) return 0;
    let streak = 1;
    for (let i = 1; i < dates.length; i++) {
      const prev = new Date(dates[i - 1] + 'T12:00:00');
      const curr = new Date(dates[i] + 'T12:00:00');
      if ((prev - curr) / 86400000 === 1) streak++;
      else break;
    }
    return streak;
  };

  const getCheckinCount = (studentId) => allCheckins.filter(c => c.user_id === studentId).length;
  const getSubmittedCount = (studentId) => allSubmissions.filter(s => s.user_id === studentId && (s.status === 'submitted' || s.status === 'final')).length;

  const getLastActivity = (studentId) => {
    const studentCheckins = allCheckins.filter(c => c.user_id === studentId);
    const studentSubs = allSubmissions.filter(s => s.user_id === studentId);
    const dates = [
      ...studentCheckins.map(c => new Date(c.created_at)),
      ...studentSubs.map(s => new Date(s.saved_at))
    ];
    if (!dates.length) return 'No activity';
    const latest = new Date(Math.max(...dates));
    const today = new Date();
    const isToday = latest.toDateString() === today.toDateString();
    const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);
    const isYesterday = latest.toDateString() === yesterday.toDateString();
    if (isToday) return `Today, ${latest.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
    if (isYesterday) return `Yesterday, ${latest.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
    return latest.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  return (
    <Layout userName={profile?.display_name} backTo="/" backLabel="Home">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div className="eyebrow" style={{ marginBottom: 0 }}>
          {program.program_name} · {program.title}
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button className="btn-secondary" style={{ padding: '8px 14px', fontSize: '0.6rem' }}
            onClick={() => navigate(`/parent/program/${programId}/activity`)}>
            📰 Activity
          </button>
          <button className="btn-secondary" style={{ padding: '8px 14px', fontSize: '0.6rem' }}
            onClick={() => navigate(`/parent/program/${programId}/export`)}>
            📥 Export
          </button>
          <button className="btn-secondary" style={{ padding: '8px 14px', fontSize: '0.6rem' }}
            onClick={() => navigate(`/leaderboard/${programId}`)}>
            Leaderboard
          </button>
          <button className="btn-secondary" style={{ padding: '8px 14px', fontSize: '0.6rem' }}
            onClick={() => navigate(`/snapshot/${programId}`)}>
            Snapshot
          </button>
          <button className="btn-secondary" style={{ padding: '8px 14px', fontSize: '0.6rem' }}
            onClick={() => navigate(`/admin/preview/${programId}`)}>
            👁️ Preview
          </button>
        </div>
      </div>

      {/* Sibling comparison — side by side stats */}
      {students.length > 1 && (
        <div style={{ marginBottom: 28 }}>
          <div className="eyebrow" style={{ marginBottom: 12 }}>At a glance</div>
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid var(--text)' }}>
                  <th style={{ padding: '12px 20px', textAlign: 'left', fontWeight: 500, fontSize: '0.72rem', letterSpacing: 1.5, textTransform: 'uppercase', color: 'var(--text-mid)' }}></th>
                  {students.map(s => (
                    <th key={s.id} style={{ padding: '12px 16px', textAlign: 'center', fontFamily: 'var(--font-serif)', fontSize: '1.1rem', fontWeight: 300 }}>
                      {s.display_name?.split(' ')[0]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  { label: 'Progress', fn: (id) => `${getStudentProgress(id)}%` },
                  { label: 'Sections submitted', fn: (id) => `${getSubmittedCount(id)} / ${sections.length}` },
                  { label: 'Check-in streak', fn: (id) => { const s = getStreak(id); return s > 0 ? `${s} day${s > 1 ? 's' : ''} ${s >= 3 ? '🔥' : ''}` : '—'; } },
                  { label: 'Total check-ins', fn: (id) => getCheckinCount(id) || '—' },
                  { label: 'Last activity', fn: (id) => getLastActivity(id) },
                ].map((row, ri) => (
                  <tr key={row.label} style={{ borderBottom: ri < 4 ? '1px solid var(--border)' : 'none' }}>
                    <td style={{ padding: '10px 20px', fontSize: '0.82rem', fontWeight: 300, color: 'var(--text-mid)' }}>{row.label}</td>
                    {students.map(s => (
                      <td key={s.id} style={{ padding: '10px 16px', textAlign: 'center', fontWeight: 400 }}>
                        {row.fn(s.id)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Student cards */}
      <div style={{ display: 'grid', gridTemplateColumns: students.length > 1 ? '1fr 1fr' : '1fr', gap: 16, marginBottom: 32 }}>
        {students.map(student => {
          const progress = getStudentProgress(student.id);
          const streak = getStreak(student.id);

          return (
            <div key={student.id} className="card">
              <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.3rem', fontWeight: 300, marginBottom: 4 }}>
                {student.display_name}
              </h3>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-mid)', marginBottom: 16 }}>
                {student.age ? `Age ${student.age}` : ''}{streak > 0 ? ` · ${streak}-day streak ${streak >= 3 ? '🔥' : ''}` : ''}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-mid)' }}>Progress</span>
                <span style={{ fontSize: '0.82rem', fontWeight: 500, color: progress >= 60 ? 'var(--success)' : 'var(--warning)' }}>{progress}%</span>
              </div>
              <div style={{ height: 4, background: 'var(--bg-card)', marginBottom: 16 }}>
                <div style={{ height: '100%', width: `${progress}%`, background: progress >= 60 ? 'var(--success)' : 'var(--warning)', transition: 'width 0.5s ease' }} />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-mid)' }}>{getLastActivity(student.id)}</span>
              </div>

              <div style={{ display: 'flex', gap: 8, marginTop: 16, flexWrap: 'wrap' }}>
                <button className="btn-secondary" style={{ flex: 1, padding: '10px 16px', fontSize: '0.65rem' }}
                  onClick={() => navigate(`/parent/program/${programId}/review/${student.id}`)}>
                  Review work
                </button>
                <button className="btn-primary" style={{ flex: 1, padding: '10px 16px', fontSize: '0.65rem' }}
                  onClick={() => navigate(`/parent/program/${programId}/evaluate/${student.id}`)}>
                  Evaluate
                </button>
                <button className="btn-secondary" style={{ flex: 1, padding: '10px 16px', fontSize: '0.65rem' }}
                  onClick={() => navigate(`/parent/program/${programId}/report/${student.id}`)}>
                  🏆 Report
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Section progress table */}
      <div className="eyebrow" style={{ marginBottom: 16 }}>Section progress</div>
      <div className="card" style={{ overflowX: 'auto' }}>
        <table className="app-table">
          <thead>
            <tr>
              <th>Section</th>
              {students.map(s => <th key={s.id} style={{ textAlign: 'center' }}>{s.display_name?.split(' ')[0]}</th>)}
            </tr>
          </thead>
          <tbody>
            {sections.map(sec => (
              <tr key={sec.id}>
                <td>{sec.title}</td>
                {students.map(student => {
                  const sub = allSubmissions.find(s => s.section_id === sec.id && s.user_id === student.id);
                  const label = !sub ? 'Not started' : sub.status === 'submitted' || sub.status === 'final' ? 'Submitted' : 'In progress';
                  const cls = !sub ? 'badge-not-started' : sub.status === 'submitted' || sub.status === 'final' ? 'badge-submitted' : 'badge-pending';
                  return <td key={student.id} style={{ textAlign: 'center' }}><span className={`badge ${cls}`}>{label}</span></td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Schedule presentations */}
      <div style={{ marginTop: 32, marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div className="eyebrow" style={{ marginBottom: 0 }}>Milestones</div>
        <button className="btn-secondary" style={{ padding: '8px 16px', fontSize: '0.65rem' }}
          onClick={() => navigate(`/parent/program/${programId}/presentations`)}>
          📅 Schedule presentations
        </button>
      </div>
      <div className="card" style={{ padding: 0 }}>
        {program.schedule && (
          <>
            {program.schedule.v1Deadline && (
              <div className="doc-item" style={{ padding: '16px 32px' }}>
                <span className="doc-name">Version 1 submission</span>
                <span className="doc-meta">{new Date(program.schedule.v1Deadline).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} at 5:00 PM</span>
              </div>
            )}
            {program.schedule.v2Deadline && (
              <div className="doc-item" style={{ padding: '16px 32px' }}>
                <span className="doc-name">Version 2 submission</span>
                <span className="doc-meta">{new Date(program.schedule.v2Deadline).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} at 5:00 PM</span>
              </div>
            )}
            {program.schedule.presentationWindow && (
              <div className="doc-item" style={{ padding: '16px 32px' }}>
                <span className="doc-name">Parent presentations</span>
                <span className="doc-meta">
                  {new Date(program.schedule.presentationWindow.start + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – {new Date(program.schedule.presentationWindow.end + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                </span>
              </div>
            )}
          </>
        )}
      </div>
    </Layout>
  );
}
