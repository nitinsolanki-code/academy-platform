import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

// Deterministic recommendation engine (spec section 1.5)
async function getRecommendation(userId, programSlug = 'personal-mastery') {
  // 1. Check for unfinished session
  const { data: lastMessages } = await supabase
    .from('coaching_messages')
    .select('session_id, session_mode, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(1);

  // 2. Check discovery progress from coaching_progress (authoritative source)
  const { data: progress } = await supabase
    .from('coaching_progress')
    .select('discovery_completed, discovery_sessions_done')
    .eq('user_id', userId)
    .eq('program_slug', programSlug)
    .maybeSingle();

  // 3. Check discovery completion
  const discoverySession = progress?.discovery_completed || 0;
  const discoveryComplete = discoverySession >= 6;

  // 4. Check weekly review status
  const { data: lastReview } = await supabase
    .from('weekly_reviews')
    .select('created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(1);

  const daysSinceReview = lastReview?.[0]
    ? Math.floor((Date.now() - new Date(lastReview[0].created_at).getTime()) / 86400000)
    : null;

  // 5. Check active commitments
  const { data: activeCommitments } = await supabase
    .from('commitments')
    .select('*')
    .eq('user_id', userId)
    .in('status', ['planned', 'in_progress'])
    .order('due_date', { ascending: true });

  // 6. Get current module from progress tracking
  const currentWeek = progress?.current_week || 1;
  const { data: currentModule } = await supabase
    .from('coaching_modules')
    .select('*')
    .or(`user_id.is.null,user_id.eq.${userId}`)
    .eq('program_slug', programSlug)
    .eq('week_number', Math.max(1, Math.min(12, currentWeek)))
    .maybeSingle();

  // Check for recent completed discovery sessions to build continuity
  // WS2: Filter out test sessions and failed sessions to prevent memory contamination
  const { data: recentSessions } = await supabase
    .from('coaching_sessions')
    .select('summary, focus, coaching_context, session_status, discovery_insight, commitment_made, quality_notes')
    .eq('user_id', userId)
    .neq('session_status', 'test')
    .order('session_date', { ascending: false })
    .limit(5);

  // Get last session with a usable continuity insight
  const isGenericOpening = (s) => {
    if (!s) return true;
    const lower = s.toLowerCase();
    // Generic opening questions that aren't real insights
    if (lower.includes("what's on your mind") || lower.includes("what are you bringing into this session")) return true;
    if (lower.includes("let me start fresh") || lower.includes("i'd like to continue from there")) return true;
    if (lower.includes("what has come up for you since")) return true;
    if (lower.includes("what would you be doing or experiencing differently")) return true;
    return false;
  };

  const isUsableSummary = (s) => {
    if (!s) return false;
    const lower = s.toLowerCase();
    // WS2: Filter out error text, AI self-commentary, and system artifacts
    if (lower.includes('system artifact') || lower.includes('session template') || lower.includes('opening message appears')) return false;
    if (lower.includes('let me stop there') || lower.includes('i notice the opening')) return false;
    if (lower.includes('error') && lower.includes('session')) return false;
    if (lower.includes('failed to') || lower.includes('connection error') || lower.includes('api error')) return false;
    if (lower.includes('the above message') || lower.includes('the previous message')) return false;
    if (lower.includes('i detect') || lower.includes('i see that this')) return false;
    if (s.length < 30) return false;
    if (isGenericOpening(s)) return false;
    return true;
  };

  // Extract meaningful insight from quality_notes (grader observations)
  const extractGraderInsight = (qualityNotes) => {
    if (!qualityNotes) return null;
    try {
      const notes = typeof qualityNotes === 'string' ? JSON.parse(qualityNotes) : qualityNotes;
      // Try each grader for observations
      for (const grader of [notes.claude, notes.gpt, notes.gemini]) {
        if (!grader) continue;
        // Session effectiveness observations
        const seObs = grader.session_effectiveness?.observations;
        if (seObs && seObs.length > 30 && !isGenericOpening(seObs)) return seObs;
        // Coach excellence strengths
        const strengths = grader.coach_excellence?.strengths || grader.strengths;
        if (Array.isArray(strengths) && strengths.length > 0) {
          const s = typeof strengths[0] === 'string' ? strengths[0] : strengths[0]?.description || strengths[0]?.text;
          if (s && s.length > 20) return s;
        }
        // Participant engagement observations
        const peObs = grader.participant_engagement?.observations;
        if (peObs && peObs.length > 30 && !isGenericOpening(peObs)) return peObs;
      }
    } catch (e) { /* graceful fallback */ }
    return null;
  };

  // Priority: discovery_insight (if real text) → summary (if real) → grader observation
  // WS2: Skip sessions marked as errors or with zero-duration failed starts
  let bestInsight = null;
  let lastCommitment = null;
  for (const session of (recentSessions || [])) {
    if (bestInsight) break;
    // Skip failed/error sessions
    if (session.session_status === 'error' || session.session_status === 'failed') continue;
    if (session.coaching_context?.duration === 0 && !session.summary) continue;
    // Try discovery_insight first (skip JSON blobs)
    if (session.discovery_insight && typeof session.discovery_insight === 'string' && session.discovery_insight.length > 20 && !session.discovery_insight.startsWith('{')) {
      bestInsight = session.discovery_insight;
      lastCommitment = session.commitment_made;
      break;
    }
    // Try summary
    if (isUsableSummary(session.summary)) {
      bestInsight = session.summary;
      lastCommitment = session.commitment_made;
      break;
    }
    // Try grader observations
    const graderInsight = extractGraderInsight(session.quality_notes);
    if (graderInsight) {
      bestInsight = graderInsight;
      lastCommitment = session.commitment_made;
      break;
    }
  }

  // Build continuity context (clean markdown before using)
  const cleanedSummary = bestInsight ? cleanSummary(bestInsight) : '';
  let continuityContext = '';
  if (cleanedSummary) {
    continuityContext = cleanedSummary;
    if (lastCommitment) continuityContext += `\n\nYou committed to: ${lastCommitment}`;
  }

  // Build a continuation opening that references what was discussed
  const continuationOpening = cleanedSummary
    ? `Last time, we explored some important themes. ${cleanedSummary.split('.').filter(s => s.trim().length > 10).slice(0, 2).join('.')}. What's on your mind today? What are you bringing into this session?`
    : 'If 2027 was genuinely different, what would you be doing or experiencing differently — not just what would you own or earn?';

  // Priority 1: First-time user with NO sessions at all → Discovery Session 1
  if (!recentSessions?.length && !profile && discoverySession === 0) {
    return {
      type: 'discovery',
      session: 1,
      title: "Let's begin your transformation",
      subtitle: 'Discovery session 1 of 6 — Understanding you',
      context: "You've spent time learning personal development. We'll start by understanding what you want to change and where the gap between your abilities and your actions may be.",
      opening: 'If 2027 was genuinely different, what would you be doing or experiencing differently — not just what would you own or earn?',
      duration: '25 minutes',
      shortDuration: '5 minutes',
      isNew: true,
    };
  }

  // Priority 1b: Has sessions but discovery not complete → Continue discovery
  // Use ONLY discoverySession from coaching_profiles as the authoritative counter
  if (discoverySession < 6) {
    const nextSession = Math.min(6, discoverySession + 1);
    const currentDiscovery = discoverySession === 0 ? 1 : nextSession;

    const discoveryTitles = {
      1: 'Understanding you',
      2: 'Identity and self-image',
      3: 'Internal interference',
      4: 'Success and failure',
      5: 'Personal power',
      6: 'Transformation strategy',
    };

    return {
      type: 'discovery',
      session: currentDiscovery,
      title: discoveryTitles[currentDiscovery] || 'Discovery',
      subtitle: `Discovery session ${currentDiscovery} of 6`,
      context: continuityContext || null,
      opening: continuationOpening,
      duration: '25 minutes',
      shortDuration: '5 minutes',
      isContinuation: !!bestInsight,
      continuityContext,
    };
  }




  // Priority 2: Discovery complete but program not activated → Integration session
  // Check if program has been activated (meaning integration was done)
  const { data: progActivation } = await supabase
    .from('coaching_progress')
    .select('program_activated_at')
    .eq('user_id', userId)
    .eq('program_slug', programSlug)
    .maybeSingle();
  
  if (discoveryComplete && !progActivation?.program_activated_at) {
    return {
      type: 'integration',
      title: 'Discovery Integration',
      subtitle: 'Bridge to your development journey',
      context: continuityContext || "You\'ve completed all 6 Discovery sessions. Before beginning structured development, let\'s review what the Academy has learned about you, validate the most important insights, and establish your transformation priorities for 2027.",
      opening: "You\'ve been through six Discovery sessions. Before we begin your structured development, I want to make sure I truly understand who you are and who you want to become. Let\'s start with what the Academy has learned — and I want you to be direct about what it got right and what it missed.",
      duration: '45 minutes',
      shortDuration: '15 minutes',
      isContinuation: !!bestInsight,
      continuityContext,
    };
  }

  // Weekly review due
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

  // Active experiment due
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

// Strip raw markdown artifacts from AI-generated summaries
const cleanSummary = (text) => {
  if (!text) return '';
  let cleaned = text
    .replace(/\*\*/g, '')                    // bold markers
    .replace(/^---+$/gm, '')                 // horizontal rules
    .replace(/^#+\s/gm, '')                  // heading markers
    .replace(/^- /gm, '• ')                  // list markers
    .replace(/^>\s?/gm, '')                  // blockquotes
    .replace(/`([^`]+)`/g, '$1')             // inline code
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1') // markdown links
    .replace(/^(Here'?s?\s+(?:the\s+|a\s+|your\s+)?(?:summary|records?|notes?|key\s+themes?).*?:?\s*)/gim, '') // "Here's the summary:" prefixes
    .replace(/^(This session|In this session|During this session|During today'?s?\s+session).*?:\s*/gim, '') // "This session..." prefixes
    .replace(/^(Here are|Here is).*?:\s*/gim, '') // "Here are the..." prefixes
    .replace(/^(I'?d?\s+suggest|I would suggest|Records?\s+I'?d?\s+suggest).*?:\s*/gim, '') // "Records I'd suggest saving:" prefixes
    .replace(/^(Let me stop (?:there|here)|That opening message|(?:This|That) (?:appears|seems) to be a? ?system (?:artifact|template|message)).*$/gim, '') // system template artifacts
    .replace(/^(The (?:above|previous|opening) (?:message|text|content)).*$/gim, '') // "The above message..." prefixes
    .replace(/^(I (?:notice|see|detect) (?:that )?(?:this|the) (?:is|was|appears)).*$/gim, '') // AI self-commentary
    .replace(/\n{3,}/g, '\n\n')              // excessive newlines
    .trim();

  // Deduplication: if same text block appears twice, keep only the first
  if (cleaned.length > 60) {
    const half = Math.floor(cleaned.length / 2);
    const firstHalf = cleaned.substring(0, half).trim();
    const secondHalf = cleaned.substring(half).trim();
    // Check if the second half starts the same way as the first
    if (firstHalf.length > 30 && secondHalf.startsWith(firstHalf.substring(0, 30))) {
      cleaned = firstHalf;
    }
    // Also check for sentence-level duplication
    const sentences = cleaned.split(/(?<=[.!?])\s+/).filter(s => s.trim().length > 10);
    if (sentences.length > 2) {
      const seen = new Set();
      const unique = [];
      for (const s of sentences) {
        const normalized = s.trim().toLowerCase().replace(/\s+/g, ' ');
        if (!seen.has(normalized)) {
          seen.add(normalized);
          unique.push(s.trim());
        }
      }
      if (unique.length < sentences.length) {
        cleaned = unique.join(' ');
      }
    }
  }

  // Strip mid-sentence leading fragments
  cleaned = cleaned.replace(/^\s*(and|but|or|that|which|where|when|so|then|also|however|moreover|furthermore|additionally)\s+/i, '');
  // If starts with lowercase (mid-sentence fragment), capitalize it
  if (cleaned.length > 0 && /^[a-z]/.test(cleaned)) {
    cleaned = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  }

  // If cleaned text is empty or very short (just noise was removed), return a fallback
  if (cleaned.length < 20) return 'Continue from where you left off.';
  return cleaned;
};

export default function CoachingToday() {
  const navigate = useNavigate();
  const { profile } = useUser();
  const [rec, setRec] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeCommitment, setActiveCommitment] = useState(null);
  const [stats, setStats] = useState({ totalSessions: 0, thisWeek: 0, totalMinutes: 0, streak: 0 });
  const [showModeSelect, setShowModeSelect] = useState(false);
  const [pendingDuration, setPendingDuration] = useState(null);
  const [activeCoach, setActiveCoach] = useState(null);
  const [activeSlugState, setActiveSlugState] = useState('personal-mastery');
  const [pendingInsights, setPendingInsights] = useState(0);

  useEffect(() => {
    const load = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      // Determine active program slug — don't hardcode
      const { data: activeProg } = await supabase
        .from('coaching_programs')
        .select('slug')
        .eq('user_id', user.id)
        .eq('status', 'active')
        .limit(1)
        .maybeSingle();
      const activeSlug = activeProg?.slug || 'personal-mastery';
      setActiveSlugState(activeSlug);

      const recommendation = await getRecommendation(user.id, activeSlug);
      // Enrich recommendation with curriculum context
      const { data: currProgress } = await supabase
        .from('coaching_progress')
        .select('current_week, discovery_completed, program_activated_at')
        .eq('user_id', user.id)
        .eq('program_slug', activeSlug)
        .maybeSingle();
      const currWeek = currProgress?.current_week || 1;
      const discComplete = currProgress?.discovery_completed || 0;
      const phase = discComplete < 6 ? 'discovery' : !currProgress?.program_activated_at ? 'integration' : currWeek > 12 ? 'continuous' : currWeek === 12 ? 'completion' : 'development';
      const { data: currModule } = await supabase
        .from('coaching_modules')
        .select('week_number, title, subtitle, objectives, daily_cards')
        .or(`user_id.is.null,user_id.eq.${user.id}`)
        .eq('program_slug', activeSlug)
        .eq('week_number', Math.max(1, Math.min(12, currWeek)))
        .maybeSingle();
      const dayIdx = (new Date().getDay() + 6) % 7;
      const dailyCard = currModule?.daily_cards?.[dayIdx] || null;
      recommendation.currentModule = currModule;
      recommendation.programPhase = phase;
      recommendation.dailyCard = dailyCard;
      setRec(recommendation);

      // Check for pending memory insights awaiting review (exclude rejected)
      const { count: pending } = await supabase
        .from('coaching_operating_model')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('approved', false)
        .neq('classification', 'rejected_hypothesis');
      setPendingInsights(pending || 0);

      // Load active coach from DB
      const { data: activeProgram } = await supabase
        .from('coaching_programs')
        .select('coach_name, coach_personality, coach_style, coach_intensity, name')
        .eq('user_id', user.id)
        .eq('status', 'active')
        .limit(1)
        .maybeSingle();
      if (activeProgram) setActiveCoach(activeProgram);

      const { data: commits } = await supabase
        .from('commitments')
        .select('id, title, status, due_date')
        .eq('user_id', user.id)
        .in('status', ['planned', 'in_progress'])
        .order('created_at', { ascending: false })
        .limit(1);
      if (commits?.length) setActiveCommitment(commits[0]);

      // Load coaching stats — exclude test/system sessions using same logic as Session History
      const { data: allSessions } = await supabase
        .from('coaching_sessions').select('id, session_date, coaching_context, session_status, session_category, summary, quality_rating')
        .eq('user_id', user.id)
        .order('session_date', { ascending: false });
      if (allSessions) {
        const isTestSession = (s) => {
          if (s.session_category === 'system_evaluation') return true;
          if (s.session_status === 'test' || s.session_status === 'system' || s.session_status === 'cancelled') return true;
          const ctx = s.coaching_context;
          const dur = ctx && typeof ctx === 'object' ? ctx.duration : null;
          if (dur === 0 && !s.summary) return true;
          if (!s.quality_rating && !s.summary && dur != null) return true;
          return false;
        };
        const realSessions = allSessions.filter(s => !isTestSession(s));
        const now = new Date();
        const weekAgo = new Date(now.getTime() - 7 * 86400000);
        const thisWeek = realSessions.filter(s => new Date(s.session_date) > weekAgo).length;
        let totalMins = 0;
        realSessions.forEach(s => {
          const ctx = s.coaching_context;
          if (ctx && typeof ctx === 'object' && ctx.duration) totalMins += Math.round(ctx.duration / 60);
        });
        setStats({ totalSessions: realSessions.length, thisWeek, totalMinutes: totalMins, streak: 0 });
      }

      setLoading(false);
    };
    load();
  }, []);

  const buildParams = (duration) => {
    const params = new URLSearchParams({
      type: rec.type,
      opening: rec.opening || '',
      title: rec.title || '',
      duration: duration || 'standard',
      program: activeSlugState,
    });
    if (rec.session) params.set('discovery', rec.session);
    if (rec.commitmentId) params.set('commitmentId', rec.commitmentId);
    return params;
  };

  const startSession = (duration, mode) => {
    const params = buildParams(duration);
    if (mode === 'text') {
      navigate(`/coaching/chat?${params.toString()}`);
    } else {
      params.set('provider', mode); // 'openai' or 'elevenlabs'
      navigate(`/coaching/voice?${params.toString()}`);
    }
  };

  const handleBegin = (duration) => {
    setPendingDuration(duration);
    setShowModeSelect(true);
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
        margin: '0 0 12px', color: 'var(--text)'
      }}>
        {greeting}, <em>{firstName}.</em>
      </h1>

      {/* Last session reflection — a brief thread of continuity */}
      {rec?.continuityContext && (
        <p style={{
          fontSize: '0.88rem', fontWeight: 300, lineHeight: 1.7,
          color: 'var(--text-mid)', margin: '0 0 28px', maxWidth: 540,
          fontStyle: 'italic',
        }}>
          Last session: {cleanSummary(rec.continuityContext).split('.').filter(s => s.trim().length > 10).slice(0, 1).join('.')}.
        </p>
      )}

      {/* Pending insights banner */}
      {pendingInsights > 0 && (
        <div
          onClick={() => navigate('/coaching/memory-review')}
          style={{
            padding: '14px 16px', marginBottom: 24, borderRadius: 8,
            background: 'linear-gradient(135deg, #f8f6f3 0%, #f0ede8 100%)',
            border: '1px solid var(--border)',
            cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 14,
          }}
        >
          <div style={{
            width: 36, height: 36, borderRadius: '50%', display: 'flex',
            alignItems: 'center', justifyContent: 'center',
            background: '#1a1c1e', color: 'white', fontSize: 14, fontWeight: 600,
          }}>
            {pendingInsights}
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 2 }}>
              Your coach is getting to know you
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              {pendingInsights} insight{pendingInsights !== 1 ? 's' : ''} awaiting your review — retain what's accurate, exclude what came from testing
            </div>
          </div>
          <span style={{ color: 'var(--text-secondary)', fontSize: 18 }}>→</span>
        </div>
      )}

      {/* Quick stats */}
      {stats.totalSessions > 0 && (
        <div style={{
          display: 'flex', gap: 0, marginBottom: 24,
          background: 'var(--bg-card-light)',
          border: '1px solid var(--border)',
        }}>
          {[
            { value: stats.totalSessions, label: 'Sessions' },
            { value: stats.thisWeek, label: 'This Week' },
            { value: stats.totalMinutes, label: 'Minutes' },
          ].map((s, i) => (
            <div key={s.label} style={{
              flex: 1, textAlign: 'center', padding: '18px 8px',
              borderRight: i < 2 ? '1px solid var(--border)' : 'none',
            }}>
              <div style={{ fontSize: '1.6rem', fontWeight: 300, fontFamily: 'var(--font-serif)', lineHeight: 1 }}>{s.value}</div>
              <div style={{ fontSize: '0.58rem', fontWeight: 500, letterSpacing: '1.5px', textTransform: 'uppercase', color: 'var(--text-mid)', marginTop: 6 }}>{s.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Weekly rhythm */}
      <div style={{
        display: 'flex', gap: 0, marginBottom: 20,
        border: '1px solid var(--border)',
        overflow: 'hidden',
      }}>
        {[
          { day: 'Mon', label: 'Deep development', active: new Date().getDay() === 1 },
          { day: 'Wed', label: 'Application', active: new Date().getDay() === 3 },
          { day: 'Fri', label: 'Weekly review', active: new Date().getDay() === 5 },
        ].map((d, i) => (
          <div key={d.day} style={{
            flex: 1, textAlign: 'center', padding: '14px 8px',
            fontSize: '0.65rem',
            borderRight: i < 2 ? '1px solid var(--border)' : 'none',
            background: d.active ? 'var(--text)' : 'transparent',
            color: d.active ? 'var(--bg)' : 'var(--text-mid)',
            transition: 'all 0.3s ease',
          }}>
            <div style={{
              fontWeight: 600, letterSpacing: '1.5px', textTransform: 'uppercase', marginBottom: 4,
              fontSize: '0.6rem',
            }}>{d.day}</div>
            <div style={{ fontWeight: 300, fontSize: '0.68rem' }}>{d.label}</div>
          </div>
        ))}
      </div>

      {/* Current week's development theme */}
      {rec?.currentModule && (
        <div style={{
          padding: '20px 24px', marginBottom: 20,
          borderLeft: '3px solid var(--accent, #c9a96e)',
          background: 'linear-gradient(135deg, rgba(201,169,110,0.04) 0%, transparent 100%)',
        }}>
          <div className="eyebrow" style={{ marginBottom: 8 }}>
            Week {rec.currentModule.week_number} · {rec.programPhase === 'discovery' ? 'Discovery' : rec.programPhase === 'integration' ? 'Integration' : 'Development'}
          </div>
          <div style={{
            fontFamily: 'var(--font-serif)', fontSize: '1.15rem', fontWeight: 300,
            color: 'var(--text)', marginBottom: 6,
          }}>
            {rec.currentModule.title}
          </div>
          {rec.currentModule.subtitle && (
            <div style={{ fontSize: '0.82rem', fontWeight: 300, color: 'var(--text-mid)', lineHeight: 1.5 }}>
              {rec.currentModule.subtitle}
            </div>
          )}
          {rec.dailyCard && (
            <div style={{
              marginTop: 14, padding: '12px 16px',
              fontSize: '0.8rem', fontWeight: 300, fontStyle: 'italic',
              color: 'var(--text)', lineHeight: 1.5,
              borderTop: '1px solid rgba(26,28,30,0.06)',
            }}>
              {rec.dailyCard}
            </div>
          )}
        </div>
      )}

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
            Personal Mastery · {rec.type === 'discovery' ? 'Discovery' : rec.type === 'integration' ? 'Integration' : rec.type === 'weekly_review' ? 'Review' : rec.type === 'follow_up' ? 'Follow-up' : 'Development'}
          </div>
        )}
        <div style={{ fontSize: '0.7rem', opacity: 0.6, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 8 }}>
          {rec.subtitle}
          {rec.isContinuation && (
            <span style={{ fontSize: '0.6rem', padding: '2px 8px', borderRadius: 10,
              background: 'rgba(252,250,247,0.15)', border: '1px solid rgba(252,250,247,0.2)' }}>
              In progress
            </span>
          )}
        </div>
        <h2 style={{
          fontFamily: 'var(--font-serif)', fontWeight: 300, fontSize: '1.5rem',
          margin: '0 0 12px', color: 'var(--bg)',
        }}>
          {rec.title}
        </h2>

        {rec.continuityContext ? (
          <div style={{ margin: '0 0 20px' }}>
            <div style={{ fontSize: '0.65rem', fontWeight: 600, letterSpacing: '1.5px',
              textTransform: 'uppercase', opacity: 0.4, marginBottom: 8 }}>
              Where we left off
            </div>
            <p style={{ fontSize: '0.88rem', fontWeight: 300, lineHeight: 1.6, opacity: 0.7, margin: 0 }}>
              {cleanSummary(rec.continuityContext)}
            </p>
          </div>
        ) : rec.context ? (
          <p style={{
            fontSize: '0.88rem', fontWeight: 300, lineHeight: 1.6,
            opacity: 0.7, margin: '0 0 20px',
          }}>
            {rec.context}
          </p>
        ) : null}

        <p style={{
          fontSize: '0.95rem', fontWeight: 300, lineHeight: 1.6,
          margin: '0 0 24px', fontStyle: 'italic',
        }}>
          "{rec.opening}"
        </p>

        {!showModeSelect ? (<>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <button onClick={() => handleBegin('standard')} style={{
              padding: '14px 28px', fontSize: '0.75rem', fontWeight: 500,
              letterSpacing: '2px', textTransform: 'uppercase',
              background: 'var(--bg)', color: 'var(--text)',
              border: 'none', cursor: 'pointer', borderRadius: 4,
            }}>
              {rec.isContinuation ? 'Continue session' : 'Begin'} · {rec.duration}
            </button>
            <button onClick={() => handleBegin('short')} style={{
              padding: '14px 28px', fontSize: '0.75rem', fontWeight: 500,
              letterSpacing: '2px', textTransform: 'uppercase',
              background: 'transparent', color: 'var(--bg)',
              border: '1px solid rgba(252,250,247,0.3)', cursor: 'pointer', borderRadius: 4,
            }}>
              I have {rec.shortDuration}
            </button>
          </div>
          <div style={{ fontSize: '0.65rem', opacity: 0.4, marginTop: 12 }}>
            {activeCoach
              ? `${activeCoach.coach_name} · ${activeCoach.coach_style || 'Adaptive'} · ${activeCoach.coach_intensity || 'Challenging'}`
              : 'Voice coaching'}
          </div>
        </>) : (
          <div>
            <div style={{
              fontSize: '0.65rem', fontWeight: 600, letterSpacing: '1.5px',
              textTransform: 'uppercase', opacity: 0.5, marginBottom: 12,
            }}>
              How would you like to coach?
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button onClick={() => startSession(pendingDuration, 'elevenlabs')} style={{
                padding: '14px 24px', fontSize: '0.72rem', fontWeight: 500,
                letterSpacing: '1.5px', textTransform: 'uppercase',
                background: 'var(--bg)', color: 'var(--text)',
                border: 'none', cursor: 'pointer', borderRadius: 4,
                display: 'flex', alignItems: 'center', gap: 8,
              }}>
                Voice
              </button>
              <button onClick={() => startSession(pendingDuration, 'text')} style={{
                padding: '14px 24px', fontSize: '0.72rem', fontWeight: 500,
                letterSpacing: '1.5px', textTransform: 'uppercase',
                background: 'transparent', color: 'var(--bg)',
                border: '1px solid rgba(252,250,247,0.3)', cursor: 'pointer', borderRadius: 4,
                display: 'flex', alignItems: 'center', gap: 8,
              }}>
                Text
              </button>
            </div>
            <button onClick={() => setShowModeSelect(false)} style={{
              marginTop: 12, padding: '6px 12px', fontSize: '0.65rem',
              background: 'transparent', color: 'rgba(252,250,247,0.4)',
              border: 'none', cursor: 'pointer', textTransform: 'uppercase',
              letterSpacing: '1px',
            }}>
              Back
            </button>
          </div>
        )}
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
              onClick={() => handleBegin('short')}>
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
      <div style={{ display: 'flex', gap: 8, marginBottom: 32, flexWrap: 'wrap' }}>
        <button className="btn-secondary" style={{ flex: 1, fontSize: '0.72rem', padding: '12px' }}
          onClick={() => {
            setPendingDuration('standard');
            const params = new URLSearchParams({
              type: 'open',
              opening: 'What is on your mind?',
              title: 'Open conversation',
              duration: 'standard',
            });
            navigate(`/coaching/chat?${params.toString()}`);
          }}>
          What's on my mind
        </button>
        <button className="btn-secondary" style={{ flex: 1, fontSize: '0.72rem', padding: '12px' }}
          onClick={() => { const params = new URLSearchParams({ type: 'situational', opening: 'What situation are you preparing for or responding to?', title: 'Situational coaching', duration: 'standard' }); navigate('/coaching/chat?' + params.toString()); }}>
          Prepare for something
        </button>
      </div>

      {/* Navigation */}
      <div className="coaching-inline-nav" style={{ paddingTop: 20, borderTop: '1px solid var(--border)' }}>
        <div style={{
          display: 'flex', flexWrap: 'wrap', gap: '0px', justifyContent: 'center',
          fontSize: '0.7rem', color: 'var(--text-mid)', lineHeight: 2.2,
        }}>
          {[
            { label: 'My Life', path: '/coaching/my-life' },
            { label: 'My Transformation', path: '/coaching/transformation' },
            { label: 'My Coaches', path: '/coaching/my-coach' },
            { label: 'My Programs', path: '/coaching/programs' },
            { label: 'Session History', path: '/coaching/history' },
            { label: 'Growth & Progress', path: '/coaching/growth' },
            { label: 'Commitments', path: '/coaching/commitments' },
            { label: 'Journal', path: '/coaching/journal' },
            { label: 'Knowledge', path: '/coaching/knowledge' },
            { label: 'Inspector', path: '/coaching/inspector' },
            { label: 'Costs', path: '/coaching/costs' },
          ].map((item, i, arr) => (
            <span key={item.path}>
              <span
                style={{ cursor: 'pointer', transition: 'color 0.2s' }}
                onMouseEnter={e => e.target.style.color = 'var(--text)'}
                onMouseLeave={e => e.target.style.color = 'var(--text-mid)'}
                onClick={() => navigate(item.path)}
              >{item.label}</span>
              {i < arr.length - 1 && <span style={{ margin: '0 8px', opacity: 0.3 }}>·</span>}
            </span>
          ))}
        </div>
        <div style={{
          fontSize: '0.62rem', color: 'var(--text-light)', marginTop: 12, textAlign: 'center',
          letterSpacing: '0.3px', lineHeight: 1.6,
        }}>
          Your coach is AI. You decide what to explore and what is remembered. This is not therapy.
        </div>
      </div>
    </Layout>
  );
}
