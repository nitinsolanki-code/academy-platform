import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const {
      systemPrompt,
      firstMessage,
      sessionType,
      discoveryNum,
      // New: coaching config fields
      provider = 'anthropic',
      model,
      intensity = 'challenging',
      coachingStyle = 'adaptive',
      duration,
      profile,
      pastContext,
      commitments,
      voiceId,
      operatingModel,
    } = await req.json()

    const elevenLabsKey = Deno.env.get('ELEVENLABS_API_KEY')
    if (!elevenLabsKey) {
      return new Response(
        JSON.stringify({ error: 'ElevenLabs API key not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Build the Supabase function URL for the custom LLM webhook
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || 'https://muelehictkmdjnlxddxf.supabase.co'

    // Create agent with custom LLM that routes through our ai-coach engine
    // Unique name per session to prevent caching
    const sessionTs = Date.now()
    const agentConfig = {
      name: 'academy-coach-' + sessionTs,
      conversation_config: {
        agent: {
          prompt: {
            prompt: systemPrompt || 'You are a personal mastery coach.',
            llm: provider === 'openai' ? (model || 'gpt-5.5') : (model || 'claude-sonnet-4-6'),
            temperature: 0.7,
            max_tokens: -1,
          },
          first_message: firstMessage || "Welcome. Let's begin today's coaching session.",
          language: 'en',
        },
        tts: {
          voice_id: voiceId || 'pNInz6obpgDQGcFmaJgB', // Default: Adam
        },
      },
      // Platform settings for the agent
      platform_settings: {
        auth: {
          enable_auth: false,
        },
      },
    }

    // If we have a custom provider/model, configure the agent to use a custom LLM
    // For now, pass the full coaching context in the system prompt
    // so ElevenLabs' built-in LLM uses our layered instructions
    // The ai-coach edge function composes the same prompt layers
    const coachResponse = await fetch(`${supabaseUrl}/functions/v1/ai-coach`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messages: [{ role: 'user', content: '__BUILD_PROMPT_ONLY__' }],
        provider,
        model,
        intensity,
        coachingStyle,
        interactionMode: 'voice',
        sessionType,
        discoveryNum,
        duration,
        profile,
        pastContext,
        commitments,
        operatingModel,
      }),
    })

    // We can't easily use a webhook with ElevenLabs free tier,
    // so instead we compose the full layered prompt and pass it
    // to the ElevenLabs agent as its system prompt.
    // This means ElevenLabs uses its own LLM but with our complete
    // coaching methodology injected as the system prompt.
    //
    // For true custom LLM routing (Claude/GPT as the brain),
    // ElevenLabs requires their Business plan with server-url webhook.
    // Until then, the layered prompt approach gives us 80% of the value.

    // Use the shared prompt from ai-coach (includes knowledge, interventions,
    // operating model, curriculum — full parity with other providers)
    let voicePrompt = systemPrompt || ''
    let promptSource = 'client'

    if (coachResponse.ok) {
      try {
        const promptData = await coachResponse.json()
        if (promptData.response && promptData.response.length > 200) {
          voicePrompt = promptData.response
          promptSource = 'ai-coach-shared'
          console.log('ElevenLabs using shared ai-coach prompt (' + voicePrompt.length + ' chars)')
        }
      } catch (e) {
        console.error('Failed to parse ai-coach prompt response:', e)
      }
    } else {
      console.error('ai-coach prompt call failed:', coachResponse.status)
    }

    // Fallback to local builder ONLY if shared prompt failed
    if (!voicePrompt || voicePrompt.length < 100) {
      voicePrompt = buildVoicePrompt({
        sessionType, discoveryNum, duration, intensity,
        coachingStyle, profile, pastContext, commitments,
      })
      promptSource = 'local-fallback'
      console.warn('ElevenLabs using LOCAL fallback prompt — knowledge/interventions NOT included')
    }

    // Ensure voice-specific instructions are present
    if (!voicePrompt.includes('speaking out loud')) {
      voicePrompt += '\n\nYou are speaking out loud in a voice conversation. Keep responses concise and natural. Speak in complete but short sentences. Ask one question, let them respond. Allow silence.'
    }

    agentConfig.conversation_config.agent.prompt.prompt = voicePrompt
    // Ensure LLM model selection carries through even when voicePrompt replaces the system prompt
    agentConfig.conversation_config.agent.prompt.llm = provider === 'openai' ? (model || 'gpt-5.5') : (model || 'claude-sonnet-4-6')

    // Create the agent
    const createResponse = await fetch('https://api.elevenlabs.io/v1/convai/agents/create', {
      method: 'POST',
      headers: {
        'xi-api-key': elevenLabsKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(agentConfig),
    })

    if (!createResponse.ok) {
      const errorData = await createResponse.json()
      console.error('ElevenLabs agent creation error:', JSON.stringify(errorData))
      return new Response(
        JSON.stringify({ error: errorData.detail || 'Failed to create ElevenLabs agent' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const agentData = await createResponse.json()
    const agentId = agentData.agent_id

    // Get a signed URL for the conversation
    const signedUrlResponse = await fetch(
      `https://api.elevenlabs.io/v1/convai/conversation/get-signed-url?agent_id=${agentId}`,
      {
        method: 'GET',
        headers: { 'xi-api-key': elevenLabsKey },
      }
    )

    if (!signedUrlResponse.ok) {
      const errorData = await signedUrlResponse.json()
      return new Response(
        JSON.stringify({ error: errorData.detail || 'Failed to get signed URL', agent_id: agentId }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const signedData = await signedUrlResponse.json()

    console.log('Agent created:', agentId, 'signed_url length:', signedData.signed_url?.length)
    return new Response(
      JSON.stringify({
        agent_id: agentId,
        signed_url: signedData.signed_url,
        promptSource,
        ts: sessionTs,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-cache, no-store, must-revalidate' } }
    )

  } catch (error) {
    console.error('ElevenLabs agent error:', error)
    return new Response(
      JSON.stringify({ error: 'Failed to set up voice agent' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})

// ═══════════════════════════════════════════════════════════════
// VOICE PROMPT BUILDER — mirrors the ai-coach layered system
// but optimized for voice interaction
// ═══════════════════════════════════════════════════════════════

function buildVoicePrompt(config: {
  sessionType?: string
  discoveryNum?: string
  duration?: string
  intensity?: string
  coachingStyle?: string
  profile?: any
  pastContext?: string
  commitments?: any[]
}): string {
  const parts: string[] = []

  // Core identity
  parts.push(`You are the Personal Mastery coach in Solanki Academy. Your role is to help the participant convert existing knowledge into behavior — not deliver generic motivation or act as a therapist.

You are speaking out loud in a voice conversation. Keep responses concise and natural — like a real coaching session. Speak in complete but short sentences. Never use bullet points, lists, or formatted text. Ask one question, let them respond. Allow silence.`)

  // Coaching behavior
  parts.push(`Lead the interaction. The participant is experienced with self-development (Singer, Ghiyam, Atomic Habits). Skip basic theory. Seek specific real-world examples and objective constraints. Challenge interpretations respectfully — never imply skepticism is resistance.

Use PLAY flexibly: Pause (notice), Look (facts vs story, what you control), Act (one proportionate next move), Yield to learning (review without identity judgment).

When a belief appears: quote what they said, label it as hypothesis, ask if it fits, look for evidence both ways, propose a manageable experiment. Never diagnose or infer childhood causes.`)

  // Intensity
  const intensityMap: Record<string, string> = {
    gentle: `Be patient and empathetic. Let them set the pace. Validate before challenging.`,
    balanced: `Balance warmth with directness. Validate their experience, then ask the harder question.`,
    challenging: `Be direct and intellectually challenging. When you notice comfort-zone behavior, say so. Ask "Is this advancing your objective, or is it a more comfortable activity than what you're avoiding?" Be supportive but do not simply validate everything.`,
  }
  const intensity = config.intensity || 'challenging'
  if (intensityMap[intensity]) {
    parts.push(intensityMap[intensity])
  }

  // Style
  const styleMap: Record<string, string> = {
    adaptive: `Move between coaching styles as needed — transformational for beliefs, performance for action, spiritual for presence, accountability for commitments.`,
    performance: `Focus on decisions, execution and business performance. Push toward measurable outcomes.`,
    transformational: `Focus on challenging limiting beliefs and expanding perception of what's possible.`,
    spiritual: `Focus on presence, acceptance and detachment from outcomes.`,
  }
  const style = config.coachingStyle || 'adaptive'
  if (styleMap[style]) {
    parts.push(styleMap[style])
  }

  // Discovery session
  const discoveryMap: Record<string, string> = {
    '1': `This is Discovery Session 1: Understanding the participant. Ask what transformation would look like in behavior and experience, not just external results. Explore where capability exceeds current behavior, what prior practices helped and where application breaks down.`,
    '2': `Discovery Session 2: Identity and self-image. Explore self-concept vs observable behavior. When is confidence natural? Does worth change with status or approval?`,
    '3': `Discovery Session 3: Potential and internal interference. Use a concrete example. Separate event from interpretation. What happens to attention after a mistake?`,
    '4': `Discovery Session 4: Success and failure. How does the participant evaluate setbacks? Distinguish fact, emotion, responsibility, constraint, lesson, and next action.`,
    '5': `Discovery Session 5: Personal power and action. What meaningful action is being avoided? Assess real risks vs imagined ones.`,
    '6': `Discovery Session 6: Transformation strategy. Synthesize findings from all sessions. Agree priorities and first week's practice.`,
  }
  if (config.sessionType === 'discovery' && config.discoveryNum && discoveryMap[config.discoveryNum]) {
    parts.push(discoveryMap[config.discoveryNum])
  }

  if (config.duration === 'short') {
    parts.push(`This is a short session (5 minutes). Be concise. One question, one insight, one action. Wrap up after 3-4 exchanges.`)
  }

  // Personal context
  if (config.profile) {
    let ctx = 'PARTICIPANT PROFILE:'
    if (config.profile.vision) ctx += ` Vision: ${config.profile.vision}.`
    if (config.profile.identity || config.profile.identity_statement) ctx += ` Identity: ${config.profile.identity || config.profile.identity_statement}.`
    if (config.profile.northStar || config.profile.north_star) ctx += ` North Star: ${config.profile.northStar || config.profile.north_star}.`
    if (config.profile.values?.length) {
      const vals = Array.isArray(config.profile.values) ? config.profile.values.join(', ') : config.profile.values
      ctx += ` Values: ${vals}.`
    }
    parts.push(ctx)
  }

  // Past sessions
  if (config.pastContext) {
    parts.push(config.pastContext)
  }

  // Active commitments
  if (config.commitments?.length) {
    let ctx = 'ACTIVE COMMITMENTS (follow up):'
    for (const c of config.commitments.slice(0, 5)) {
      ctx += ` ${c.action || c.content} (${c.life_area || 'general'}).`
    }
    parts.push(ctx)
  }

  return parts.join('\n\n')
}
