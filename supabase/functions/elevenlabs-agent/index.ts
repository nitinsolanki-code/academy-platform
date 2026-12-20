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
    const { systemPrompt, firstMessage, sessionType, discoveryNum } = await req.json()

    const elevenLabsKey = Deno.env.get('ELEVENLABS_API_KEY')
    if (!elevenLabsKey) {
      return new Response(
        JSON.stringify({ error: 'ElevenLabs API key not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Create a conversational AI agent via ElevenLabs API
    const agentConfig = {
      conversation_config: {
        agent: {
          prompt: {
            prompt: systemPrompt || 'You are a personal development coach. Be direct, warm, and constructively skeptical.',
          },
          first_message: firstMessage || "Welcome. Let's begin today's coaching session.",
          language: 'en',
        },
        tts: {
          voice_id: 'pNInz6obpgDQGcFmaJgB', // Adam - warm male voice
        },
      },
    }

    // Try to get a signed URL for the conversation
    // First, create an agent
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

      // If agent creation fails, try getting a signed URL for a conversation directly
      const signedUrlResponse = await fetch('https://api.elevenlabs.io/v1/convai/conversation/get-signed-url', {
        method: 'GET',
        headers: {
          'xi-api-key': elevenLabsKey,
        },
      })

      if (signedUrlResponse.ok) {
        const signedData = await signedUrlResponse.json()
        return new Response(
          JSON.stringify({ signed_url: signedData.signed_url }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }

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
        headers: {
          'xi-api-key': elevenLabsKey,
        },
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

    return new Response(
      JSON.stringify({
        agent_id: agentId,
        signed_url: signedData.signed_url,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    console.error('ElevenLabs agent error:', error)
    return new Response(
      JSON.stringify({ error: 'Failed to set up voice agent' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
