import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' } })
  const h = { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' }
  try {
    const sb = createClient(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'))
    const anthropicKey = Deno.env.get('ANTHROPIC_API_KEY')

    // Load sessions with summaries
    const { data: sessions } = await sb.from('coaching_sessions')
      .select('id, user_id, focus, session_date, summary, discovery_insight, commitment_made, session_status, program_slug, coaching_context')
      .order('session_date', { ascending: true })

    if (!sessions?.length) return new Response(JSON.stringify({ error: 'No sessions' }), { headers: h })
    const userId = sessions[0].user_id

    // Load existing to avoid duplicates
    const { data: existing } = await sb.from('coaching_operating_model').select('source_session_id, content')
    const doneIds = new Set((existing || []).map(e => e.source_session_id).filter(Boolean))
    const doneText = new Set((existing || []).map(e => (e.content || '').substring(0, 50).toLowerCase()).filter(Boolean))

    // Filter to sessions worth processing
    const techPatterns = ['hello can you hear me', 'can you hear me', 'no substantive', 'troubleshoot',
      'transcript got cut off', 'opening line', 'no participant input', 'brief system test',
      'did not progress beyond', 'no meaningful concern']

    const toProcess = sessions.filter(s => {
      if (doneIds.has(s.id)) return false
      if (!s.summary && !s.discovery_insight) return false
      const sum = (s.summary || '').toLowerCase()
      if (techPatterns.some(p => sum.includes(p))) return false
      if (s.session_status === 'test' && !s.discovery_insight) return false
      if ((s.coaching_context?.duration || 0) < 30 && !s.summary && !s.discovery_insight) return false
      return true
    })

    const rows = []

    // Phase 1: Direct extraction from discovery_insight and commitment_made
    for (const s of toProcess) {
      if (s.discovery_insight?.trim()) {
        const c = s.discovery_insight.trim()
        const k = c.substring(0, 50).toLowerCase()
        if (!doneText.has(k)) {
          doneText.add(k)
          rows.push({
            user_id: userId, dimension: guessDim(c, s.focus), content: c,
            classification: s.session_status === 'test' ? 'hypothesis' : 'confirmed_insight',
            source_session_id: s.id, supporting_context: (s.summary || '').substring(0, 300),
            approved: false, program_slug: s.program_slug || 'personal-mastery',
          })
        }
      }
      if (s.commitment_made?.trim() && s.session_status !== 'test') {
        const c = s.commitment_made.trim()
        const k = c.substring(0, 50).toLowerCase()
        if (!doneText.has(k)) {
          doneText.add(k)
          rows.push({
            user_id: userId, dimension: 'motivations', content: c,
            classification: 'stated_aspiration', source_session_id: s.id,
            supporting_context: null, approved: false,
            program_slug: s.program_slug || 'personal-mastery',
          })
        }
      }
    }

    // Phase 2: AI extraction from rich summaries (batch up to 8 sessions)
    let aiExtracted = 0
    if (anthropicKey) {
      const richSessions = toProcess.filter(s =>
        s.summary && s.summary.length > 100 &&
        !s.discovery_insight && // Skip sessions already extracted above
        s.session_status !== 'test'
      ).slice(0, 8)

      if (richSessions.length > 0) {
        // Batch all summaries into one AI call
        const batchInput = richSessions.map((s, i) =>
          `SESSION ${i + 1} (${s.focus}, ${s.session_date}):\n${s.summary}`
        ).join('\n\n---\n\n')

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
              max_tokens: 2048,
              messages: [{
                role: 'user',
                content: `Extract personal insights from these coaching session summaries. Return ONLY a JSON array.

Each item: { "session_num": <1-based>, "dimension": "<identity|strengths|motivations|internal_barriers|decision_patterns|emotional_triggers|recovery_patterns|behavioral_tendencies|relationship_patterns|effective_interventions>", "content": "<specific insight, 1-2 sentences, written as an observation about the participant>", "classification": "<confirmed_fact|stated_aspiration|self_reported_tendency|observed_behavior|hypothesis>" }

RULES:
- Extract what the PARTICIPANT revealed, not coach observations
- BALANCE: capture strengths, accomplishments, resilience and values alongside challenges
- Do not extract generic coaching observations or AI-generated interpretations
- Do not infer personality traits — stick to what was discussed
- If a session has nothing genuinely personal, skip it (do not force an extraction)
- Distinguish facts from hypotheses: "I ran a juice bar" = confirmed_fact, "may avoid execution" = hypothesis
- Return [] if nothing notable

${batchInput}`
              }]
            })
          })

          if (aiResp.ok) {
            const aiData = await aiResp.json()
            const text = aiData.content?.[0]?.text || ''
            const jsonMatch = text.match(/\[\s*[\s\S]*\]/)
            if (jsonMatch) {
              const aiInsights = JSON.parse(jsonMatch[0])
              for (const ai of aiInsights) {
                const sessionIdx = (ai.session_num || 1) - 1
                const session = richSessions[sessionIdx]
                if (!session) continue
                const k = (ai.content || '').substring(0, 50).toLowerCase()
                if (!doneText.has(k) && ai.content) {
                  doneText.add(k)
                  rows.push({
                    user_id: userId, dimension: ai.dimension || 'behavioral_tendencies',
                    content: ai.content, classification: ai.classification || 'hypothesis',
                    source_session_id: session.id,
                    supporting_context: (session.summary || '').substring(0, 300),
                    approved: false, program_slug: session.program_slug || 'personal-mastery',
                  })
                  aiExtracted++
                }
              }
            }
          }
        } catch (e) {
          console.error('AI batch extraction error:', e.message)
        }
      }
    }

    // Insert all new insights
    let inserted = 0
    if (rows.length > 0) {
      const { data: ins, error: insErr } = await sb.from('coaching_operating_model').insert(rows).select('id')
      if (insErr) return new Response(JSON.stringify({ error: insErr.message }), { status: 500, headers: h })
      inserted = ins?.length || 0
    }

    // Final counts
    const { data: allInsights } = await sb.from('coaching_operating_model')
      .select('dimension, classification, approved')
    const dims = {}, classes = {}
    let pendingN = 0, approvedN = 0, excludedN = 0
    for (const r of (allInsights || [])) {
      dims[r.dimension] = (dims[r.dimension] || 0) + 1
      classes[r.classification] = (classes[r.classification] || 0) + 1
      if (r.classification === 'rejected_hypothesis') excludedN++
      else if (r.approved) approvedN++
      else pendingN++
    }

    return new Response(JSON.stringify({
      success: true, sessions_found: sessions.length,
      sessions_processed: toProcess.length, already_done: doneIds.size,
      new_insights: inserted, from_discoveries: rows.length - aiExtracted,
      from_ai: aiExtracted,
      totals: { all: allInsights?.length || 0, pending: pendingN, approved: approvedN, excluded: excludedN },
      by_dimension: dims, by_classification: classes,
    }), { headers: h })
  } catch (e) {
    return new Response(JSON.stringify({ error: e.message }), { status: 500, headers: h })
  }
})

