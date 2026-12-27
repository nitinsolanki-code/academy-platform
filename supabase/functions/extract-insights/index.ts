import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Classify session by content (not just duration)
function hasPersonalContent(summary: string): boolean {
  if (!summary || summary.length < 30) return false
  const s = summary.toLowerCase()
  const indicators = [
    'discussed', 'explored', 'reflected', 'shared', 'revealed', 'admitted',
    'concerned about', 'struggle', 'working on', 'goal', 'want to', 'afraid',
    'self-doubt', 'confidence', 'belief', 'identity', 'resilience', 'failure',
    'relationship', 'partnership', 'business', 'career', 'decision',
    'feeling', 'emotion', 'frustrat', 'pattern', 'tendency',
    'personal', 'growth', 'develop', 'change', 'transform',
    'value', 'purpose', 'meaning', 'vision', 'aspiration',
    'credibility', 'imposter', 'not good enough', 'hesitat',
    'strength', 'weakness', 'challenge', 'barrier', 'interference',
  ]
  return indicators.filter(i => s.includes(i)).length >= 1
}

function isTestContent(summary: string): boolean {
  if (!summary) return true
  const s = summary.toLowerCase()
  const testIndicators = [
    'test session', 'testing the system', 'no real coaching',
    'no meaningful work', 'testing voice', 'testing avatar',
    'transcript got cut off', 'opening line only',
    'no participant input', 'cut off before',
  ]
  return testIndicators.some(i => s.includes(i))
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const authHeader = req.headers.get('authorization')
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'No auth' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const token = authHeader.replace('Bearer ', '')
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') || ''
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const anthropicKey = Deno.env.get('ANTHROPIC_API_KEY')

    // Auth with user token
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } }
    })
    const { data: { user }, error: authError } = await userClient.auth.getUser()
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Invalid token' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Service client for reads and writes (bypasses RLS user_id mismatch)
    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    // Find the correct user_id from existing sessions
    // (handles the admin-API vs auth-session user_id discrepancy)
    let userId = user.id
    const { data: anySession } = await supabase
      .from('coaching_sessions')
      .select('user_id')
      .limit(1)
    if (anySession?.length) {
      userId = anySession[0].user_id
      console.log('Using session user_id:', userId, '(auth user:', user.id, ')')
    }

    // Load all sessions
    const { data: sessions, error: sessError } = await supabase
      .from('coaching_sessions')
      .select('id, focus, session_date, summary, session_status, session_category, discovery_insight, commitment_made, coaching_context')
      .eq('user_id', userId)
      .order('session_date', { ascending: true })

    if (sessError) throw sessError

    // Load existing operating model entries to avoid duplicates
    const { data: existing } = await supabase
      .from('coaching_operating_model')
      .select('source_session_id, content')
      .eq('user_id', userId)

    const existingSessionIds = new Set((existing || []).map(e => e.source_session_id).filter(Boolean))
    const existingContent = new Set((existing || []).map(e => e.content?.substring(0, 60).toLowerCase()).filter(Boolean))

    // Filter sessions that have extractable content and haven't been processed
    const toProcess = (sessions || []).filter(s => {
      // Skip already processed sessions
      if (existingSessionIds.has(s.id)) return false
      // Skip pure technical tests with no content
      if (s.session_status === 'test' && !s.summary && !s.discovery_insight) return false
      // Must have SOME content to extract from
      if (!s.summary && !s.discovery_insight) return false
      // Skip sessions whose summary is clearly just a test
      if (isTestContent(s.summary) && !s.discovery_insight) return false
      return true
    })

    console.log(`Processing ${toProcess.length} of ${sessions?.length} sessions (${existingSessionIds.size} already processed)`)

    const allInsights: any[] = []

    // Process in batches — extract from discovery_insight fields first (cheap, no AI needed)
    for (const session of toProcess) {
      // Direct extraction: discovery_insight field
      if (session.discovery_insight?.trim()) {
        const content = session.discovery_insight.trim()
        const contentKey = content.substring(0, 60).toLowerCase()
        if (!existingContent.has(contentKey)) {
          existingContent.add(contentKey) // Prevent duplication
          allInsights.push({
            user_id: userId,
            dimension: guessDimension(content, session.focus),
            content,
            classification_type: hasPersonalContent(session.summary) ? 'confirmed_insight' : 'hypothesis',
            source_session_id: session.id,
            confidence: hasPersonalContent(session.summary) ? 0.75 : 0.5,
            evidence: session.summary?.substring(0, 300) || null,
            approved: false,
          })
        }
      }

      // Direct extraction: commitment_made field
      if (session.commitment_made?.trim()) {
        const content = session.commitment_made.trim()
        const contentKey = content.substring(0, 60).toLowerCase()
        if (!existingContent.has(contentKey)) {
          existingContent.add(contentKey)
          allInsights.push({
            user_id: userId,
            dimension: 'commitment',
            content,
            classification_type: 'stated_aspiration',
            source_session_id: session.id,
            confidence: 0.8,
            evidence: null,
            approved: false,
          })
        }
      }
    }

    // AI extraction: for sessions with rich summaries but no discovery_insight
    // Only if we have an Anthropic key
    let aiExtracted = 0
    if (anthropicKey) {
      const richSessions = toProcess.filter(s =>
        hasPersonalContent(s.summary) &&
        !s.discovery_insight &&
        s.summary.length > 100
      )

      // Process up to 10 sessions with AI to avoid timeout
      for (const session of richSessions.slice(0, 10)) {
        try {
          const aiResp = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: {
              'x-api-key': anthropicKey,
              'content-type': 'application/json',
              'anthropic-version': '2023-06-01',
            },
            body: JSON.stringify({
              model: 'claude-sonnet-4-6',
              max_tokens: 1024,
              messages: [{
                role: 'user',
                content: `Extract personal insights from this coaching session summary. Return ONLY a JSON array (or empty array [] if nothing notable).

Each item: { "dimension": "<one of: identity, growth_opportunity, interference, ambition, professional_strengths, business_aspiration, relationship_aspiration, spiritual_foundation, philosophy, values, purpose, communication_style, commitment>", "content": "<specific insight in 1-2 sentences, written as a statement about the participant>", "classification_type": "<confirmed_fact|stated_aspiration|self_reported_tendency|observed_behavior|hypothesis>", "evidence": "<key phrase from the summary supporting this>" }

Rules:
- Only extract what the PARTICIPANT revealed, not coach observations
- Write content as "I" statements when possible (e.g., "I associate business failure with personal failure")
- Do not extract generic coaching observations
- Do not infer personality traits — stick to what was actually discussed
- Capture strengths and values, not just problems
- If nothing genuinely personal was disclosed, return []

Session title: ${session.focus}
Session date: ${session.session_date}
Summary: ${session.summary}`
              }]
            })
          })

          if (aiResp.ok) {
            const aiData = await aiResp.json()
            const text = aiData.content?.[0]?.text || ''
            const jsonMatch = text.match(/\[\s*[\s\S]*\]/)
            if (jsonMatch) {
              const insights = JSON.parse(jsonMatch[0])
              for (const i of insights) {
                const contentKey = (i.content || '').substring(0, 60).toLowerCase()
                if (!existingContent.has(contentKey) && i.content) {
                  existingContent.add(contentKey)
                  allInsights.push({
                    user_id: userId,
                    dimension: i.dimension || 'other',
                    content: i.content,
                    classification_type: i.classification_type || 'hypothesis',
                    source_session_id: session.id,
                    confidence: 0.6,
                    evidence: i.evidence || session.summary?.substring(0, 200),
                    approved: false,
                  })
                  aiExtracted++
                }
              }
            }
          }
        } catch (e) {
          console.error(`AI extraction failed for session ${session.id}:`, e.message)
        }
      }
    }

    // Insert all extracted insights
    let inserted = 0
    if (allInsights.length > 0) {
      const { data: insertedData, error: insertError } = await supabase
        .from('coaching_operating_model')
        .insert(allInsights)
        .select('id')

      if (insertError) {
        console.error('Insert error:', insertError)
        return new Response(JSON.stringify({ error: insertError.message }), {
          status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }
      inserted = insertedData?.length || 0
    }

    // Count totals (using service client to bypass RLS)
    const { count: totalInsights } = await supabase
      .from('coaching_operating_model')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)

    const { count: pendingInsights } = await supabase
      .from('coaching_operating_model')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('approved', false)

    const { count: approvedInsights } = await supabase
      .from('coaching_operating_model')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('approved', true)

    return new Response(JSON.stringify({
      success: true,
      processed: toProcess.length,
      skipped_already_processed: existingSessionIds.size,
      extracted: {
        from_discoveries: allInsights.filter(i => i.dimension !== 'commitment').length - aiExtracted,
        from_commitments: allInsights.filter(i => i.dimension === 'commitment').length,
        from_ai: aiExtracted,
        total_new: inserted,
      },
      inventory: {
        total: totalInsights,
        pending_review: pendingInsights,
        approved: approvedInsights,
      }
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})

// Heuristic dimension assignment based on content keywords
function guessDimension(content: string, focus: string): string {
  const c = (content + ' ' + focus).toLowerCase()
  if (c.includes('belief') || c.includes('identity') || c.includes('self-image') || c.includes('good enough') || c.includes('imposter')) return 'identity'
  if (c.includes('business') || c.includes('entrepreneur') || c.includes('venture') || c.includes('startup')) return 'business_aspiration'
  if (c.includes('relationship') || c.includes('dating') || c.includes('partner')) return 'relationship_aspiration'
  if (c.includes('spiritual') || c.includes('meditation') || c.includes('presence') || c.includes('acceptance')) return 'spiritual_foundation'
  if (c.includes('value') || c.includes('principle') || c.includes('integrity')) return 'values'
  if (c.includes('purpose') || c.includes('meaning') || c.includes('legacy')) return 'purpose'
  if (c.includes('fear') || c.includes('avoid') || c.includes('interference') || c.includes('barrier') || c.includes('pattern')) return 'interference'
  if (c.includes('strength') || c.includes('talent') || c.includes('skill') || c.includes('expertise')) return 'professional_strengths'
  if (c.includes('confidence') || c.includes('credibility') || c.includes('power')) return 'growth_opportunity'
  if (c.includes('goal') || c.includes('ambition') || c.includes('aspir') || c.includes('vision')) return 'ambition'
  if (c.includes('communicat') || c.includes('tone') || c.includes('frustrat') || c.includes('listen')) return 'communication_style'
  return 'growth_opportunity'
}
