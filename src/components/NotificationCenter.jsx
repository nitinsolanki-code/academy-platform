import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../services/supabase';

// Generates notifications from actual data — no separate notifications table needed
export default function NotificationCenter({ programId }) {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const notifs = [];

      // Check for new feedback on my submissions
      const { data: feedback } = await supabase
        .from('feedback')
        .select('*, section:section_id(title, program_id), evaluator:evaluator_id(display_name)')
        .eq('student_id', user.id)
        .order('created_at', { ascending: false })
        .limit(10);

      (feedback || []).forEach(fb => {
        if (!fb.section) return;
        const age = (Date.now() - new Date(fb.created_at).getTime()) / 3600000;
        if (age > 72) return; // Only show last 3 days
        const isAi = fb.feedback_type === 'ai';
        notifs.push({
          id: fb.id,
          icon: isAi ? '🤖' : '💬',
          title: isAi ? 'AI Coach feedback' : `${fb.evaluator?.display_name?.split(' ')[0] || 'Parent'} left feedback`,
          detail: `on "${fb.section.title}"`,
          time: fb.created_at,
          link: `/program/${fb.section.program_id}/section/${fb.section_id}`,
          type: 'feedback'
        });
      });

      // Check for sections approaching deadline
      if (programId) {
        const { data: secs } = await supabase
          .from('sections').select('id, title, target_date')
          .eq('program_id', programId);
        const { data: subs } = await supabase
          .from('submissions').select('section_id, status')
          .eq('program_id', programId).eq('user_id', user.id);

        (secs || []).forEach(sec => {
          if (!sec.target_date) return;
          const sub = subs?.find(s => s.section_id === sec.id);
          if (sub?.status === 'submitted' || sub?.status === 'final') return;
          const daysLeft = Math.ceil((new Date(sec.target_date + 'T23:59:59') - Date.now()) / 86400000);
          if (daysLeft <= 1 && daysLeft >= 0) {
            notifs.push({
              id: `due-${sec.id}`,
              icon: '⏰',
              title: `"${sec.title}" is due ${daysLeft === 0 ? 'today' : 'tomorrow'}`,
              detail: sub ? 'You have a draft — finish and submit' : 'Not started yet',
              time: new Date().toISOString(),
              link: `/program/${programId}/section/${sec.id}`,
              type: 'deadline'
            });
          }
        });
      }

      // Check for unearned achievements that are close
      const { data: checks } = await supabase
        .from('checkins').select('checkin_date')
        .eq('user_id', user.id).limit(1);
      if (!checks?.length) {
        notifs.push({
          id: 'first-checkin',
          icon: '📋',
          title: 'Complete your first check-in',
          detail: 'Takes 2 minutes — earn the First Check-in badge',
          time: new Date().toISOString(),
          link: programId ? `/program/${programId}/checkin` : '/',
          type: 'nudge'
        });
      }

      notifs.sort((a, b) => new Date(b.time) - new Date(a.time));
      setNotifications(notifs);
      setLoading(false);
    };
    fetch();
  }, [programId]);

  const unread = notifications.length;
  const timeAgo = (t) => {
    const h = Math.floor((Date.now() - new Date(t).getTime()) / 3600000);
    if (h < 1) return 'Just now';
    if (h < 24) return `${h}h ago`;
    return `${Math.floor(h / 24)}d ago`;
  };

  return (
    <div style={{ position: 'relative' }}>
      <button onClick={() => setOpen(!open)} style={{
        background: 'none', border: 'none', cursor: 'pointer', padding: '4px 8px',
        fontSize: '1rem', position: 'relative'
      }}>
        🔔
        {unread > 0 && (
          <span style={{
            position: 'absolute', top: 0, right: 2, width: 14, height: 14,
            background: 'var(--error)', borderRadius: '50%', fontSize: '0.55rem',
            color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontWeight: 600
          }}>{unread > 9 ? '9+' : unread}</span>
        )}
      </button>

      {open && (
        <>
          <div onClick={() => setOpen(false)} style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 99
          }} />
          <div style={{
            position: 'absolute', right: 0, top: '100%', marginTop: 8, width: 320,
            background: 'var(--bg)', border: '1px solid var(--border)',
            boxShadow: 'var(--shadow-lg)', zIndex: 100, maxHeight: 400, overflowY: 'auto'
          }}>
            <div style={{
              padding: '12px 16px', borderBottom: '1px solid var(--border)',
              fontSize: '0.72rem', fontWeight: 500, letterSpacing: 1.5, textTransform: 'uppercase',
              color: 'var(--text-mid)'
            }}>
              Notifications
            </div>
            {notifications.length === 0 && (
              <div style={{ padding: '24px 16px', textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-mid)', fontWeight: 300 }}>
                All caught up!
              </div>
            )}
            {notifications.map(n => (
              <div key={n.id} onClick={() => { navigate(n.link); setOpen(false); }}
                style={{
                  padding: '12px 16px', borderBottom: '1px solid var(--border)',
                  cursor: 'pointer', display: 'flex', gap: 10, alignItems: 'flex-start',
                  transition: 'background 0.15s'
                }}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-card)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                <span style={{ fontSize: '1.1rem', flexShrink: 0, marginTop: 2 }}>{n.icon}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '0.82rem', fontWeight: 400, marginBottom: 2 }}>{n.title}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-mid)', fontWeight: 300 }}>{n.detail}</div>
                </div>
                <span style={{ fontSize: '0.68rem', color: 'var(--text-light)', flexShrink: 0, whiteSpace: 'nowrap' }}>
                  {timeAgo(n.time)}
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
