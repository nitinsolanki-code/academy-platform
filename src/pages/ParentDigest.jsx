import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

export default function ParentDigest() {
  const navigate = useNavigate();
  const { profile } = useUser();
  const [programs, setPrograms] = useState([]);
  const [students, setStudents] = useState([]);
  const [todayCheckins, setTodayCheckins] = useState([]);
  const [recentSubmissions, setRecentSubmissions] = useState([]);
  const [helpRequests, setHelpRequests] = useState([]);
  const [pendingReviews, setPendingReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const { data: { user } } = await supabase.auth.getUser();

      // Get programs where user is admin/evaluator
      const { data: parts } = await supabase
        .from('participants').select('program_id, roles, user_id');

      const myPrograms = parts?.filter(p => p.user_id === user.id && (p.roles.includes('admin') || p.roles.includes('evaluator'))).map(p => p.program_id) || [];
      if (!myPrograms.length) { setLoading(false); return; }

      const { data: progs } = await supabase.from('programs').select('*').in('id', myPrograms).eq('status', 'active');
      setPrograms(progs || []);

      // Get all learners in those programs
      const learnerParts = parts?.filter(p => myPrograms.includes(p.program_id) && p.roles.includes('learner')) || [];
      const learnerIds = [...new Set(learnerParts.map(p => p.user_id))];

      if (learnerIds.length) {
        const { data: users } = await supabase.from('users').select('*').in('id', learnerIds);
        setStudents(users || []);

        const today = new Date().toISOString().split('T')[0];

        // Today's check-ins
        const { data: checks } = await supabase
          .from('checkins').select('*')
          .in('user_id', learnerIds).in('program_id', myPrograms)
          .eq('checkin_date', today);
        setTodayCheckins(checks || []);

        // Recent submissions (last 3 days)
        const threeDaysAgo = new Date(Date.now() - 3 * 86400000).toISOString();
        const { data: subs } = await supabase
          .from('submissions').select('*, section:section_id(title)')
          .in('user_id', learnerIds).in('program_id', myPrograms)
          .gte('saved_at', threeDaysAgo)
          .order('saved_at', { ascending: false });
        setRecentSubmissions(subs || []);

        // Pending reviews (submitted but not reviewed)
        const { data: pending } = await supabase
          .from('submissions').select('*, section:section_id(title)')
          .in('user_id', learnerIds).in('program_id', myPrograms)
          .eq('status', 'submitted');
        setPendingReviews(pending || []);

        // Help requests (checkins where needs_help = true, last 7 days)
        const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
        const { data: help } = await supabase
          .from('checkins').select('*')
          .in('user_id', learnerIds).in('program_id', myPrograms)
          .eq('needs_help', true)
          .gte('created_at', weekAgo)
          .order('created_at', { ascending: false });
        setHelpRequests(help || []);
      }

      setLoading(false);
    };
    fetch();
  }, []);

  if (loading) {
    return <Layout userName={profile?.display_name}><div className="loading"><div className="loading-spinner" /></div></Layout>;
  }

  const getName = (userId) => students.find(s => s.id === userId)?.display_name?.split(' ')[0] || 'Student';
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  return (
    <Layout userName={profile?.display_name} backTo="/" backLabel="Home">
      <h1 className="page-title" style={{ fontSize: '1.6rem' }}>Daily briefing</h1>
      <p className="page-subtitle" style={{ marginBottom: 24 }}>{today}</p>

      {/* Action items */}
      {(pendingReviews.length > 0 || helpRequests.length > 0) && (
        <div className="card" style={{ padding: '20px 24px', marginBottom: 20, borderLeft: '3px solid var(--warning)' }}>
          <div className="eyebrow" style={{ marginBottom: 12, color: 'var(--warning)' }}>Needs your attention</div>
          {pendingReviews.length > 0 && (
            <div style={{ marginBottom: 12 }}>
              <div style={{ fontSize: '0.88rem', fontWeight: 400, marginBottom: 6 }}>
                📝 {pendingReviews.length} section{pendingReviews.length !== 1 ? 's' : ''} awaiting review
              </div>
              {pendingReviews.map((sub, i) => (
                <div key={i} style={{ fontSize: '0.82rem', fontWeight: 300, color: 'var(--text-mid)', paddingLeft: 24, marginBottom: 2 }}>
                  {getName(sub.user_id)} — {sub.section?.title || 'Section'}
                </div>
              ))}
            </div>
          )}
          {helpRequests.length > 0 && (
            <div>
              <div style={{ fontSize: '0.88rem', fontWeight: 400, marginBottom: 6 }}>
                🙋 {helpRequests.length} help request{helpRequests.length !== 1 ? 's' : ''}
              </div>
              {helpRequests.map((h, i) => (
                <div key={i} style={{ fontSize: '0.82rem', fontWeight: 300, color: 'var(--text-mid)', paddingLeft: 24, marginBottom: 4 }}>
                  {getName(h.user_id)}: "{h.help_details?.substring(0, 80) || 'Needs help'}"
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Per-student status */}
      {students.map(student => {
        const checkedIn = todayCheckins.some(c => c.user_id === student.id);
        const studentSubs = recentSubmissions.filter(s => s.user_id === student.id);
        const submittedToday = studentSubs.filter(s => {
          const d = new Date(s.saved_at).toISOString().split('T')[0];
          return d === new Date().toISOString().split('T')[0];
        });
        const pendingForStudent = pendingReviews.filter(s => s.user_id === student.id);
        const needsHelp = helpRequests.some(h => h.user_id === student.id);

        return (
          <div key={student.id} className="card" style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.2rem', fontWeight: 300 }}>
                {student.display_name}
              </h3>
              <div style={{ display: 'flex', gap: 6 }}>
                {checkedIn && <span className="badge badge-submitted">Checked in</span>}
                {!checkedIn && <span className="badge badge-not-started">No check-in</span>}
                {needsHelp && <span className="badge badge-pending">Needs help</span>}
              </div>
            </div>

            {/* Today's check-in details */}
            {(() => {
              const ci = todayCheckins.find(c => c.user_id === student.id);
              if (!ci) return (
                <p style={{ fontSize: '0.82rem', color: 'var(--text-mid)', fontWeight: 300, fontStyle: 'italic' }}>
                  Hasn't checked in today yet.
                </p>
              );
              return (
                <div style={{ padding: '12px 16px', background: 'var(--bg)', border: '1px solid var(--border)', marginBottom: 12, fontSize: '0.85rem', fontWeight: 300 }}>
                  <div style={{ marginBottom: 4 }}><strong>What they did:</strong> {ci.accomplished || '—'}</div>
                  <div style={{ marginBottom: 4 }}><strong>Time spent:</strong> {ci.time_spent || '—'}</div>
                  <div><strong>What they learned:</strong> {ci.learned || '—'}</div>
                </div>
              );
            })()}

            {/* Recent work */}
            {submittedToday.length > 0 && (
              <div style={{ fontSize: '0.82rem', fontWeight: 300, color: 'var(--text-mid)', marginBottom: 8 }}>
                Worked on today: {submittedToday.map(s => s.section?.title).join(', ')}
              </div>
            )}

            {/* Pending reviews */}
            {pendingForStudent.length > 0 && (
              <div style={{ fontSize: '0.82rem', fontWeight: 400, marginTop: 8 }}>
                👉 <strong>Recommended:</strong> Review {pendingForStudent.map(s => `"${s.section?.title}"`).join(', ')}
              </div>
            )}

            <div style={{ marginTop: 12 }}>
              {programs.map(prog => (
                <button key={prog.id} className="btn-secondary"
                  style={{ padding: '8px 14px', fontSize: '0.65rem', marginRight: 8 }}
                  onClick={() => navigate(`/parent/program/${prog.id}/review/${student.id}`)}>
                  Review {student.display_name?.split(' ')[0]}'s work
                </button>
              ))}
            </div>
          </div>
        );
      })}

      {students.length === 0 && (
        <div className="empty-state">
          <h3>No students found</h3>
          <p>You need to be assigned as an evaluator on an active program.</p>
        </div>
      )}
    </Layout>
  );
}
