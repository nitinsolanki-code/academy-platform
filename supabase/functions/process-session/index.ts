import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Post-session processing — extracts insights, commitments, and proposed objectives
// Semi-automatic: auto-approves confirmed facts, proposes hypotheses for review
// Idempotent: checks processing_status and content hashes before inserting

const PROCESSING_VERSION = 'v1.0'

// Classifications that are auto-approved (low-risk factual information)
const AUTO_APPROVE_CLASSIFICATIONS = new Set([
  'confirmed_fact',
  'stated_aspiration',
])

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )
    const anthropicKey = Deno.env.get('ANTHROPIC_API_KEY')!

    const body = await req.json()
    const sessionId = body.session_id
    if (!sessionId) {
      return respond({ error: 'session_id is required' }, 400)
    }

    // Load the session
    const { data: session, error: sessErr } = await supabase
      .from('coaching_sessions')
      .select('*')
      .eq('id', sessionId)
      .single()

    if (sessErr || !session) return respond({ error: 'Session not found' }, 404)

    // Idempotency check
    if (session.processing_status === 'completed' && session.processing_version === PROCESSING_VERSION) {
      return respond({ status: 'already_processed', version: PROCESSING_VERSION })
    }
    if (session.processing_status === 'processing') {
      // Check if it's been stuck for more than 5 minutes
      const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString()
      if (session.processed_at && session.processed_at > fiveMinAgo) {
        return respond({ status: 'in_progress', message: 'Processing already in progress' })
      }
      // Otherwise, it's stuck — allow reprocessing
    }

    // Mark as processing
    await supabase
      .from('coaching_sessions')
      .update({ processing_status: 'processing', processed_at: new Date().toISOString() })
      .eq('id', sessionId)

    const userId = session.user_id

    // Skip test sessions and sessions with no content
    const summary = session.summary || ''
    const transcript = session.coaching_context?.transcript || session.coaching_context?.messages || ''
    if (session.session_status === 'test' || (!summary && !transcript)) {
      await supabase
        .from('coaching_sessions')
        .update({ processing_status: 'skipped', processing_version: PROCESSING_VERSION })
        .eq('id', sessionId)
      return respond({ status: 'skipped', reason: 'No extractable content' })
    }

    // Load existing entries for deduplication
    const { data: existing } = await supabase
      .from('coaching_operating_model')
      .select('content')
      .eq('user_id', userId)

    const existingContentHashes = new Set(
      (existing || []).map(e => hashContent(e.content))
    )

    // Load existing commitments for deduplication
    const { data: existingCommitments } = await supabase
      .from('coaching_commitments')
      .select('action')
      .eq('user_id', userId)

    const existingCommitmentHashes = new Set(
      (existingCommitments || []).map(c => hashContent(c.action))
    )

    // Build extraction context
    const sessionContent = buildExtractionContent(session)

    // Call AI for extraction
    const extractionResult = await extractWithAI(anthropicKey, sessionContent, session)

    if (!extractionResult) {
      await supabase
        .from('coaching_sessions')
        .update({ processing_status: 'failed', processing_version: PROCESSING_VERSION })
        .eq('id', sessionId)
      return respond({ status: 'failed', reason: 'AI extraction returned no results' })
    }

    // Process extracted insights
    let insightsInserted = 0
    let insightsDeduplicated = 0
    if (extractionResult.insights?.length) {
      for (const insight of extractionResult.insights) {
        const hash = hashContent(insight.content)
        if (existingContentHashes.has(hash)) {
          insightsDeduplicated++
          continue
        }
        existingContentHashes.add(hash)

        const autoApprove = AUTO_APPROVE_CLASSIFICATIONS.has(insight.classification)
        const { error } = await supabase
          .from('coaching_operating_model')
          .insert({
            user_id: userId,
            dimension: insight.dimension || 'growth_opportunity',
            content: insight.content,
            classification: insight.classification || 'hypothesis',
            supporting_context: insight.evidence,
            source_session_id: sessionId,
            program_slug: session.program_slug,
            approved: autoApprove,
            approved_at: autoApprove ? new Date().toISOString() : null,
          })

        if (!error) insightsInserted++
      }
    }

    // Process extracted commitments
    let commitmentsInserted = 0
    let commitmentsDeduplicated = 0
    if (extractionResult.commitments?.length) {
      for (const commitment of extractionResult.commitments) {
        const hash = hashContent(commitment.action)
        if (existingCommitmentHashes.has(hash)) {
          commitmentsDeduplicated++
          continue
        }
        existingCommitmentHashes.add(hash)

        const { error } = await supabase
          .from('coaching_commitments')
          .insert({
            user_id: userId,
            action: commitment.action,
            context: commitment.context,
            source_session_id: sessionId,
            program_slug: session.program_slug,
            due_date: commitment.due_date || null,
            follow_up_date: commitment.follow_up_date || null,
            status: 'active',
          })

        if (!error) commitmentsInserted++
      }
    }

    // Process proposed transformation objectives
    let objectivesInserted = 0
    if (extractionResult.proposed_objectives?.length) {
      for (const obj of extractionResult.proposed_objectives) {
        const { error } = await supabase
          .from('transformation_objectives')
          .insert({
            user_id: userId,
            objective: obj.objective,
            development_domain: obj.domain || 'personal-mastery',
            current_state: obj.current_state,
            desired_state: obj.desired_state,
            motivation: obj.motivation,
            source: 'session_derived',
            source_session_id: sessionId,
            status: 'proposed',
            related_programs: obj.related_programs || [session.program_slug || 'personal-mastery'],
          })

        if (!error) objectivesInserted++
      }
    }

    // Mark as completed
    await supabase
      .from('coaching_sessions')
      .update({
        processing_status: 'completed',
        processed_at: new Date().toISOString(),
        processing_version: PROCESSING_VERSION,
      })
      .eq('id', sessionId)

    return respond({
      status: 'completed',
      version: PROCESSING_VERSION,
      session_id: sessionId,
      extraction: {
        insights: { inserted: insightsInserted, deduplicated: insightsDeduplicated },
        commitments: { inserted: commitmentsInserted, deduplicated: commitmentsDeduplicated },
        proposed_objectives: objectivesInserted,
      },
    })

  } catch (err) {
    return respond({ error: err.message, stack: err.stack?.substring(0, 300) }, 500)
  }
})

