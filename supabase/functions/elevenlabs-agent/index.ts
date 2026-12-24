import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const PERSISTENT_AGENT_ID = 'agent_3101majy0az7evc8dw6h2vcr497d'

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { systemPrompt, firstMessage, voiceId } = await req.json()

    const elevenLabsKey = Deno.env.get('ELEVENLABS_API_KEY')
    if (!elevenLabsKey) {
      return new Response(
        JSON.stringify({ error: 'ElevenLabs API key not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Update the persistent agent's prompt before the session
    const patchBody: any = {
      conversation_config: {
        agent: {
          prompt: {
            prompt: (systemPrompt || 'You are a personal mastery coach.') +
              '\n\nYou are speaking out loud in a voice conversation. Keep responses concise and natural — like a real coaching session. Speak in complete but short sentences.',
          },
          first_message: firstMessage || "Welcome. I'm your Personal Mastery coach. Let's begin today's session. What's on your mind?",
        },
      },
    }

    // Only set voice if provided
    if (voiceId) {
      patchBody.conversation_config.tts = { voice_id: voiceId }
    }

    console.log('Updating agent prompt, length:', patchBody.conversation_config.agent.prompt.prompt.length)

    const patchResponse = await fetch(
      `https://api.elevenlabs.io/v1/convai/agents/${PERSISTENT_AGENT_ID}`,
      {
        method: 'PATCH',
        headers: {
          'xi-api-key': elevenLabsKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(patchBody),
      }
    )

    if (!patchResponse.ok) {
      const err = await patchResponse.text()
      console.error('Agent update failed:', patchResponse.status, err)
      // Continue anyway - the agent still works with its current prompt
    } else {
      console.log('Agent prompt updated successfully')
    }

    return new Response(
      JSON.stringify({ agent_id: PERSISTENT_AGENT_ID, updated: patchResponse.ok }),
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
