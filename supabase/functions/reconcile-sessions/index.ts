import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Session classification — CONTENT FIRST, then duration
// ChatGPT QA: "The classification needs to prioritize what you actually said, not how long the session lasted."
function classifySession(session: any): {
  category: 'genuine_development' | 'mixed' | 'system_evaluation' | 'technical_test'
  confidence: number
  reasoning: string
} {
  const summary = (session.summary || '').toLowerCase()
  const duration = session.coaching_context?.duration || 0
  const exchanges = session.coaching_context?.exchanges || 0
  const status = session.session_status
  const hasInsight = !!session.discovery_insight
  const hasCommitment = !!session.commitment_made

  // ── Step 1: Check content indicators FIRST (regardless of duration) ──

  // Personal content indicators — signs of genuine self-disclosure
  const personalIndicators = [
    'discussed', 'explored', 'reflected', 'shared', 'revealed', 'admitted',
    'concerned about', 'struggle with', 'working on', 'goal', 'want to', 'afraid of',
    'self-doubt', 'confidence', 'belief', 'identity', 'resilience', 'failure',
    'relationship', 'partnership', 'business', 'career', 'decision',
    'feeling', 'emotion', 'frustrat', 'anxious', 'uncertain',
    'pattern', 'tendency', 'habit', 'strength', 'weakness',
    'personal', 'growth', 'develop', 'change', 'transform',
    'value', 'purpose', 'meaning', 'vision', 'aspiration',
    'juice bar', 'nekter', 'entrepreneur', 'consulting',
    'credibility', 'imposter', 'not good enough', 'small',
    'silent', 'accomplished', 'hesitat', 'repeat',
  ]
  const personalCount = personalIndicators.filter(i => summary.includes(i)).length

  // System/test indicators
  const evalIndicators = [
    'test session', 'testing the system', 'no real coaching', 'tested a live coaching demo',
    'no meaningful work', 'evaluation session', 'testing voice', 'testing avatar', 'system test',
    'checking if', 'just testing', 'evaluating the', 'no participant input',
    'transcript got cut off', 'opening line', 'cut off before',
  ]
  const evalCount = evalIndicators.filter(i => summary.includes(i)).length

  // ── Step 2: Content-driven classification ──

  // If summary has personal content OR a discovery insight exists → at least mixed
  if (personalCount >= 2 || hasInsight) {
    if (personalCount >= 3 && (exchanges >= 4 || hasInsight)) {
      return { category: 'genuine_development', confidence: 0.8, reasoning: `Rich personal content (${personalCount} indicators)${hasInsight ? ' + discovery insight' : ''}` }
    }
    return { category: 'mixed', confidence: 0.7, reasoning: `Personal content found (${personalCount} indicators) despite ${Math.round(duration/60)}min duration${hasInsight ? ' + has discovery insight' : ''}` }
  }

  // System evaluation: summary explicitly about testing
  if (evalCount >= 1) {
    return { category: 'system_evaluation', confidence: 0.8, reasoning: `Summary contains evaluation indicators: ${evalCount} matches` }
  }

  // ── Step 3: Duration-based fallback (only when content is ambiguous) ──

  // Test status or truly empty
  if (status === 'test' && personalCount === 0) {
    return { category: 'technical_test', confidence: 0.85, reasoning: 'Marked as test with no personal content' }
  }

  // Very short with no content signals at all
  if (duration < 60 && exchanges <= 1 && personalCount === 0 && !summary) {
    return { category: 'technical_test', confidence: 0.9, reasoning: 'No content, under 1 minute, 0-1 exchanges' }
  }

  // Short but has SOME summary (not empty) — needs review
  if (duration < 120 && personalCount === 0) {
    if (summary && summary.length > 50) {
      return { category: 'mixed', confidence: 0.5, reasoning: `Short session (${Math.round(duration/60)}min) with summary content — needs manual review` }
    }
    return { category: 'technical_test', confidence: 0.7, reasoning: `Short session (${Math.round(duration/60)}min) with minimal content` }
  }

  // Longer sessions default to genuine
  if (duration >= 480 && exchanges >= 6) {
    return { category: 'genuine_development', confidence: 0.85, reasoning: `Substantive session (${Math.round(duration/60)}min, ${exchanges} exchanges)` }
  }

  // Default: mixed
  return { category: 'mixed', confidence: 0.5, reasoning: 'Moderate session needing manual review' }
}

