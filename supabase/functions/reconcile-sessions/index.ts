import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Session classification criteria
function classifySession(session: any): {
  category: 'genuine_development' | 'mixed' | 'system_evaluation' | 'technical_test'
  confidence: number
  reasoning: string
} {
  const summary = (session.summary || '').toLowerCase()
  const duration = session.coaching_context?.duration || 0
  const exchanges = session.coaching_context?.exchanges || 0
  const status = session.session_status
  const category = session.session_category

  // Technical test: very short, test status, or no meaningful content
  if (status === 'test' || duration < 120) {
    return { category: 'technical_test', confidence: 0.9, reasoning: 'Session under 2 minutes or marked as test' }
  }

  // System evaluation: testing the system, no real coaching
  const evalIndicators = ['test session', 'testing the system', 'no real coaching', 'tested a live coaching demo',
    'no meaningful work', 'evaluation session', 'testing voice', 'testing avatar', 'system test',
    'checking if', 'just testing', 'evaluating the']
  const evalCount = evalIndicators.filter(i => summary.includes(i)).length
  if (evalCount >= 1) {
    return { category: 'system_evaluation', confidence: 0.8, reasoning: `Summary contains evaluation indicators: ${evalCount} matches` }
  }

  // Check for mixed sessions: short but with some real content
  if (duration < 480 && exchanges < 6) {
    // Short session but check if summary has personal content
    const personalIndicators = ['discussed', 'explored', 'reflected', 'shared', 'revealed', 'admitted',
      'concerned about', 'struggle with', 'working on', 'goal', 'want to', 'afraid of']
    const personalCount = personalIndicators.filter(i => summary.includes(i)).length
    if (personalCount > 0) {
      return { category: 'mixed', confidence: 0.7, reasoning: `Short session (${Math.round(duration/60)}min) with some personal content` }
    }
    return { category: 'technical_test', confidence: 0.6, reasoning: `Short session (${Math.round(duration/60)}min, ${exchanges} exchanges) with no personal indicators` }
  }

  // Genuine development: longer sessions with coaching content
  if (duration >= 480 && exchanges >= 6) {
    return { category: 'genuine_development', confidence: 0.85, reasoning: `Substantive session (${Math.round(duration/60)}min, ${exchanges} exchanges)` }
  }

  // Default: mixed — moderate sessions that may have real content
  return { category: 'mixed', confidence: 0.6, reasoning: `Moderate session needing manual review` }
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
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

    // Verify user
    const authResp = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { 'Authorization': `Bearer ${token}`, 'apikey': supabaseAnonKey }
    })
    if (!authResp.ok) {
      return new Response(JSON.stringify({ error: 'Invalid token' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }
    const userData = await authResp.json()
    const userId = userData.id

    const supabase = createClient(supabaseUrl, supabaseServiceKey)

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

    // 4. Classify each insight based on its source session
    const sessionMap = new Map(classifiedSessions.map(s => [s.id, s.classification.category]))

    const classifiedInsights = (insights || []).map(i => {
      const sourceCategory = i.source_session_id ? sessionMap.get(i.source_session_id) || 'unknown' : 'manual'
      return {
        ...i,
        source_session_category: sourceCategory,
        recommendation: classifyInsight(i, sourceCategory),
      }
    })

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

    // 6. Summary statistics
    const stats = {
      total_sessions: classifiedSessions.length,
      genuine_development: classifiedSessions.filter(s => s.classification.category === 'genuine_development').length,
      mixed: classifiedSessions.filter(s => s.classification.category === 'mixed').length,
      system_evaluation: classifiedSessions.filter(s => s.classification.category === 'system_evaluation').length,
      technical_test: classifiedSessions.filter(s => s.classification.category === 'technical_test').length,
      total_insights: classifiedInsights.length,
      retain: classifiedInsights.filter(i => i.recommendation.recommendation === 'retain').length,
      review: classifiedInsights.filter(i => i.recommendation.recommendation === 'review').length,
      exclude: classifiedInsights.filter(i => i.recommendation.recommendation === 'exclude').length,
      meaningful_discoveries: discoveryEvaluation.filter(d => d.meaningful).length,
      total_discoveries: discoveryEvaluation.length,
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
      insights: classifiedInsights.map(i => ({
        id: i.id,
        dimension: i.dimension,
        content: i.content,
        classification_type: i.classification_type,
        evidence: i.evidence,
        confidence: i.confidence,
        approved: i.approved,
        source_session_id: i.source_session_id,
        source_session_category: i.source_session_category,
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
