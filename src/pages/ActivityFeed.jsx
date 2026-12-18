import { useParams, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import LoadingSkeleton from '../components/LoadingSkeleton';
import EmptyState from '../components/EmptyState';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

export default function ActivityFeed() {
  const { programId } = useParams();
  const navigate = useNavigate();
  const { profile } = useUser();
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    const fetch = async () => {
      const all = [];

      // Submissions
      const { data: subs } = await supabase.from('submissions').select('*, section:section_id(title), student:user_id(display_name)')
        .eq('program_id', programId).eq('status', 'submitted').order('saved_at', { ascending: false });
      (subs || []).forEach(s => all.push({
        type: 'submission', date: s.saved_at, icon: '📝',
        title: `${s.student?.display_name || 'Student'} submitted "${s.section?.title}"`,
        detail: `${Object.values(s.answers || {}).filter(v => v?.toString().trim()).length} answers`
      }));

      // Check-ins
      const { data: parts } = await supabase.from('participants').select('user_id, roles').eq('program_id', programId);
      const learnerIds = parts?.filter(p => p.roles.includes('learner')).map(p => p.user_id) || [];
      if (learnerIds.length > 0) {
        const { data: users } = await supabase.from('users').select('id, display_name').in('id', learnerIds);
        const nameMap = {};
        (users || []).forEach(u => { nameMap[u.id] = u.display_name; });

        const { data: checks } = await supabase.from('checkins').select('*')
          .eq('program_id', programId).in('user_id', learnerIds).order('checkin_date', { ascending: false }).limit(50);
        (checks || []).forEach(c => {
          const isJournal = c.accomplished?.startsWith('[JOURNAL]');
          all.push({
            type: isJournal ? 'journal' : 'checkin', date: c.created_at || c.checkin_date,
            icon: isJournal ? '📔' : '✅',
            title: `${nameMap[c.user_id] || 'Student'} ${isJournal ? 'wrote a journal entry' : 'checked in'}`,
            detail: isJournal
              ? c.accomplished.replace('[JOURNAL] ', '').slice(0, 100) + (c.accomplished.length > 100 ? '...' : '')
              : `${c.time_spent || '?'} spent — ${(c.accomplished || '').slice(0, 80)}${(c.accomplished || '').length > 80 ? '...' : ''}`
          });
        });
      }

      // Evaluations
      const { data: evals } = await supabase.from('evaluations')
        .select('*, student:student_id(display_name), evaluator:evaluator_id(display_name)')
        .eq('program_id', programId).order('created_at', { ascending: false });
      (evals || []).forEach(e => all.push({
        type: 'evaluation', date: e.created_at, icon: '⭐',
        title: `${e.evaluator?.display_name || 'Parent'} evaluated ${e.student?.display_name || 'student'}`,
        detail: `Score: ${e.total_score}${e.feedback?.positives ? ' — ' + e.feedback.positives.slice(0, 60) : ''}`
      }));

      // Feedback
      const { data: feedback } = await supabase.from('feedback')
        .select('*, section:section_id(title), reviewer:reviewer_id(display_name)')
        .eq('program_id', programId).order('created_at', { ascending: false });
      (feedback || []).forEach(f => all.push({
        type: 'feedback', date: f.created_at, icon: '💬',
        title: `${f.reviewer?.display_name || 'Parent'} left feedback on "${f.section?.title}"`,
        detail: (f.comments || '').slice(0, 100) + ((f.comments || '').length > 100 ? '...' : '')
      }));

      // Sort by date descending
      all.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
      setActivities(all);
      setLoading(false);
    };
    fetch();
  }, [programId]);

  const filtered = filter === 'all' ? activities : activities.filter(a => a.type === filter);

  // Group by date
  const grouped = {};
  filtered.forEach(a => {
    const day = a.date ? new Date(a.date).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }) : 'Unknown';
    if (!grouped[day]) grouped[day] = [];
    grouped[day].push(a);
  });

  if (loading) {
    return <Layout userName={profile?.display_name}><LoadingSkeleton type="list" /></Layout>;
  }

  const filters = [
    { key: 'all', label: 'All' },
    { key: 'submission', label: 'Submissions' },
    { key: 'checkin', label: 'Check-ins' },
    { key: 'journal', label: 'Journal' },
    { key: 'feedback', label: 'Feedback' },
    { key: 'evaluation', label: 'Evaluations' },
  ];

  return (
    <Layout userName={profile?.display_name} backTo={`/parent/program/${programId}`} backLabel="Back to program">
      <h1 className="page-title" style={{ fontSize: '1.6rem' }}>Activity feed</h1>

      <div style={{ display: 'flex', gap: 6, marginBottom: 24, flexWrap: 'wrap' }}>
        {filters.map(f => (
          <button key={f.key} onClick={() => setFilter(f.key)}
            className={filter === f.key ? 'btn-primary' : 'btn-secondary'}
            style={{ padding: '6px 14px', fontSize: '0.65rem' }}>
            {f.label}
          </button>
        ))}
      </div>

      {Object.keys(grouped).length === 0 && (
        <div className="card" style={{ textAlign: 'center', padding: '40px 24px' }}>
          <div style={{ fontSize: '2rem', marginBottom: 8 }}>📭</div>
          <p style={{ color: 'var(--text-mid)', fontWeight: 300 }}>No activity yet</p>
        </div>
      )}

      {Object.entries(grouped).map(([day, items]) => (
        <div key={day} style={{ marginBottom: 24 }}>
          <div style={{ fontSize: '0.7rem', fontWeight: 600, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 8 }}>
            {day}
          </div>
          {items.map((a, i) => (
            <div key={i} className="card" style={{ marginBottom: 4, display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <span style={{ fontSize: '1.2rem', flexShrink: 0 }}>{a.icon}</span>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '0.85rem', fontWeight: 400, marginBottom: 2 }}>{a.title}</div>
                {a.detail && (
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-mid)', fontWeight: 300 }}>{a.detail}</div>
                )}
                {a.date && (
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-light)', marginTop: 4 }}>
                    {new Date(a.date).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      ))}
    </Layout>
  );
}
