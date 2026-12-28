import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Server-side session reprocessing — idempotent
// Recovers transcripts, regenerates summaries, regrades sessions
// Uses independent multi-model grading: OpenAI, Anthropic, Google

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )

    const { session_id, actions } = await req.json()
    if (!session_id) {
      return new Response(JSON.stringify({ error: 'session_id required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const { data: session, error: sessErr } = await supabase
      .from('coaching_sessions').select('*').eq('id', session_id).maybeSingle()

    if (sessErr || !session) {
      return new Response(JSON.stringify({ error: 'Session not found', details: sessErr?.message }), {
        status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const results: Record<string, any> = { session_id, session_date: session.session_date }
    const requestedActions = actions || ['recover_transcript', 'regenerate_summary', 'regrade']

    // 1. RECOVER TRANSCRIPT from ElevenLabs
    if (requestedActions.includes('recover_transcript')) {
      const convId = session.coaching_context?.elevenlabs_conversation_id
      if (convId) {
        const elevenLabsKey = Deno.env.get('ELEVENLABS_API_KEY')
        if (elevenLabsKey) {
          const resp = await fetch(`https://api.elevenlabs.io/v1/convai/conversations/${convId}`, {
            headers: { 'xi-api-key': elevenLabsKey }
          })
          if (resp.ok) {
            const data = await resp.json()
            const recovered = (data.transcript || [])
              .map((turn: any) => ({
                role: turn.role === 'agent' ? 'assistant' : 'user',
                content: turn.message || turn.text || '',
              }))
              .filter((t: any) => t.content.trim().length > 0)

            const { count: existingCount } = await supabase
              .from('coaching_messages').select('*', { count: 'exact', head: true }).eq('session_id', session_id)

            if ((existingCount || 0) === 0 && recovered.length > 0) {
              await supabase.from('coaching_messages').insert(
                recovered.map((t: any) => ({ user_id: session.user_id, session_id, role: t.role, content: t.content, session_mode: session.coaching_mode || 'guided' }))
              )
              results.transcript_recovered = recovered.length
            } else {
              results.transcript_recovered = false
              results.transcript_existing = existingCount
            }
          } else { results.transcript_error = `ElevenLabs API ${resp.status}` }
        } else { results.transcript_error = 'No ElevenLabs API key' }
      } else { results.transcript_error = 'No conversation_id stored' }
    }

    // Load transcript for summary/grading
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

    let finalMessages: any[] = []
    const { data: messages, error: msgErr } = await supabase
      .from('coaching_messages').select('role, content').eq('session_id', session_id).order('created_at', { ascending: true })

    if (messages && messages.length > 0) {
      finalMessages = messages
      results.transcript_source = 'supabase_client'
    } else {
      const restResp = await fetch(
        `${supabaseUrl}/rest/v1/coaching_messages?session_id=eq.${session_id}&select=role,content&order=created_at.asc`,
        { headers: { 'apikey': serviceKey, 'Authorization': `Bearer ${serviceKey}` } }
      )
      if (restResp.ok) { finalMessages = await restResp.json(); results.transcript_source = 'direct_rest' }
    }

    const transcript = finalMessages.map((m: any) => `${m.role === 'user' ? 'Participant' : 'Coach'}: ${m.content}`).join('\n')
    if (!transcript || transcript.length < 50) {
      return new Response(JSON.stringify({ ...results, error: 'Insufficient transcript', messages_found: finalMessages.length }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }
    results.transcript_messages = finalMessages.length

    // === MULTI-MODEL LLM HELPERS ===

    const callAnthropic = async (system: string, user: string): Promise<string | null> => {
      const key = Deno.env.get('ANTHROPIC_API_KEY')
      if (!key) return null
      const resp = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({ model: 'claude-sonnet-4-6', max_tokens: 4096, system, messages: [{ role: 'user', content: user }] }),
      })
      if (!resp.ok) { console.error('Anthropic error:', resp.status); return null }
      const data = await resp.json()
      return data.content?.[0]?.text || null
    }

    const callOpenAI = async (system: string, user: string): Promise<string | null> => {
      const key = Deno.env.get('OPENAI_API_KEY')
      if (!key) return null
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'gpt-6.2-sol', max_completion_tokens: 4096, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }),
      })
      if (!resp.ok) {
        const errText = await resp.text().catch(() => '')
        console.error('OpenAI error:', resp.status, errText.substring(0, 200))
        return null
      }
      const data = await resp.json()
      return data.choices?.[0]?.message?.content || null
    }

    const callGoogle = async (system: string, user: string): Promise<string | null> => {
      const key = Deno.env.get('GOOGLE_API_KEY')
      if (!key) return null
      const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-4-carbon:generateContent?key=${key}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ parts: [{ text: user }] }],
          generationConfig: { maxOutputTokens: 4096, temperature: 0.3, responseMimeType: 'application/json' },
        }),
      })
      if (!resp.ok) { console.error('Google error:', resp.status); return null }
      const data = await resp.json()
      return data.candidates?.[0]?.content?.parts?.[0]?.text || null
    }

    // === SCORE NORMALIZATION ===

    const extractScore = (val: any): number | null => {
      if (typeof val === 'number') return val
      if (val && typeof val === 'object' && typeof val.score === 'number') return val.score
      return null
    }

    const clamp = (s: number | null, min: number, max: number): number | null =>
      s === null ? null : Math.max(min, Math.min(max, s))

    // Known dimension keys for each assessment type
    const CE_DIMS = ['expert_methodology', 'depth', 'challenge', 'barrier_matching', 'personalization', 'listening', 'behavioral_experiments', 'mode_compliance', 'continuity', 'independence']
    const PE_DIMS = ['openness', 'depth_of_reflection', 'emotional_presence', 'initiative', 'commitment_quality', 'resistance_awareness', 'application_intent', 'session_investment']
    const SE_DIMS = ['insight_generation', 'behavioral_impact', 'therapeutic_alliance', 'progress_momentum']

    // Extract dimensions from an assessment object — handles both {dimensions: {...}} and flat {dim1: score, dim2: score}
    const extractDims = (obj: any, knownDims: string[]): Record<string, any> | null => {
      if (!obj || typeof obj !== 'object') return null
      // If there's a dimensions sub-object, use it
      if (obj.dimensions && typeof obj.dimensions === 'object') return obj.dimensions
      // Otherwise check if dimension keys are directly on the object
      const found: Record<string, any> = {}
      for (const dk of knownDims) {
        if (dk in obj && extractScore(obj[dk]) !== null) found[dk] = obj[dk]
      }
      return Object.keys(found).length > 0 ? found : null
    }

    const normalizeDims = (dims: Record<string, any>, min: number, max: number): { normalized: Record<string, number>, scores: number[] } => {
      const scores: number[] = []
      const normalized: Record<string, number> = {}
      for (const [key, val] of Object.entries(dims)) {
        const c = clamp(extractScore(val), min, max)
        if (c !== null) { normalized[key] = c; scores.push(c) }
      }
      return { normalized, scores }
    }

    const normalizeGrader = (parsed: any): any => {
      // Coach Excellence — 1-100
      const ceDims = extractDims(parsed.coach_excellence, CE_DIMS)
      if (ceDims) {
        const { normalized, scores } = normalizeDims(ceDims, 1, 100)
        if (!parsed.coach_excellence) parsed.coach_excellence = {}
        parsed.coach_excellence.dimensions = normalized
        if (scores.length > 0) parsed.coach_excellence.overall = Math.round(scores.reduce((a: number, b: number) => a + b, 0) / scores.length)
      }
      // Participant Engagement — 1-10
      const peDims = extractDims(parsed.participant_engagement, PE_DIMS)
      if (peDims) {
        const { normalized, scores } = normalizeDims(peDims, 1, 10)
        if (!parsed.participant_engagement) parsed.participant_engagement = {}
        parsed.participant_engagement.dimensions = normalized
        if (scores.length > 0) parsed.participant_engagement.overall = Math.round(scores.reduce((a: number, b: number) => a + b, 0) / scores.length * 10) / 10
      }
      // Session Effectiveness — 1-10
      const seDims = extractDims(parsed.session_effectiveness, SE_DIMS)
      if (seDims) {
        const { normalized, scores } = normalizeDims(seDims, 1, 10)
        if (!parsed.session_effectiveness) parsed.session_effectiveness = {}
        parsed.session_effectiveness.dimensions = normalized
        if (scores.length > 0) parsed.session_effectiveness.overall = Math.round(scores.reduce((a: number, b: number) => a + b, 0) / scores.length * 10) / 10
      }
      parsed.overall = parsed.coach_excellence?.overall || null
      console.log('Normalized grader:', JSON.stringify({
        ce_overall: parsed.coach_excellence?.overall,
        pe_overall: parsed.participant_engagement?.overall,
        se_overall: parsed.session_effectiveness?.overall,
        ce_dim_count: parsed.coach_excellence?.dimensions ? Object.keys(parsed.coach_excellence.dimensions).length : 0,
        pe_dim_count: parsed.participant_engagement?.dimensions ? Object.keys(parsed.participant_engagement.dimensions).length : 0,
      }))
      return parsed
    }

    // 2. REGENERATE SUMMARY
    if (requestedActions.includes('regenerate_summary')) {
      try {
        const text = await callAnthropic(
          'Summarize this coaching session in 2-3 sentences. What was the key topic? What insight emerged? What action was identified? Be specific.',
          `Session transcript:\n${transcript}`
        )
        if (text && text.length > 20) {
          await supabase.from('coaching_sessions').update({ summary: text }).eq('id', session_id)
          results.summary_regenerated = true
          results.summary_preview = text.substring(0, 100) + '...'
        } else { results.summary_error = 'Empty response' }
      } catch (e) { results.summary_error = e.message }
    }

    // 3. REGRADE — independent multi-model (idempotent)
    if (requestedActions.includes('regrade')) {
      const evalPrompt = `You are an independent coaching quality assessor using rubric v3.0.1.
Evaluate the AI coach's behavior AND the participant's engagement.
Ground every judgment in specific transcript evidence.

CRITICAL SCALE RULES — scores outside these ranges are invalid:
- Coach Excellence: 10 dimensions, each scored 1-100 (integer).
- Participant Engagement: 8 dimensions, each scored 1-10 (decimal ok).
- Session Effectiveness: 4 dimensions, each scored 1-10 (decimal ok).
- Return each dimension as a plain number, NOT an object.
- Set "overall" to null — it is computed from dimensions.

Coach Excellence dimensions (1-100): expert_methodology, depth, challenge, barrier_matching, personalization, listening, behavioral_experiments, mode_compliance, continuity, independence.
Participant Engagement dimensions (1-10): openness, depth_of_reflection, emotional_presence, initiative, commitment_quality, resistance_awareness, application_intent, session_investment.
Session Effectiveness dimensions (1-10): insight_generation, behavioral_impact, therapeutic_alliance, progress_momentum.

Also include:
- session_classification: "development" | "situational" | "practice" | "system_evaluation"
- expert_methodologies_applied: string[] of methodology names used
- alternative_coaching_responses: string[] of improvement suggestions
- gate: { status: "pass" | "needs_review" | "critical_fail", issues: string[] }

Return ONLY valid JSON.`

      const graderConfigs = [
        { key: 'grader_a', label: 'OpenAI', model: 'gpt-6.2-sol', call: callOpenAI },
        { key: 'grader_b', label: 'Anthropic', model: 'claude-sonnet-4-6', call: callAnthropic },
        { key: 'grader_c', label: 'Google', model: 'gemini-4-carbon', call: callGoogle },
      ]

      const graderResults: Record<string, any> = {}
      const modelsUsed: Record<string, string> = {}

      for (const g of graderConfigs) {
        try {
          const text = await g.call(evalPrompt, `Evaluate this coaching session:\n\n${transcript}`)
          if (text) {
            const jsonMatch = text.match(/\{[\s\S]*\}/)
            if (jsonMatch) {
              let parsed = JSON.parse(jsonMatch[0])
              console.log(`${g.key} top-level keys:`, Object.keys(parsed).join(', '))
              console.log(`${g.key} CE:`, parsed.coach_excellence ? `keys=${Object.keys(parsed.coach_excellence).join(',')} dims=${parsed.coach_excellence.dimensions ? Object.keys(parsed.coach_excellence.dimensions).length : 'none'}` : 'MISSING')
              console.log(`${g.key} PE:`, parsed.participant_engagement ? `keys=${Object.keys(parsed.participant_engagement).join(',')}` : 'MISSING')
              console.log(`${g.key} SE:`, parsed.session_effectiveness ? `keys=${Object.keys(parsed.session_effectiveness).join(',')}` : 'MISSING')
              parsed = normalizeGrader(parsed)
              parsed.grader = g.key
              parsed.requested_model = g.model
              parsed.provider = g.label
              graderResults[g.key] = parsed
              modelsUsed[g.key] = g.model
              console.log(`${g.key} completed: overall=${parsed.overall}, pe=${parsed.participant_engagement?.overall}, se=${parsed.session_effectiveness?.overall}`)
            } else {
              console.error(`${g.key} no JSON found in response (first 200 chars):`, text.substring(0, 200))
              graderResults[g.key] = { failed: true, failure_reason: 'no_valid_json', requested_model: g.model, provider: g.label }
            }
          } else {
            graderResults[g.key] = { failed: true, failure_reason: 'empty_response', requested_model: g.model, provider: g.label }
          }
        } catch (e) {
          graderResults[g.key] = { failed: true, failure_reason: `exception: ${e.message}`, requested_model: g.model, provider: g.label }
        }
      }

      const successful = Object.entries(graderResults).filter(([_, r]) => !r.failed)
      const scores: any = {
        rubric_version: '3.0.1',
        reprocessed: true,
        reprocessed_at: new Date().toISOString(),
        ...graderResults,
        grader_status: Object.fromEntries(graderConfigs.map(g => [g.key, graderResults[g.key]?.failed ? 'failed' : 'completed'])),
        graders_completed: successful.length,
        graders_total: 3,
        multi_model: [...new Set(Object.values(modelsUsed))].length > 1,
        models_used: modelsUsed,
      }

      if (successful.length > 0) {
        const ceOveralls = successful.map(([_, r]) => r.overall).filter((s: any) => typeof s === 'number')
        scores.average = ceOveralls.length > 0 ? Math.round(ceOveralls.reduce((a: number, b: number) => a + b, 0) / ceOveralls.length) : null
        const avg = scores.average || 0
        scores.rating = avg >= 90 ? 'Exceptional' : avg >= 80 ? 'Strong' : avg >= 70 ? 'Good' : avg >= 60 ? 'Developing' : 'Weak'

        const peScores = successful.map(([_, r]) => r?.participant_engagement?.overall).filter((s: any) => typeof s === 'number') as number[]
        scores.participant_engagement_avg = peScores.length > 0 ? Math.round(peScores.reduce((a: number, b: number) => a + b, 0) / peScores.length * 10) / 10 : null

        const seScores = successful.map(([_, r]) => r?.session_effectiveness?.overall).filter((s: any) => typeof s === 'number') as number[]
        scores.session_effectiveness_avg = seScores.length > 0 ? Math.round(seScores.reduce((a: number, b: number) => a + b, 0) / seScores.length * 10) / 10 : null

        const classifications = successful.map(([_, r]) => r?.session_classification).filter(Boolean)
        if (classifications.length > 0) {
          const counts: Record<string, number> = {}
          classifications.forEach((c: string) => { counts[c] = (counts[c] || 0) + 1 })
          scores.session_classification = Object.entries(counts).sort(([,a], [,b]) => b - a)[0][0]
        }

        if (ceOveralls.length >= 2) scores.disagreement = Math.max(...ceOveralls) - Math.min(...ceOveralls)
      }

      await supabase.from('coaching_sessions')
        .update({ quality_rating: scores.average ? Math.max(1, Math.min(5, Math.round(scores.average / 20))) : null, quality_notes: JSON.stringify(scores) })
        .eq('id', session_id)

      results.grading = {
        completed: successful.length, total: 3, average: scores.average,
        participant_engagement_avg: scores.participant_engagement_avg,
        session_effectiveness_avg: scores.session_effectiveness_avg,
        rating: scores.rating, multi_model: scores.multi_model, models_used: modelsUsed,
      }
    }

    // 4. REGENERATE REPORT — purpose-aware, observation/hypothesis distinction
    if (requestedActions.includes('regenerate_report')) {
      try {
        const reportPrompt = `Analyze this coaching session transcript. Return a JSON object with:

- theme: string — one-sentence theme
- session_purpose: "development" | "system_evaluation" | "mixed" | "practice"
- what_emerged: string — what was explored (2-3 sentences)
- observations: string[] — specific observable behaviors (what participant DID or SAID, no psychological interpretation)
- hypotheses: string[] — possible interpretations framed as hypotheses ("This may indicate...", "One reading is...")
- patterns_observed: string — behavioral pattern summary with hedging for single-session observations
- coaching_moments: string — key coaching technique moments
- open_questions: string — unresolved questions
- suggested_practice: string — recommended next step
- commitments: string[] — only explicit commitments the participant stated
- beliefs_to_examine: string[] — beliefs that surfaced

IMPORTANT: If the session appears to be platform evaluation or system testing:
- Set session_purpose to "system_evaluation" or "mixed"
- Frame observations as potentially reflecting evaluation methodology, not personal tendencies
- Do not generate psychological conclusions from technical questioning
- Do not infer commitments from evaluative exchanges

Return valid JSON only.`

        const text = await callAnthropic(reportPrompt, `Analyze this coaching session:\n\n${transcript}`)
        if (text) {
          const jsonMatch = text.match(/\{[\s\S]*\}/)
          if (jsonMatch) {
            const report = JSON.parse(jsonMatch[0])
            const ctx = session.coaching_context || {}
            await supabase.from('coaching_sessions')
              .update({
                coaching_context: { ...ctx, report: { ...report, source: 'reprocessed', reprocessed_at: new Date().toISOString() } },
                takeaways: report.commitments || [],
                discovery_insight: report.what_emerged || null,
              })
              .eq('id', session_id)
            results.report_regenerated = true
            results.report_theme = report.theme
            results.report_purpose = report.session_purpose
          }
        }
      } catch (e) { results.report_error = e.message }
    }

    return new Response(JSON.stringify(results), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