function respond(body: any, status = 200) {
  return new Response(JSON.stringify(body, null, 2), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function hashContent(content: string): string {
  // Simple content hash for deduplication — first 80 chars lowercased, trimmed
  return (content || '').trim().toLowerCase().substring(0, 80)
}

function buildExtractionContent(session: any): string {
  const parts: string[] = []
  if (session.focus) parts.push(`Topic: ${session.focus}`)
  if (session.program_slug) parts.push(`Program: ${session.program_slug}`)
  if (session.summary) parts.push(`Summary: ${session.summary}`)

  // Extract transcript if available
  const ctx = session.coaching_context
  if (ctx?.transcript) {
    parts.push(`Transcript:\n${typeof ctx.transcript === 'string' ? ctx.transcript : JSON.stringify(ctx.transcript)}`)
  } else if (ctx?.messages && Array.isArray(ctx.messages)) {
    const transcript = ctx.messages
      .filter((m: any) => m.role && m.content)
      .map((m: any) => `${m.role === 'user' ? 'Participant' : 'Coach'}: ${typeof m.content === 'string' ? m.content : JSON.stringify(m.content)}`)
      .join('\n')
    if (transcript) parts.push(`Transcript:\n${transcript}`)
  }

  if (session.discovery_insight) parts.push(`Discovery insight: ${session.discovery_insight}`)
  if (session.commitment_made) parts.push(`Commitment stated: ${session.commitment_made}`)

  return parts.join('\n\n')
}

async function extractWithAI(
  anthropicKey: string,
  sessionContent: string,
  session: any
): Promise<{
  insights: { dimension: string, content: string, classification: string, evidence: string }[],
  commitments: { action: string, context: string, due_date?: string, follow_up_date?: string }[],
  proposed_objectives: { objective: string, domain: string, current_state?: string, desired_state?: string, motivation?: string, related_programs?: string[] }[],
} | null> {
  const resp = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': anthropicKey,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-6',
      max_tokens: 2000,
      messages: [{
        role: 'user',
        content: `Extract coaching intelligence from this session. Return ONLY valid JSON (no markdown, no code fences).

RULES:
- Only extract what the PARTICIPANT actually said or revealed, not coach observations
- Write insight content as statements about the participant ("Tends to...", "Values...", "Struggles with...")
- Do NOT infer personality traits or psychological diagnoses
- Capture strengths, values, and positive observations — not just problems
- If nothing genuinely personal was disclosed, return empty arrays
- Commitments must be specific actions the participant agreed to take
- Proposed objectives should only emerge from significant, clearly stated development aspirations — do not propose objectives from every session

CLASSIFICATIONS for insights:
- confirmed_fact: Explicitly stated biographical/factual information (name, job, family, location)
- stated_aspiration: Something the participant explicitly wants to achieve or become
- self_reported_tendency: A behavioral pattern the participant described about themselves
- observed_behavior: A pattern visible in how the participant engaged during the session
- hypothesis: An interpretation or inference that needs validation

DIMENSIONS for insights: identity, strengths, motivations, internal_barriers, external_barriers, decision_patterns, emotional_triggers, recovery_patterns, behavioral_tendencies, relationship_patterns, protective_behaviors, effective_interventions

JSON structure:
{"insights":[{"dimension":"...","content":"...","classification":"...","evidence":"brief supporting quote"}],"commitments":[{"action":"specific action agreed","context":"why this matters","due_date":"YYYY-MM-DD or null","follow_up_date":"YYYY-MM-DD or null"}],"proposed_objectives":[{"objective":"...","domain":"development area","current_state":"where they are now","desired_state":"where they want to be","motivation":"why it matters","related_programs":["program-slug"]}]}

SESSION CONTENT:
${sessionContent.substring(0, 8000)}`
      }],
    }),
  })

  if (!resp.ok) {
    console.error(`AI extraction failed: ${resp.status}`)
    return null
  }

  const data = await resp.json()
  const text = data.content?.[0]?.text || ''

  try {
    const cleaned = text.trim()
      .replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '')
      .trim()
    return JSON.parse(cleaned)
  } catch {
    try {
      const match = text.match(/\{[\s\S]*\}/)
      if (match) return JSON.parse(match[0])
    } catch (e) {
      console.error(`JSON parse failed: ${e}`)
    }
  }
  return null
}
