import { useParams, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import Layout from '../components/Layout';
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
          .order('checkin_date', { ascending: false }).limit(14);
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
    return <Layout userName={profile?.display_name}><div className="loading"><div className="loading-spinner" /></div></Layout>;
  }

  const getStudentProgress = (studentId) => {
    const studentSubs = allSubmissions.filter(s => s.user_id === studentId);
    const completed = studentSubs.filter(s => s.status === 'submitted' || s.status === 'final').length;
    return sections.length > 0 ? Math.round((completed / sections.length) * 100) : 0;
  };

  const getLastActivity = (studentId) => {
    const studentCheckins = allCheckins.filter(c => c.user_id === studentId);
    const studentSubs = allSubmissions.filter(s => s.user_id === studentId);
    const dates = [
      ...studentCheckins.map(c => new Date(c.created_at)),
      ...studentSubs.map(s => new Date(s.saved_at))
    ];
    if (!dates.length) return 'No activity';
    const latest = new Date(Math.max(...dates));
    const diff = Date.now() - latest.getTime();
    if (diff < 86400000) return `Today, ${latest.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
    if (diff < 172800000) return 'Yesterday';
    return latest.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const getStatusBadge = (progress) => {
    if (progress >= 70) return { label: 'On track', className: 'badge-submitted' };
    if (progress >= 40) return { label: 'Needs encouragement', className: 'badge-pending' };
    return { label: 'Behind', className: 'badge-pending' };
  };

  return (
    <Layout userName={profile?.display_name} backTo="/" backLabel="Home">
      <div className="eyebrow" style={{ marginBottom: 16 }}>
        {program.program_name} · {program.title}
      </div>

      {/* Student cards */}
      <div style={{ display: 'grid', gridTemplateColumns: students.length > 1 ? '1fr 1fr' : '1fr', gap: 16, marginBottom: 32 }}>
        {students.map(student => {
          const progress = getStudentProgress(student.id);
          const status = getStatusBadge(progress);
          const lastActivity = getLastActivity(student.id);

          return (
            <div key={student.id} className="card">
              <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.3rem', fontWeight: 300, marginBottom: 4 }}>
                {student.display_name}
              </h3>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-mid)', marginBottom: 16 }}>
                {student.age ? `Age ${student.age}` : ''}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-mid)' }}>Progress</span>
                <span style={{ fontSize: '0.82rem', fontWeight: 500, color: progress >= 60 ? 'var(--success)' : 'var(--warning)' }}>{progress}%</span>
              </div>
              <div style={{ height: 4, background: 'var(--bg-card)', marginBottom: 16 }}>
                <div style={{ height: '100%', width: `${progress}%`, background: progress >= 60 ? 'var(--success)' : 'var(--warning)' }} />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className={`badge ${status.className}`}>{status.label}</span>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-mid)' }}>{lastActivity}</span>
              </div>

              <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
                <button className="btn-secondary" style={{ flex: 1, padding: '10px 16px', fontSize: '0.65rem' }}
                  onClick={() => navigate(`/parent/program/${programId}/review/${student.id}`)}>
                  Review work
                </button>
                <button className="btn-primary" style={{ flex: 1, padding: '10px 16px', fontSize: '0.65rem' }}
                  onClick={() => navigate(`/parent/program/${programId}/evaluate/${student.id}`)}>
                  Evaluate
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

      {/* Milestones */}
      <div className="eyebrow" style={{ marginTop: 32, marginBottom: 16 }}>Milestones</div>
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
