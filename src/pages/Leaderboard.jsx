import { useParams } from 'react-router-dom';
import { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import LoadingSkeleton from '../components/LoadingSkeleton';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

export default function Leaderboard() {
  const { programId } = useParams();
  const { profile } = useUser();
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const { data: parts } = await supabase.from('participants').select('user_id, roles').eq('program_id', programId);
      const learnerIds = parts?.filter(p => p.roles.includes('learner')).map(p => p.user_id) || [];
      if (learnerIds.length === 0) { setLoading(false); return; }

      const { data: users } = await supabase.from('users').select('id, display_name, age').in('id', learnerIds);
      const { data: subs } = await supabase.from('submissions').select('*').eq('program_id', programId).in('user_id', learnerIds);
      const { data: secs } = await supabase.from('sections').select('id').eq('program_id', programId);
      const { data: checks } = await supabase.from('checkins').select('user_id, checkin_date').eq('program_id', programId).in('user_id', learnerIds);

      const totalSections = secs?.length || 1;

      const stats = (users || []).map(u => {
        const mySubs = (subs || []).filter(s => s.user_id === u.id);
        const submitted = mySubs.filter(s => s.status === 'submitted').length;
        const totalWords = mySubs.reduce((sum, s) => {
          return sum + Object.values(s.answers || {}).reduce((w, a) =>
            w + (typeof a === 'string' ? a.trim().split(/\s+/).filter(Boolean).length : 0), 0);
        }, 0);
        const totalSources = mySubs.reduce((sum, s) => sum + (s.sources?.length || 0), 0);
        const myCheckins = (checks || []).filter(c => c.user_id === u.id);
        const uniqueDays = new Set(myCheckins.map(c => c.checkin_date)).size;

        // Calculate streak
        const dates = [...new Set(myCheckins.map(c => c.checkin_date))].sort().reverse();
        let streak = 0;
        const today = new Date();
        for (let i = 0; i < dates.length; i++) {
          const d = new Date(dates[i]);
          const diff = Math.floor((today - d) / 86400000);
          if (diff <= i + 1) streak++;
          else break;
        }

        return {
          name: u.display_name, age: u.age,
          submitted, pct: Math.round((submitted / totalSections) * 100),
          totalWords, totalSources, checkinDays: uniqueDays, streak,
          score: submitted * 100 + totalWords + totalSources * 50 + uniqueDays * 25 + streak * 10,
        };
      }).sort((a, b) => b.score - a.score);

      setStudents(stats);
      setLoading(false);
    };
    fetch();
  }, [programId]);

  if (loading) {
    return <Layout userName={profile?.display_name}><LoadingSkeleton type="list" /></Layout>;
  }

  const categories = [
    { label: 'Sections completed', key: 'submitted', suffix: '' },
    { label: 'Words written', key: 'totalWords', suffix: '' },
    { label: 'Sources cited', key: 'totalSources', suffix: '' },
    { label: 'Check-in days', key: 'checkinDays', suffix: '' },
    { label: 'Current streak', key: 'streak', suffix: ' days' },
  ];

  return (
    <Layout userName={profile?.display_name} backTo={'/parent/program/' + programId} backLabel="Back to program">
      <h1 className="page-title" style={{ fontSize: '1.6rem' }}>Leaderboard</h1>
      <p className="page-subtitle" style={{ marginBottom: 24 }}>
        See how everyone is doing across all categories.
      </p>

      {/* Overall ranking */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 32, justifyContent: 'center' }}>
        {students.map((s, i) => (
          <div key={s.name} className="card" style={{
            flex: 1, textAlign: 'center', maxWidth: 200,
            borderColor: i === 0 ? 'var(--text)' : 'var(--border)',
            padding: '24px 16px',
          }}>
            <div style={{ fontSize: '2rem', marginBottom: 8 }}>{i === 0 ? '\ud83e\udd47' : '\ud83e\udd48'}</div>
            <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.2rem', fontWeight: 300, marginBottom: 4 }}>
              {s.name}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-mid)', fontWeight: 300 }}>
              {s.pct}% complete
            </div>
            <div style={{ fontSize: '1.6rem', fontFamily: 'var(--font-serif)', fontWeight: 300, marginTop: 8 }}>
              {s.score.toLocaleString()}
            </div>
            <div style={{ fontSize: '0.65rem', color: 'var(--text-light)', fontWeight: 500, letterSpacing: 1, textTransform: 'uppercase' }}>
              points
            </div>
          </div>
        ))}
      </div>

      {/* Category breakdown */}
      {categories.map(cat => {
        const sorted = [...students].sort((a, b) => b[cat.key] - a[cat.key]);
        const max = Math.max(...sorted.map(s => s[cat.key]), 1);
        return (
          <div key={cat.key} className="card" style={{ marginBottom: 8 }}>
            <div className="eyebrow" style={{ marginBottom: 12 }}>{cat.label}</div>
            {sorted.map(s => (
              <div key={s.name} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
                <div style={{ width: 60, fontSize: '0.82rem', fontWeight: 400, flexShrink: 0 }}>{s.name}</div>
                <div style={{ flex: 1, background: 'var(--accent)', height: 20, borderRadius: 2, overflow: 'hidden' }}>
                  <div style={{
                    width: (s[cat.key] / max * 100) + '%', height: '100%',
                    background: 'var(--text)', transition: 'width 0.5s ease',
                    minWidth: s[cat.key] > 0 ? 2 : 0,
                  }} />
                </div>
                <div style={{ width: 50, textAlign: 'right', fontSize: '0.82rem', fontWeight: 300, flexShrink: 0 }}>
                  {s[cat.key]}{cat.suffix}
                </div>
              </div>
            ))}
          </div>
        );
      })}
    </Layout>
  );
}
