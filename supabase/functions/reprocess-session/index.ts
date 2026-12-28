import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Server-side session reprocessing — idempotent
// Recovers transcripts, regenerates summaries, regrades sessions
// Does NOT duplicate records: updates existing session, skips existing grades/insights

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

    // Load session
    const { data: session, error: sessErr } = await supabase
      .from('coaching_sessions')
      .select('*')
      .eq('id', session_id)
      .maybeSingle()

    if (sessErr || !session) {
      return new Response(JSON.stringify({ error: 'Session not found', details: sessErr?.message }), {
        status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const results: Record<string, any> = { session_id, session_date: session.session_date }
    const requestedActions = actions || ['recover_transcript', 'regenerate_summary', 'regrade']

    // 1. RECOVER TRANSCRIPT from ElevenLabs (if conversation_id available)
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
            const transcript = (data.transcript || [])
              .map((turn: any) => ({
                role: turn.role === 'agent' ? 'assistant' : 'user',
                content: turn.message || turn.text || '',
                timestamp: turn.time_in_call_secs || null,
              }))
              .filter((t: any) => t.content.trim().length > 0)

            // Check if messages already exist
            const { count: existingCount } = await supabase
              .from('coaching_messages')
              .select('*', { count: 'exact', head: true })
              .eq('session_id', session_id)

            if ((existingCount || 0) === 0 && transcript.length > 0) {
              const messages = transcript.map((t: any) => ({
                user_id: session.user_id,
                session_id,
                role: t.role,
                content: t.content,
                session_mode: session.coaching_mode || 'guided',
              }))
              await supabase.from('coaching_messages').insert(messages)
              results.transcript_recovered = transcript.length
            } else {
              results.transcript_recovered = false
              results.transcript_existing = existingCount
            }
          } else {
            results.transcript_error = `ElevenLabs API ${resp.status}`
          }
        } else {
          results.transcript_error = 'No ElevenLabs API key'
        }
      } else {
        results.transcript_error = 'No conversation_id stored'
      }
    }

    // Load transcript for summary/grading — try Supabase client first, fall back to direct REST
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

    let finalMessages: any[] = []
    const { data: messages, error: msgErr } = await supabase
      .from('coaching_messages')
      .select('role, content')
      .eq('session_id', session_id)
      .order('created_at', { ascending: true })

    if (messages && messages.length > 0) {
      finalMessages = messages
      results.transcript_source = 'supabase_client'
    } else {
      // Supabase client may be blocked by RLS — use direct REST with service role
      console.log('Supabase client returned', messages?.length || 0, 'messages, error:', msgErr?.message, '— trying direct REST')
      const restResp = await fetch(
        `${supabaseUrl}/rest/v1/coaching_messages?session_id=eq.${session_id}&select=role,content&order=created_at.asc`,
        { headers: { 'apikey': supabaseKey, 'Authorization': `Bearer ${supabaseKey}` } }
      )
      if (restResp.ok) {
        const restData = await restResp.json()
        finalMessages = restData || []
        results.transcript_source = 'direct_rest'
      }
    }

    const transcript = finalMessages
      .map((m: any) => `${m.role === 'user' ? 'Participant' : 'Coach'}: ${m.content}`)
      .join('\n')

    if (!transcript || transcript.length < 50) {
      results.error = 'Insufficient transcript for reprocessing'
      results.messages_found = finalMessages.length
      results.transcript_length = transcript?.length || 0
      results.query_error = msgErr?.message || null
      return new Response(JSON.stringify(results), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    results.transcript_messages = finalMessages.length

    // Helper: call Anthropic API directly (avoids edge-function-to-edge-function auth issues)
    const callLLM = async (systemPrompt: string, userPrompt: string): Promise<string | null> => {
      const anthropicKey = Deno.env.get('ANTHROPIC_API_KEY')
      if (!anthropicKey) return null
      const resp = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'x-api-key': anthropicKey,
          'anthropic-version': '2023-06-01',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          model: 'claude-sonnet-4-5-20250514',
          max_tokens: 4096,
          system: systemPrompt,
          messages: [{ role: 'user', content: userPrompt }],
        }),
      })
      if (!resp.ok) {
        console.error('Anthropic API error:', resp.status, await resp.text())
        return null
      }
      const data = await resp.json()
      return data.content?.[0]?.text || null
    }

    // 2. REGENERATE SUMMARY (idempotent — overwrites existing)
    if (requestedActions.includes('regenerate_summary')) {
      try {
        const summaryText = await callLLM(
          'Summarize this coaching session in 2-3 sentences. What was the key topic? What insight emerged? What action was identified? Be specific, not generic.',
          `Session transcript:\n${transcript}`
        )
        if (summaryText && summaryText.length > 20) {
          await supabase.from('coaching_sessions')
            .update({ summary: summaryText })
            .eq('id', session_id)
          results.summary_regenerated = true
          results.summary_preview = summaryText.substring(0, 100) + '...'
        } else {
          results.summary_regenerated = false
          results.summary_error = 'Empty response from Anthropic'
        }
      } catch (e) {
        results.summary_error = e.message
      }
    }

    // 3. REGRADE (idempotent — overwrites quality_notes)
    if (requestedActions.includes('regrade')) {
      const evalPrompt = `You are an independent coaching quality assessor. Evaluate the AI coach's behavior AND the participant's engagement. Ground every judgment in transcript evidence.

Score coach dimensions 1-100: expert_methodology, depth, challenge, barrier_matching, personalization, listening, behavioral_experiments, mode_compliance, continuity, independence.
Score participant dimensions 1-10: openness, depth_of_reflection, emotional_presence, initiative, commitment_quality, resistance_awareness, application_intent, session_investment.
Score effectiveness 1-10: insight_generation, behavioral_impact, therapeutic_alliance, progress_momentum.
Set gate.status to "pass", "needs_review", or "critical_fail".

Return ONLY valid JSON with structure: {"coach_excellence":{"overall":null,"dimensions":{...}},"participant_engagement":{"overall":null,"dimensions":{...}},"session_effectiveness":{"overall":null,"dimensions":{...}},"gate":{"status":"pass","issues":[]}}`

      // Use Anthropic for grading (reliable, direct API call)
      const graders = ['anthropic_1', 'anthropic_2', 'anthropic_3']
      const graderResults: Record<string, any> = {}

      for (const graderId of graders) {
        try {
          const text = await callLLM(evalPrompt, `Evaluate this coaching session:\n\n${transcript}`)
          if (text) {
            const jsonMatch = text.match(/\{[\s\S]*\}/)
            if (jsonMatch) {
              const parsed = JSON.parse(jsonMatch[0])
              // Compute overalls
              if (parsed.coach_excellence?.dimensions) {
                const dims = Object.values(parsed.coach_excellence.dimensions) as any[]
                const scores = dims.map(d => d?.score).filter(s => typeof s === 'number')
                if (scores.length > 0) parsed.coach_excellence.overall = Math.round(scores.reduce((a: number, b: number) => a + b, 0) / scores.length)
              }
              if (parsed.participant_engagement?.dimensions) {
                const dims = Object.values(parsed.participant_engagement.dimensions) as any[]
                const scores = dims.map(d => d?.score).filter(s => typeof s === 'number')
                if (scores.length > 0) parsed.participant_engagement.overall = Math.round(scores.reduce((a: number, b: number) => a + b, 0) / scores.length * 10) / 10
              }
              if (parsed.session_effectiveness?.dimensions) {
                const dims = Object.values(parsed.session_effectiveness.dimensions) as any[]
                const scores = dims.map(d => d?.score).filter(s => typeof s === 'number')
                if (scores.length > 0) parsed.session_effectiveness.overall = Math.round(scores.reduce((a: number, b: number) => a + b, 0) / scores.length * 10) / 10
              }
              parsed.overall = parsed.coach_excellence?.overall || null
              parsed.grader = graderId
              parsed.requested_model = 'claude-sonnet-4-5'
              graderResults[graderId] = parsed
            } else {
              graderResults[graderId] = { failed: true, failure_reason: 'no_valid_json' }
            }
          } else {
            graderResults[graderId] = { failed: true, failure_reason: 'empty_response' }
          }
        } catch (e) {
          graderResults[graderId] = { failed: true, failure_reason: `exception: ${e.message}` }
        }
      }

      // Compute aggregate scores
      const successful = Object.entries(graderResults).filter(([_, r]) => !r.failed)
      const scores: any = {
        rubric_version: '3.0.1',
        reprocessed: true,
        reprocessed_at: new Date().toISOString(),
        ...graderResults,
        grader_status: {
          grader_1: graderResults.anthropic_1?.failed ? 'failed' : 'completed',
          grader_2: graderResults.anthropic_2?.failed ? 'failed' : 'completed',
          grader_3: graderResults.anthropic_3?.failed ? 'failed' : 'completed',
        },
        graders_completed: successful.length,
        graders_total: 3,
      }

      if (successful.length > 0) {
        const overalls = successful.map(([_, r]) => r.overall).filter(Boolean)
        scores.average = overalls.length > 0 ? Math.round(overalls.reduce((a: number, b: number) => a + b, 0) / overalls.length) : null
        const avg = scores.average || 0
        scores.rating = avg >= 90 ? 'Exceptional' : avg >= 80 ? 'Strong' : avg >= 70 ? 'Good' : avg >= 60 ? 'Developing' : 'Weak'
      }

      // Update session — overwrites existing quality_notes (idempotent)
      await supabase.from('coaching_sessions')
        .update({
          quality_rating: scores.average ? Math.max(1, Math.min(5, Math.round(scores.average / 20))) : null,
          quality_notes: JSON.stringify(scores),
        })
        .eq('id', session_id)

      results.grading = {
        completed: successful.length,
        total: 3,
        average: scores.average,
        rating: scores.rating,
      }
    }

    // 4. REGENERATE REPORT (idempotent — merges into coaching_context)
    if (requestedActions.includes('regenerate_report')) {
      try {
        const reportText = await callLLM(
          `Analyze this coaching session transcript. Return a JSON object with: theme, what_emerged, patterns_observed, coaching_moments, open_questions, suggested_practice, commitments (array), beliefs_to_examine (array). Be specific, quote the transcript. Return valid JSON only.`,
          `Analyze this coaching session:\n\n${transcript}`
        )
        if (reportText) {
          const jsonMatch = reportText.match(/\{[\s\S]*\}/)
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
          }
        }
      } catch (e) {
        results.report_error = e.message
      }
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
