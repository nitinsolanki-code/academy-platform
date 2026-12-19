import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

// Deterministic recommendation engine (spec section 1.5)
async function getRecommendation(userId) {
  // 1. Check for unfinished session
  const { data: lastMessages } = await supabase
    .from('coaching_messages')
    .select('session_id, session_mode, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(1);

  // 2. Check coaching profile completeness (discovery status)
  const { data: profile } = await supabase
    .from('coaching_profiles')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  // 3. Check discovery completion
  const discoveryComplete = profile?.vision && profile?.values?.length > 0
    && profile?.transformation_objectives?.length > 0;
  const discoverySession = profile?.life_ratings?.discoverySession || 0;

  // 4. Check weekly review status
  const { data: lastReview } = await supabase
    .from('weekly_reviews')
    .select('created_at, week_number')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(1);

  const daysSinceReview = lastReview?.[0]
    ? Math.floor((Date.now() - new Date(lastReview[0].created_at).getTime()) / 86400000)
    : null;

  // 5. Check active commitments
  const { data: activeCommitments } = await supabase
    .from('commitments')
    .select('id, title, due_date, status, learning')
    .eq('user_id', userId)
    .in('status', ['planned', 'in_progress'])
    .order('due_date', { ascending: true })
    .limit(3);

  // 6. Check last approved insight
  const { data: lastInsight } = await supabase
    .from('coaching_messages')
    .select('content, created_at, session_mode')
    .eq('user_id', userId)
    .eq('role', 'assistant')
    .order('created_at', { ascending: false })
    .limit(1);

  // 7. Get current module
  const currentWeek = lastReview?.[0]?.week_number
    ? lastReview[0].week_number + 1
    : 1;
  const { data: currentModule } = await supabase
    .from('coaching_modules')
    .select('*')
    .eq('week_number', Math.min(currentWeek, 12))
    .maybeSingle();

  // --- PRIORITY RULES ---

  // No profile at all → first discovery
  if (!profile) {
    return {
      type: 'discovery',
      session: 1,
      title: "Let's begin your transformation",
      subtitle: 'Discovery session 1 of 6 — Understanding you',
      context: "You've spent time learning personal development. We'll start by understanding what you want to change and where the gap between your abilities and your actions may be.",
      opening: 'If 2027 was genuinely different, what would you be doing or experiencing differently — not just what would you own or earn?',
      duration: '25 minutes',
      shortDuration: '5 minutes',
    };
  }

  // Discovery incomplete → next discovery milestone
  if (!discoveryComplete && discoverySession < 6) {
    const nextSession = discoverySession + 1;
    const discoveryTitles = [
      '', 'Understanding you', 'Identity and self-image', 'Potential and internal interference',
      'Success and failure', 'Personal power and action', 'Your transformation strategy'
    ];
    const discoveryOpenings = [
      '',
      'If 2027 was genuinely different, what would you be doing or experiencing differently — not just what would you own or earn?',
      'You described wanting to feel powerful and confident. What would a genuinely confident version of you do differently in an ordinary business or social situation?',
      'You mentioned that you sometimes beat yourself in tennis more than the opponent beats you. Can you walk me through a specific moment where that happened?',
      'When an opportunity doesn\'t work out, what do you tend to conclude about the decision, and what do you conclude about yourself?',
      'What meaningful action are you not taking right now, where the barrier might be uncertainty rather than lack of ability or resources?',
      'Based on our conversations, here are the areas you said you want to develop. Which feels most consequential now, and what have I misunderstood?',
    ];
    return {
      type: 'discovery',
      session: nextSession,
      title: discoveryTitles[nextSession] || 'Discovery',
      subtitle: `Discovery session ${nextSession} of 6`,
      context: null,
      opening: discoveryOpenings[nextSession],
      duration: '25 minutes',
      shortDuration: '5 minutes',
    };
  }

  // Weekly review due (7+ days since last)
  if (daysSinceReview === null || daysSinceReview >= 7) {
    return {
      type: 'weekly_review',
      title: 'Weekly review',
      subtitle: `Week ${currentWeek}`,
      context: 'Time to reflect on your week — what worked, what was difficult, and what patterns appeared.',
      opening: 'What did you do this week that you respect yourself for, regardless of outcome?',
      duration: '30 minutes',
      shortDuration: '10 minutes',
    };
  }

  // Active experiment due or not yet discussed
  const dueCommitment = activeCommitments?.find(c => {
    if (!c.due_date) return !c.learning;
    return new Date(c.due_date) <= new Date() && !c.learning;
  });
  if (dueCommitment) {
    return {
      type: 'follow_up',
      title: 'Follow up on your experiment',
      subtitle: currentModule?.title || `Week ${currentWeek}`,
      context: `Last time, you agreed to: "${dueCommitment.title}". Let's discuss what happened.`,
      opening: `How did it go with ${dueCommitment.title.toLowerCase()}? What did you notice?`,
      duration: '10 minutes',
      shortDuration: '5 minutes',
      commitmentId: dueCommitment.id,
    };
  }

  // Current module daily practice
  if (currentModule) {
    const dayOfWeek = new Date().getDay();
    const cardIndex = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    const dailyCards = currentModule.daily_cards || [];
    const todayCard = dailyCards[cardIndex] || dailyCards[0] || null;

    return {
      type: 'module',
      title: currentModule.title,
      subtitle: `Week ${currentWeek} · ${currentModule.objectives?.join(', ') || ''}`,
      context: todayCard,
      opening: todayCard
        ? `Today's focus: ${todayCard}. What situation would be a good place to practice this?`
        : `This week is about ${currentModule.title.toLowerCase()}. What's on your mind?`,
      duration: '10 minutes',
      shortDuration: '5 minutes',
      reinforce: currentModule.reinforce_message,
    };
  }

  // Fallback
  return {
    type: 'open',
    title: 'Your coaching session',
    subtitle: 'Open conversation',
    context: null,
    opening: 'What is one situation where you would like to show up differently today?',
    duration: '10 minutes',
    shortDuration: '5 minutes',
  };
}

export default function CoachingToday() {
  const navigate = useNavigate();
  const { profile } = useUser();
  const [rec, setRec] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeCommitment, setActiveCommitment] = useState(null);

  useEffect(() => {
    const load = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const recommendation = await getRecommendation(user.id);
      setRec(recommendation);

      // Get one active commitment for the "next move" block
      const { data: commits } = await supabase
        .from('commitments')
        .select('id, title, status, due_date')
        .eq('user_id', user.id)
        .in('status', ['planned', 'in_progress'])
        .order('created_at', { ascending: false })
        .limit(1);
      if (commits?.length) setActiveCommitment(commits[0]);

      setLoading(false);
    };
    load();
  }, []);

  const startSession = (duration) => {
    const params = new URLSearchParams({
      type: rec.type,
      opening: rec.opening || '',
      title: rec.title || '',
      duration: duration || 'standard',
    });
    if (rec.session) params.set('discovery', rec.session);
    if (rec.commitmentId) params.set('commitmentId', rec.commitmentId);
    navigate(`/coaching/chat?${params.toString()}`);
  };

  if (loading) {
    return <Layout userName={profile?.display_name}><div className="loading"><div className="loading-spinner" /></div></Layout>;
  }

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = profile?.display_name?.split(' ')[0] || 'there';

  return (
    <Layout userName={profile?.display_name} backTo="/" backLabel="Home">
      {/* Greeting */}
      <h1 style={{
        fontFamily: 'var(--font-serif)', fontWeight: 300, fontSize: '1.8rem',
        margin: '0 0 32px', color: 'var(--text)'
      }}>
        {greeting}, <em>{firstName}.</em>
      </h1>

      {/* Recommended session */}
      <div style={{
        background: 'var(--text)', color: 'var(--bg)',
        padding: '32px', borderRadius: 12, marginBottom: 24,
      }}>
        {rec.subtitle && (
          <div style={{
            fontSize: '0.65rem', fontWeight: 600, letterSpacing: '2px',
            textTransform: 'uppercase', opacity: 0.5, marginBottom: 12,
          }}>
            {rec.subtitle}
          </div>
        )}
        <h2 style={{
          fontFamily: 'var(--font-serif)', fontWeight: 300, fontSize: '1.5rem',
          margin: '0 0 12px', color: 'var(--bg)',
        }}>
          {rec.title}
        </h2>

        {rec.context && (
          <p style={{
            fontSize: '0.88rem', fontWeight: 300, lineHeight: 1.6,
            opacity: 0.7, margin: '0 0 20px',
          }}>
            {rec.context}
          </p>
        )}

        <p style={{
          fontSize: '0.95rem', fontWeight: 300, lineHeight: 1.6,
          margin: '0 0 24px', fontStyle: 'italic',
        }}>
          "{rec.opening}"
        </p>

        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <button onClick={() => startSession('standard')} style={{
            padding: '14px 28px', fontSize: '0.75rem', fontWeight: 500,
            letterSpacing: '2px', textTransform: 'uppercase',
            background: 'var(--bg)', color: 'var(--text)',
            border: 'none', cursor: 'pointer', borderRadius: 4,
          }}>
            Begin · {rec.duration}
          </button>
          <button onClick={() => startSession('short')} style={{
            padding: '14px 28px', fontSize: '0.75rem', fontWeight: 500,
            letterSpacing: '2px', textTransform: 'uppercase',
            background: 'transparent', color: 'var(--bg)',
            border: '1px solid rgba(252,250,247,0.3)', cursor: 'pointer', borderRadius: 4,
          }}>
            I have {rec.shortDuration}
          </button>
        </div>
      </div>

      {/* Active commitment / next move */}
      {activeCommitment && (
        <div style={{
          padding: '16px 20px', border: '1px solid var(--border)',
          borderRadius: 8, marginBottom: 16,
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        }}>
          <div>
            <div style={{ fontSize: '0.65rem', fontWeight: 600, letterSpacing: '1.5px', textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 4 }}>
              Your next move
            </div>
            <div style={{ fontSize: '0.9rem', fontWeight: 400 }}>{activeCommitment.title}</div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn-secondary" style={{ fontSize: '0.65rem', padding: '6px 12px' }}
              onClick={() => startSession('short')}>
              Discuss
            </button>
            <button className="btn-secondary" style={{ fontSize: '0.65rem', padding: '6px 12px' }}
              onClick={async () => {
                await supabase.from('commitments').update({ status: 'completed' }).eq('id', activeCommitment.id);
                setActiveCommitment(null);
              }}>
              Done
            </button>
          </div>
        </div>
      )}

      {/* Secondary actions */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 32 }}>
        <button className="btn-secondary" style={{ flex: 1, fontSize: '0.72rem', padding: '12px' }}
          onClick={() => navigate('/coaching/chat?type=open&opening=What+is+on+your+mind?')}>
          Talk about something else
        </button>
        <button className="btn-secondary" style={{ flex: 1, fontSize: '0.72rem', padding: '12px' }}
          onClick={() => {}}>
          Pause for today
        </button>
      </div>

      {/* Discreet records link */}
      <div style={{ textAlign: 'center', paddingTop: 16, borderTop: '1px solid var(--border)' }}>
        <div style={{ fontSize: '0.72rem', color: 'var(--text-mid)' }}>
          <span style={{ cursor: 'pointer' }} onClick={() => navigate('/coaching/profile')}>My coaching records</span>
          {' · '}
          <span style={{ cursor: 'pointer' }} onClick={() => navigate('/coaching/beliefs')}>Beliefs</span>
          {' · '}
          <span style={{ cursor: 'pointer' }} onClick={() => navigate('/coaching/commitments')}>Commitments</span>
          {' · '}
          <span style={{ cursor: 'pointer' }} onClick={() => navigate('/coaching/journal')}>Journal</span>
        </div>
        <div style={{ fontSize: '0.65rem', color: 'var(--text-light)', marginTop: 8 }}>
          Your coach is AI. You decide what to explore and what is remembered. This is not therapy.
        </div>
      </div>
    </Layout>
  );
}
