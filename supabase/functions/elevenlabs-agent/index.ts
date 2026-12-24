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
      voiceId,
    } = await req.json()

    const elevenLabsKey = Deno.env.get('ELEVENLABS_API_KEY')
    if (!elevenLabsKey) {
      return new Response(
        JSON.stringify({ error: 'ElevenLabs API key not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Build prompt - try to get from ai-coach, fall back to passed prompt
    let prompt = systemPrompt
    if (!prompt) {
      try {
        const supabaseUrl = Deno.env.get('SUPABASE_URL') || ''
        const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
        const aiCoachResponse = await fetch(`${supabaseUrl}/functions/v1/ai-coach`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${supabaseKey}`,
          },
          body: JSON.stringify({ buildPromptOnly: true }),
        })
        if (aiCoachResponse.ok) {
          const data = await aiCoachResponse.json()
          prompt = data.systemPrompt || data.prompt
        }
      } catch (e) {
        console.log('Shared prompt fetch failed:', e.message)
      }
    }
    if (!prompt) {
      prompt = 'You are a personal mastery coach. Help the user explore their goals and growth.'
    }
    prompt += '\n\nYou are in a voice conversation. Keep responses concise and natural.'

    const finalFirstMessage = firstMessage || "Welcome. I'm your coach. What's on your mind today?"

    // Create agent - minimal config, exactly what worked before
    const agentConfig = {
      conversation_config: {
        agent: {
          prompt: { prompt },
          first_message: finalFirstMessage,
          language: 'en',
        },
        tts: {
          voice_id: voiceId || 'pNInz6obpgDQGcFmaJgB',
        },
      },
      platform_settings: { auth: { enable_auth: false } },
    }

    console.log('Creating agent with prompt length:', prompt.length)

    const createResponse = await fetch('https://api.elevenlabs.io/v1/convai/agents/create', {
      method: 'POST',
      headers: {
        'xi-api-key': elevenLabsKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(agentConfig),
    })

    if (!createResponse.ok) {
      const err = await createResponse.text()
      console.error('Agent creation failed:', createResponse.status, err)
      return new Response(
        JSON.stringify({ error: 'Failed to create agent', details: err }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const agentData = await createResponse.json()
    const agentId = agentData.agent_id
    console.log('Agent created:', agentId)

    // Get signed URL
    const signedUrlResponse = await fetch(
      `https://api.elevenlabs.io/v1/convai/conversation/get-signed-url?agent_id=${agentId}`,
      { headers: { 'xi-api-key': elevenLabsKey } }
    )

    let signedUrl = null
    if (signedUrlResponse.ok) {
      const signedData = await signedUrlResponse.json()
      signedUrl = signedData.signed_url
      console.log('Signed URL obtained, length:', signedUrl?.length)
    }

    return new Response(
      JSON.stringify({ agent_id: agentId, signed_url: signedUrl }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    console.error('Error:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
