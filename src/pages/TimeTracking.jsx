import { useParams } from 'react-router-dom';
import { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import LoadingSkeleton from '../components/LoadingSkeleton';
import EmptyState from '../components/EmptyState';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

export default function TimeTracking() {
  const { programId } = useParams();
  const { profile } = useUser();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const { data: checks } = await supabase.from('checkins').select('*')
        .eq('program_id', programId).eq('user_id', profile?.id)
        .not('accomplished', 'like', '[GOAL]%')
        .not('accomplished', 'like', '[JOURNAL]%')
        .order('checkin_date', { ascending: true });

      if (!checks || checks.length === 0) {
        setData({ total: 0, days: [], avg: 0 });
        setLoading(false);
        return;
      }

      // Parse time_spent values (assume format like "30 minutes", "1 hour", "1.5 hours", or just a number)
      const parseTime = (val) => {
        if (!val) return 0;
        const num = parseFloat(val);
        if (isNaN(num)) return 0;
        if (val.includes('hour')) return num * 60;
        return num; // assume minutes
      };

      const days = checks.map(c => ({
        date: c.checkin_date,
        minutes: parseTime(c.time_spent),
        label: new Date(c.checkin_date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
      }));

      const total = days.reduce((s, d) => s + d.minutes, 0);
      const avg = days.length > 0 ? Math.round(total / days.length) : 0;
      const maxMin = Math.max(...days.map(d => d.minutes), 1);

      setData({ total, days, avg, maxMin });
      setLoading(false);
    };
    if (profile?.id) fetch();
  }, [programId, profile?.id]);

  if (loading) {
    return <Layout userName={profile?.display_name}><LoadingSkeleton type="list" /></Layout>;
  }

  const formatTime = (mins) => {
    if (mins < 60) return mins + ' min';
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return h + 'h ' + (m > 0 ? m + 'm' : '');
  };

  return (
    <Layout userName={profile?.display_name} backTo={'/dashboard/' + programId} backLabel="Dashboard">
      <h1 className="page-title" style={{ fontSize: '1.6rem' }}>Time tracking</h1>
      <p className="page-subtitle" style={{ marginBottom: 24 }}>
        How much time you have invested in learning.
      </p>

      {/* Summary stats */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginBottom: 24 }}>
        <div className="card" style={{ textAlign: 'center', padding: 16 }}>
          <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.6rem', fontWeight: 300 }}>
            {formatTime(data.total)}
          </div>
          <div style={{ fontSize: '0.65rem', fontWeight: 500, letterSpacing: 1, textTransform: 'uppercase', color: 'var(--text-mid)' }}>
            Total
          </div>
        </div>
        <div className="card" style={{ textAlign: 'center', padding: 16 }}>
          <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.6rem', fontWeight: 300 }}>
            {formatTime(data.avg)}
          </div>
          <div style={{ fontSize: '0.65rem', fontWeight: 500, letterSpacing: 1, textTransform: 'uppercase', color: 'var(--text-mid)' }}>
            Daily avg
          </div>
        </div>
        <div className="card" style={{ textAlign: 'center', padding: 16 }}>
          <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.6rem', fontWeight: 300 }}>
            {data.days.length}
          </div>
          <div style={{ fontSize: '0.65rem', fontWeight: 500, letterSpacing: 1, textTransform: 'uppercase', color: 'var(--text-mid)' }}>
            Days logged
          </div>
        </div>
      </div>

      {/* Daily bar chart */}
      {data.days.length > 0 ? (
        <div className="card">
          <div className="eyebrow" style={{ marginBottom: 16 }}>Daily breakdown</div>
          {data.days.map(d => (
            <div key={d.date} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 6 }}>
              <div style={{ width: 80, fontSize: '0.72rem', fontWeight: 300, color: 'var(--text-mid)', flexShrink: 0 }}>
                {d.label}
              </div>
              <div style={{ flex: 1, background: 'var(--accent)', height: 16, borderRadius: 2, overflow: 'hidden' }}>
                <div style={{
                  width: (d.minutes / data.maxMin * 100) + '%', height: '100%',
                  background: 'var(--text)', transition: 'width 0.5s ease',
                  minWidth: d.minutes > 0 ? 2 : 0,
                }} />
              </div>
              <div style={{ width: 50, textAlign: 'right', fontSize: '0.72rem', fontWeight: 300, flexShrink: 0 }}>
                {formatTime(d.minutes)}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="card" style={{ textAlign: 'center', padding: '40px 24px' }}>
          <p style={{ color: 'var(--text-mid)', fontWeight: 300 }}>
            No time logged yet. Complete your daily check-ins to track time.
          </p>
        </div>
      )}
    </Layout>
  );
}
