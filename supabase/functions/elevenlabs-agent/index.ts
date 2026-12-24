import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Persistent agent ID - created once, reused with overrides
let persistentAgentId: string | null = null;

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

    // === Build the system prompt (shared with ai-coach) ===
    let promptSource = 'default'

    // Try to fetch the shared prompt from ai-coach
    let sharedPrompt = systemPrompt
    if (!sharedPrompt) {
      try {
        const supabaseUrl = Deno.env.get('SUPABASE_URL') || ''
        const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
        
        const aiCoachResponse = await fetch(`${supabaseUrl}/functions/v1/ai-coach`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${supabaseKey}`,
          },
          body: JSON.stringify({
            provider: provider || 'anthropic',
            model: model || '',
            buildPromptOnly: true,
            sessionType,
            discoveryNum,
            intensity,
            coachingStyle,
            duration,
            profile,
            pastContext,
            commitments,
            operatingModel,
          }),
        })
        
        if (aiCoachResponse.ok) {
          const aiCoachData = await aiCoachResponse.json()
          sharedPrompt = aiCoachData.systemPrompt || aiCoachData.prompt
          if (sharedPrompt) promptSource = 'ai-coach-shared'
        }
      } catch (e) {
        console.log('Failed to fetch shared prompt:', e.message)
      }
    }

    if (!sharedPrompt) {
      sharedPrompt = 'You are a personal mastery coach. Help the user explore their goals, values, and growth areas through thoughtful questions and reflective dialogue.'
    }

    // Add voice-specific instructions
    sharedPrompt += '\n\nYou are speaking out loud in a voice conversation. Keep responses concise and natural — like a real coaching session. Speak in complete but short sentences.'

    const finalFirstMessage = firstMessage || "Welcome. I'm your Personal Mastery coach. Let's begin today's session. What's on your mind?"
    const finalVoiceId = voiceId || 'pNInz6obpgDQGcFmaJgB' // Default: Adam

    // === Strategy: Create persistent agent once, reuse with overrides ===
    if (!persistentAgentId) {
      console.log('Creating persistent ElevenLabs agent...')
      
      const agentConfig = {
        name: 'academy-coach-persistent',
        conversation_config: {
          agent: {
            prompt: {
              prompt: 'You are a personal mastery coach.',
            },
            first_message: 'Welcome to your coaching session.',
            language: 'en',
          },
          tts: {
            voice_id: finalVoiceId,
          },
        },
        platform_settings: {
          auth: {
            enable_auth: false,
          },
        },
      }

      const createResponse = await fetch('https://api.elevenlabs.io/v1/convai/agents/create', {
        method: 'POST',
        headers: {
          'xi-api-key': elevenLabsKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(agentConfig),
      })

      if (!createResponse.ok) {
        const errorText = await createResponse.text()
        console.error('Agent creation failed:', createResponse.status, errorText)
        return new Response(
          JSON.stringify({ error: 'Failed to create ElevenLabs agent', details: errorText }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }

      const agentData = await createResponse.json()
      persistentAgentId = agentData.agent_id
      console.log('Persistent agent created:', persistentAgentId)

      // Wait for agent to become available
      await new Promise(resolve => setTimeout(resolve, 5000))
    }

    console.log('Returning persistent agent:', persistentAgentId, 'with prompt override length:', sharedPrompt.length)

    return new Response(
      JSON.stringify({
        agent_id: persistentAgentId,
        // Client will use agentId + overrides instead of signed_url
        use_overrides: true,
        prompt: sharedPrompt,
        firstMessage: finalFirstMessage,
        voiceId: finalVoiceId,
        promptSource,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-cache, no-store, must-revalidate' } }
    )

  } catch (error) {
    console.error('Error:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
