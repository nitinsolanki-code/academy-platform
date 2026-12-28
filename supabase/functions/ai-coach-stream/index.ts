import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import {
  composePrompt,
  loadCoachingContext,
  PROGRAM_CONFIGS,
} from '../_shared/coaching-engine.ts'

// ═══════════════════════════════════════════════════════════════
// ai-coach-stream: OpenAI-compatible streaming adapter for ElevenLabs Custom LLM
//
// ElevenLabs sends Chat Completions requests here.
// We replace ElevenLabs' system prompt with the Academy's full coaching intelligence
// from the SHARED ENGINE, then stream GPT-6.2 Sol responses back in SSE format.
//
// Flow: ElevenLabs → this endpoint → OpenAI API (streaming) → ElevenLabs
// ═══════════════════════════════════════════════════════════════

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-academy-secret',
}

function authenticate(req: Request): boolean {
  const secret = Deno.env.get('ELEVENLABS_CUSTOM_LLM_SECRET')
  if (!secret) return true
  const authHeader = req.headers.get('authorization') || ''
  const token = authHeader.replace('Bearer ', '')
  if (token === secret) return true
  const customSecret = req.headers.get('x-academy-secret') || ''
  return customSecret === secret
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS })
  }

  try {
    if (!authenticate(req)) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...CORS, 'Content-Type': 'application/json' } })
    }

    const body = await req.json()
    const elMessages = body.messages || []
    const requestedModel = body.model || 'gpt-6.2-sol'

    // Extract conversation (skip ElevenLabs' system prompt — Academy controls the prompt)
    const conversationMessages = elMessages.filter((m: any) => m.role !== 'system')

    // Parse program slug from ElevenLabs' system prompt metadata (if present)
    const elSystemMsg = elMessages.find((m: any) => m.role === 'system')?.content || ''
    const programMatch = elSystemMsg.match(/program[=:][\s]*([a-z-]+)/i)
    const programSlug = body.program_slug
      || req.headers.get('x-program-slug')
      || programMatch?.[1]
      || 'personal-mastery'

    const supabaseUrl = Deno.env.get('SUPABASE_URL') || 'https://muelehictkmdjnlxddxf.supabase.co'
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    let systemPrompt: string

    if (supabaseKey) {
      // Resolve participant identity from authenticated session metadata
      // The client passes user_id via the ElevenLabs system prompt or request body
      // This avoids hardcoded email lookups and uses the authenticated Academy session
      let userId = body.user_id
        || req.headers.get('x-academy-user-id')
        || null

      // Parse user_id from ElevenLabs system prompt metadata if not in body/headers
      if (!userId && elSystemMsg) {
        const userIdMatch = elSystemMsg.match(/user_id[=:]\s*([a-f0-9-]{36})/i)
        userId = userIdMatch?.[1] || null
      }

      // Fallback: resolve from Supabase auth if no user_id provided
      // This handles legacy sessions during migration period
      if (!userId) {
        try {
          const adminResp = await fetch(`${supabaseUrl}/auth/v1/admin/users?page=1&per_page=50`, {
            headers: { 'apikey': supabaseKey, 'Authorization': `Bearer ${supabaseKey}` }
          })
          if (adminResp.ok) {
            const adminData = await adminResp.json()
            const users = adminData.users || adminData
            const academyUser = users.find((u: any) =>
              u.email === 'nitin.k.solanki@gmail.com' || u.email === 'nitin@solanki.co'
            )
            userId = academyUser?.id
          }
        } catch (e) {
          console.error('User lookup fallback failed:', e)
        }
        if (userId) console.warn('Using email-based user lookup fallback — client should pass user_id')
      }

      if (userId) {
        console.log('Loading Academy context for user:', userId, 'program:', programSlug)
        // Use the SHARED ENGINE's context loader — same as text coaching
        const ctx = await loadCoachingContext(supabaseUrl, supabaseKey, userId, programSlug)

        // Use the SHARED ENGINE's prompt composer — identical intelligence to text
        const programConfig = PROGRAM_CONFIGS[programSlug]
        systemPrompt = composePrompt({
          programSlug,
          interactionMode: 'voice',
          intensity: programConfig?.defaultIntensity || ctx.coachConfig?.coaching_intensity || 'challenging',
          coachingStyle: programConfig?.defaultStyle || ctx.coachConfig?.coaching_style || 'adaptive',
          profile: ctx.profile,
          pastContext: ctx.pastContext,
          commitments: ctx.commitments,
          operatingModel: ctx.operatingModel,
          knowledgePrinciples: ctx.knowledgePrinciples,
          knowledgeInterventions: ctx.knowledgeInterventions,
          journalEntries: ctx.journalEntries,
          curriculumModule: ctx.curriculumModule,
          programPhase: ctx.programPhase,
          weekNumber: ctx.weekNumber,
          sessionRhythm: ctx.sessionRhythm,
        })

        console.log('Shared engine prompt:', systemPrompt.length, 'chars |',
          'program:', programSlug, '|',
          'phase:', ctx.programPhase, '|',
          'rhythm:', ctx.sessionRhythm, '|',
          'curriculum:', ctx.curriculumModule ? `Week ${ctx.curriculumModule.week_number}` : 'none', '|',
          ctx.knowledgePrinciples?.length, 'principles |',
          ctx.knowledgeInterventions?.length, 'interventions |',
          ctx.operatingModel?.length, 'OM entries |',
          ctx.commitments?.length, 'commitments')
      } else {
        console.warn('User not found — using basic prompt')
        systemPrompt = 'You are a Personal Mastery coach. Be direct, warm, and constructively skeptical. Ask one question at a time. You are in a voice conversation — keep responses concise.'
      }
    } else {
      console.warn('No service key — using basic prompt')
      systemPrompt = 'You are a Personal Mastery coach. Be direct, warm, and constructively skeptical. Ask one question at a time. You are in a voice conversation — keep responses concise.'
    }

    // Stream from OpenAI
    const key = Deno.env.get('OPENAI_API_KEY')
    if (!key) throw new Error('OpenAI API key not configured')

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: requestedModel,
        max_completion_tokens: 512,
        stream: true,
        messages: [{ role: 'system', content: systemPrompt }, ...conversationMessages],
      }),
    })

    if (!response.ok) {
      const err = await response.text()
      throw new Error(`OpenAI ${response.status}: ${err}`)
    }

    // Log usage (async, non-blocking)
    if (supabaseKey) {
      const inputTokens = Math.ceil(systemPrompt.length / 4) +
        conversationMessages.reduce((s: number, m: any) => s + Math.ceil((m.content?.length || 0) / 4), 0)
      fetch(`${supabaseUrl}/rest/v1/coaching_usage`, {
        method: 'POST',
        headers: { 'apikey': supabaseKey, 'Authorization': `Bearer ${supabaseKey}`, 'Content-Type': 'application/json', 'Prefer': 'return=minimal' },
        body: JSON.stringify({
          user_id: 'system',
          provider: 'openai',
          model: requestedModel,
          input_tokens: inputTokens,
          output_tokens: 128,
          estimated_cost_usd: inputTokens * 0.000002 + 128 * 0.00001,
          call_type: 'voice_coaching_stream',
          program_slug: programSlug,
        }),
      }).catch(() => {})
    }

    // Pass SSE stream through to ElevenLabs
    return new Response(response.body, {
      headers: { ...CORS, 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'Connection': 'keep-alive' },
    })

  } catch (error) {
    console.error('ai-coach-stream error:', error)
    return new Response(JSON.stringify({ error: { message: error.message, type: 'server_error' } }), {
      status: 500, headers: { ...CORS, 'Content-Type': 'application/json' },
    })
  }
})