function guessDim(content, focus) {
  const t = ((content || '') + ' ' + (focus || '')).toLowerCase()
  if (t.includes('belief') || t.includes('identity') || t.includes('good enough') || t.includes('self-image') || t.includes('who i am')) return 'identity'
  if (t.includes('strength') || t.includes('talent') || t.includes('capable') || t.includes('resilien') || t.includes('proud') || t.includes('accomplish')) return 'strengths'
  if (t.includes('goal') || t.includes('ambition') || t.includes('aspir') || t.includes('vision') || t.includes('want to') || t.includes('business') || t.includes('entrepreneur')) return 'motivations'
  if (t.includes('fear') || t.includes('doubt') || t.includes('interference') || t.includes('avoid') || t.includes('block') || t.includes('imposter') || t.includes('confidence') || t.includes('credibility')) return 'internal_barriers'
  if (t.includes('decision') || t.includes('risk') || t.includes('prepar') || t.includes('overthink')) return 'decision_patterns'
  if (t.includes('frustrat') || t.includes('trigger') || t.includes('emotion') || t.includes('react')) return 'emotional_triggers'
  if (t.includes('communicat') || t.includes('tone') || t.includes('repeat') || t.includes('listen')) return 'behavioral_tendencies'
  if (t.includes('relationship') || t.includes('dating') || t.includes('partner')) return 'relationship_patterns'
  if (t.includes('recover') || t.includes('bounc') || t.includes('failure') || t.includes('setback')) return 'recovery_patterns'
  if (t.includes('what works') || t.includes('effective') || t.includes('strategy')) return 'effective_interventions'
  return 'behavioral_tendencies'
}
