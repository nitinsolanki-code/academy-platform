import { useState, useEffect } from 'react';
import { supabase } from '../services/supabase';

const BADGES = [
  { id: 'first_checkin', icon: '📋', name: 'First Check-in', desc: 'Completed your first daily check-in', check: (d) => d.checkinCount >= 1 },
  { id: 'streak_3', icon: '🔥', name: '3-Day Streak', desc: 'Checked in 3 days in a row', check: (d) => d.streak >= 3 },
  { id: 'streak_5', icon: '⚡', name: '5-Day Streak', desc: 'Checked in 5 days in a row', check: (d) => d.streak >= 5 },
  { id: 'streak_7', icon: '🏆', name: 'Full Week', desc: 'Checked in 7 days in a row', check: (d) => d.streak >= 7 },
  { id: 'first_draft', icon: '✏️', name: 'First Draft', desc: 'Saved your first answer', check: (d) => d.draftCount >= 1 },
  { id: 'first_submit', icon: '📬', name: 'First Submission', desc: 'Submitted your first section for review', check: (d) => d.submittedCount >= 1 },
  { id: 'half_done', icon: '🎯', name: 'Halfway There', desc: 'Submitted half of all sections', check: (d) => d.sectionCount > 0 && d.submittedCount >= Math.ceil(d.sectionCount / 2) },
  { id: 'all_done', icon: '🎓', name: 'All Submitted', desc: 'Submitted every section', check: (d) => d.sectionCount > 0 && d.submittedCount >= d.sectionCount },
  { id: 'researcher', icon: '🔍', name: 'Researcher', desc: 'Added 5+ research sources across all sections', check: (d) => d.sourceCount >= 5 },
  { id: 'deep_thinker', icon: '🧠', name: 'Deep Thinker', desc: 'Wrote 500+ total words', check: (d) => d.totalWords >= 500 },
  { id: 'prolific', icon: '📖', name: 'Prolific Writer', desc: 'Wrote 1000+ total words', check: (d) => d.totalWords >= 1000 },
  { id: 'help_seeker', icon: '🙋', name: 'Not Afraid to Ask', desc: 'Asked for help in a check-in', check: (d) => d.askedForHelp },
];

export default function Achievements({ programId, compact }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Sections count
      const { data: secs } = await supabase.from('sections').select('id').eq('program_id', programId);
      const sectionCount = secs?.length || 0;

      // Submissions
      const { data: subs } = await supabase.from('submissions').select('*').eq('program_id', programId).eq('user_id', user.id);
      const submittedCount = subs?.filter(s => s.status === 'submitted' || s.status === 'final' || s.status === 'reviewed').length || 0;
      const draftCount = subs?.length || 0;

      // Total words and sources
      let totalWords = 0;
      let sourceCount = 0;
      (subs || []).forEach(sub => {
        Object.values(sub.answers || {}).forEach(a => {
          if (a && typeof a === 'string') totalWords += a.trim().split(/\s+/).length;
        });
        sourceCount += (sub.sources || []).length;
      });

      // Check-ins
      const { data: checks } = await supabase.from('checkins').select('checkin_date, needs_help')
        .eq('program_id', programId).eq('user_id', user.id).order('checkin_date', { ascending: false });
      const checkinCount = checks?.length || 0;
      const askedForHelp = checks?.some(c => c.needs_help) || false;

      // Streak
      let streak = 0;
      if (checks?.length) {
        const dates = checks.map(c => c.checkin_date).sort().reverse();
        const today = new Date().toISOString().split('T')[0];
        const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
        if (dates[0] === today || dates[0] === yesterday) {
          streak = 1;
          for (let i = 1; i < dates.length; i++) {
            const prev = new Date(dates[i - 1] + 'T12:00:00');
            const curr = new Date(dates[i] + 'T12:00:00');
            if ((prev - curr) / 86400000 === 1) streak++;
            else break;
          }
        }
      }

      setData({ sectionCount, submittedCount, draftCount, checkinCount, streak, totalWords, sourceCount, askedForHelp });
      setLoading(false);
    };
    fetch();
  }, [programId]);

  if (loading || !data) return null;

  const earned = BADGES.filter(b => b.check(data));
  const locked = BADGES.filter(b => !b.check(data));

  if (compact) {
    // Compact mode — just show earned badges in a row
    if (earned.length === 0) return null;
    return (
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
        {earned.map(b => (
          <span key={b.id} title={`${b.name}: ${b.desc}`}
            style={{ fontSize: '1.1rem', cursor: 'default' }}>{b.icon}</span>
        ))}
      </div>
    );
  }

  return (
    <div>
      <div className="eyebrow" style={{ marginBottom: 12 }}>Achievements · {earned.length}/{BADGES.length}</div>

      {/* Earned */}
      {earned.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 8, marginBottom: 16 }}>
          {earned.map(b => (
            <div key={b.id} className="card" style={{
              textAlign: 'center', padding: '16px 12px',
              border: '1px solid var(--success)', background: 'var(--success-bg)'
            }}>
              <div style={{ fontSize: '1.6rem', marginBottom: 4 }}>{b.icon}</div>
              <div style={{ fontSize: '0.78rem', fontWeight: 500, marginBottom: 2 }}>{b.name}</div>
              <div style={{ fontSize: '0.68rem', color: 'var(--text-mid)', fontWeight: 300 }}>{b.desc}</div>
            </div>
          ))}
        </div>
      )}

      {/* Locked */}
      {locked.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 8 }}>
          {locked.map(b => (
            <div key={b.id} className="card" style={{
              textAlign: 'center', padding: '16px 12px', opacity: 0.4
            }}>
              <div style={{ fontSize: '1.6rem', marginBottom: 4, filter: 'grayscale(1)' }}>{b.icon}</div>
              <div style={{ fontSize: '0.78rem', fontWeight: 500, marginBottom: 2 }}>{b.name}</div>
              <div style={{ fontSize: '0.68rem', color: 'var(--text-mid)', fontWeight: 300 }}>{b.desc}</div>
            </div>
          ))}
        </div>
      )}

      {/* Stats */}
      <div style={{ marginTop: 16, fontSize: '0.78rem', color: 'var(--text-mid)', fontWeight: 300, textAlign: 'center' }}>
        {data.totalWords.toLocaleString()} words written · {data.sourceCount} sources · {data.checkinCount} check-ins
      </div>
    </div>
  );
}