// Classify operating model insights based on their source session
function classifyInsight(insight: any, sessionClassification: string): {
  recommendation: 'retain' | 'review' | 'exclude'
  reasoning: string
} {
  // Insights from genuine development sessions: retain
  if (sessionClassification === 'genuine_development') {
    return { recommendation: 'retain', reasoning: 'From a genuine development session' }
  }

  // Insights from mixed sessions: review
  if (sessionClassification === 'mixed') {
    // Confirmed facts and stated aspirations from mixed sessions are likely real
    if (['confirmed_fact', 'stated_aspiration'].includes(insight.classification_type)) {
      return { recommendation: 'retain', reasoning: 'User-stated fact/aspiration even in mixed session' }
    }
    return { recommendation: 'review', reasoning: 'Extracted from mixed session — may reflect testing context' }
  }

  // Insights from system evaluations: exclude behavioral inferences, keep stated facts
  if (sessionClassification === 'system_evaluation') {
    if (insight.classification_type === 'confirmed_fact') {
      return { recommendation: 'review', reasoning: 'Fact stated during system evaluation — verify intent' }
    }
    return { recommendation: 'exclude', reasoning: 'Behavioral inference from system evaluation session' }
  }

  // Insights from technical tests: exclude
  return { recommendation: 'exclude', reasoning: 'From a technical test session' }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // Get the user from the auth header
    const authHeader = req.headers.get('authorization')
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'No authorization header' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const token = authHeader.replace('Bearer ', '')
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') || ''

    // Verify auth
    const authClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } }
    })
    const { data: { user }, error: authError } = await authClient.auth.getUser()
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Invalid token' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Use service role to bypass RLS user_id mismatch
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
    const supabase = supabaseServiceKey
      ? createClient(supabaseUrl, supabaseServiceKey)
      : authClient

    // Find correct user_id from sessions (handles admin vs auth user mismatch)
    let userId = user.id
    const { data: anySession } = await supabase
      .from('coaching_sessions')
      .select('user_id')
      .limit(1)
    if (anySession?.length) userId = anySession[0].user_id

    // 1. Load all sessions for this user
    const { data: sessions, error: sessError } = await supabase
      .from('coaching_sessions')
      .select('id, focus, session_date, summary, session_status, session_category, program_slug, coaching_context, discovery_insight, commitment_made')
      .eq('user_id', userId)
      .order('session_date', { ascending: false })

    if (sessError) throw sessError

    // 2. Classify each session
    const classifiedSessions = (sessions || []).map(s => ({
      ...s,
      classification: classifySession(s),
    }))

    // 3. Load operating model insights
    const { data: insights, error: insightError } = await supabase
      .from('coaching_operating_model')
      .select('*')
      .eq('user_id', userId)
      .order('dimension')

    if (insightError) throw insightError

    // 4. Classify operating model insights based on source session
    const sessionMap = new Map(classifiedSessions.map(s => [s.id, s.classification.category]))

    const classifiedInsights = (insights || []).map(i => {
      const sourceCategory = i.source_session_id ? sessionMap.get(i.source_session_id) || 'unknown' : 'manual'
      return {
        ...i,
        source_session_category: sourceCategory,
        recommendation: classifyInsight(i, sourceCategory),
      }
    })

    // 4b. Extract insights from discovery_insight fields on sessions
    // These are the session-level discoveries the coach already captured
    const sessionDiscoveries = classifiedSessions
      .filter(s => s.discovery_insight && s.discovery_insight.trim())
      .map(s => ({
        id: `discovery-${s.id}`,
        dimension: 'discovery',
        content: s.discovery_insight,
        classification_type: s.classification.category === 'genuine_development' ? 'confirmed_insight' :
                              s.classification.category === 'mixed' ? 'hypothesis' : 'observed_behavior',
        evidence: s.summary?.substring(0, 200) || null,
        confidence: s.classification.confidence,
        approved: false,
        source_session_id: s.id,
        source_session_category: s.classification.category,
        source_date: s.session_date,
        source_focus: s.focus,
        recommendation: {
          recommendation: s.classification.category === 'technical_test' ? 'exclude' as const :
                          s.classification.category === 'system_evaluation' ? 'review' as const :
                          'retain' as const,
          reasoning: s.classification.category === 'technical_test' ? 'Discovery from technical test session' :
                     s.classification.category === 'system_evaluation' ? 'Discovery from system evaluation — verify if personal' :
                     s.classification.category === 'mixed' ? 'Discovery from mixed session — likely genuine personal content' :
                     'Discovery from genuine development session'
        },
      }))

    // Also extract commitment_made as proposed insights
    const sessionCommitments = classifiedSessions
      .filter(s => s.commitment_made && s.commitment_made.trim() && s.classification.category !== 'technical_test')
      .map(s => ({
        id: `commitment-${s.id}`,
        dimension: 'commitment',
        content: s.commitment_made,
        classification_type: 'stated_aspiration',
        evidence: null,
        confidence: 0.8,
        approved: false,
        source_session_id: s.id,
        source_session_category: s.classification.category,
        source_date: s.session_date,
        source_focus: s.focus,
        recommendation: {
          recommendation: 'retain' as const,
          reasoning: 'Commitment made by participant during session'
        },
      }))

    // Merge all insights: operating model + session discoveries + commitments
    const allInsights = [
      ...classifiedInsights,
      ...sessionDiscoveries,
      ...sessionCommitments,
    ]

    // 5. Evaluate discovery progression
    const { data: progress } = await supabase
      .from('coaching_progress')
      .select('*')
      .eq('user_id', userId)

    const discoveryEvaluation = classifiedSessions
      .filter(s => s.session_category === 'discovery')
      .map(s => ({
        session_id: s.id,
        date: s.session_date,
        duration_seconds: s.coaching_context?.duration || 0,
        exchanges: s.coaching_context?.exchanges || 0,
        classification: s.classification.category,
        has_insight: !!s.discovery_insight,
        has_commitment: !!s.commitment_made,
        meaningful: s.classification.category === 'genuine_development' ||
                    (s.classification.category === 'mixed' && !!s.discovery_insight),
      }))

    // 6. Summary statistics — using allInsights (includes session discoveries)
    const stats = {
      total_sessions: classifiedSessions.length,
      genuine_development: classifiedSessions.filter(s => s.classification.category === 'genuine_development').length,
      mixed: classifiedSessions.filter(s => s.classification.category === 'mixed').length,
      system_evaluation: classifiedSessions.filter(s => s.classification.category === 'system_evaluation').length,
      technical_test: classifiedSessions.filter(s => s.classification.category === 'technical_test').length,
      total_insights: allInsights.length,
      retain: allInsights.filter(i => i.recommendation.recommendation === 'retain').length,
      review: allInsights.filter(i => i.recommendation.recommendation === 'review').length,
      exclude: allInsights.filter(i => i.recommendation.recommendation === 'exclude').length,
      meaningful_discoveries: discoveryEvaluation.filter(d => d.meaningful).length,
      total_discoveries: discoveryEvaluation.length,
      from_operating_model: classifiedInsights.length,
      from_session_discoveries: sessionDiscoveries.length,
      from_commitments: sessionCommitments.length,
    }

    return new Response(JSON.stringify({
      success: true,
      stats,
      sessions: classifiedSessions.map(s => ({
        id: s.id,
        focus: s.focus,
        date: s.session_date,
        summary: s.summary,
        program_slug: s.program_slug,
        classification: s.classification,
        has_insight: !!s.discovery_insight,
        has_commitment: !!s.commitment_made,
        duration: s.coaching_context?.duration || 0,
        exchanges: s.coaching_context?.exchanges || 0,
      })),
      insights: allInsights.map(i => ({
        id: i.id,
        dimension: i.dimension,
        content: i.content,
        classification_type: i.classification_type,
        evidence: i.evidence,
        confidence: i.confidence,
        approved: i.approved,
        source_session_id: i.source_session_id,
        source_session_category: i.source_session_category,
        source_date: i.source_date || null,
        source_focus: i.source_focus || null,
        recommendation: i.recommendation,
      })),
      discovery: {
        sessions: discoveryEvaluation,
        progress: progress || [],
      },
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
