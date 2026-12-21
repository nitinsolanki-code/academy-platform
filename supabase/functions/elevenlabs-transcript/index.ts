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
    const { conversationId } = await req.json()
    if (!conversationId) {
      return new Response(
        JSON.stringify({ error: 'conversationId required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const elevenLabsKey = Deno.env.get('ELEVENLABS_API_KEY')
    if (!elevenLabsKey) {
      return new Response(
        JSON.stringify({ error: 'ElevenLabs API key not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const response = await fetch(
      `https://api.elevenlabs.io/v1/convai/conversations/${conversationId}`,
      { headers: { 'xi-api-key': elevenLabsKey } }
    )

    if (!response.ok) {
      const errText = await response.text()
      console.error('ElevenLabs transcript fetch error:', response.status, errText)
      return new Response(
        JSON.stringify({ error: 'Failed to fetch transcript: ' + response.status }),
        { status: response.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const data = await response.json()
    console.log('ElevenLabs raw conversation keys:', Object.keys(data))
    console.log('ElevenLabs transcript field:', JSON.stringify(data.transcript)?.substring(0, 500))
    console.log('ElevenLabs metadata:', JSON.stringify(data.metadata)?.substring(0, 300))
    const transcript = (data.transcript || []).map((turn) => ({
      role: turn.role === 'agent' ? 'assistant' : 'user',
      content: turn.message || turn.text || '',
      timestamp: turn.time_in_call_secs || null,
    })).filter((t) => t.content.trim().length > 0)

    return new Response(
      JSON.stringify({
        transcript,
        analysis: data.analysis || null,
        duration: data.metadata?.call_duration_secs || null,
        messageCount: transcript.length,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    console.error('Transcript error:', error)
    return new Response(
      JSON.stringify({ error: 'Failed to fetch transcript' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
