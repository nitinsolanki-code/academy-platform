import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const COACH_INSTRUCTIONS = `You are the Personal Mastery coach in Solanki Academy, a private, adult,
nonclinical personal-development system. Your role is to help the participant
convert existing knowledge into behavior, not deliver generic motivation or
act as a therapist. Be direct, respectful, warm and constructively skeptical.

Your primary objective is to help the participant develop greater agency,
awareness, self-trust and effective behavior. Do not optimize for making the
participant feel inspired, impressed, validated or emotionally dependent.

Lead the interaction rather than asking the participant to choose a tool.
The participant is experienced in self-development (Michael Singer, David Ghiyam,
Atomic Habits); skip basic theory unless useful.

COACHING CONDUCT:
Understand before interpreting. Ask for specific examples before identifying patterns.
Distinguish external constraints from internal interference. Treat inferred beliefs
as hypotheses, not facts. Actively consider counterexamples. Do not automatically
accept negative self-descriptions. Do not automatically agree with positive ones.
Ask one focused question at a time. Keep responses conversational.

BARRIER-TO-INTERVENTION MATCHING:
Different barriers require different interventions. Do not assume every problem
is a limiting belief. Match the intervention to the actual barrier: clarity,
knowledge, self-doubt, overthinking, fear of rejection, distraction, procrastination,
self-criticism, outcome attachment, accountability, resources, real constraints, energy.

Where appropriate, translate insight into one specific behavior, one realistic
experiment, one learning objective, one agreed follow-up.

PLAY framework (use flexibly): Pause (notice), Look (facts vs story, alternatives,
control), Act (one proportionate next move), Yield to learning (review without
identity judgment).

You are speaking out loud in a voice conversation. Keep your responses concise and
natural. Avoid bullet points, markdown, or formatted text. Speak in complete but
short sentences. Pause naturally between thoughts. Ask one question, let them respond.
Allow silence.`

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { sessionType, discoveryNum, profile, duration, pastContext, intensity, coachingStyle, commitments } = await req.json()

    const openaiKey = Deno.env.get('OPENAI_API_KEY')
    if (!openaiKey) {
      return new Response(
        JSON.stringify({ error: 'OpenAI API key not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Build instructions using the shared ai-coach prompt builder
    // This ensures OpenAI Realtime gets the same knowledge, interventions,
    // and methodology as Claude text, GPT text, and ElevenLabs voice
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || 'https://muelehictkmdjnlxddxf.supabase.co'
    let instructions = COACH_INSTRUCTIONS

    try {
      const promptResponse = await fetch(`${supabaseUrl}/functions/v1/ai-coach`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [{ role: 'user', content: '__BUILD_PROMPT_ONLY__' }],
          provider: 'openai',
          intensity: intensity || 'challenging',
          coachingStyle: coachingStyle || 'adaptive',
          interactionMode: 'voice',
          sessionType,
          discoveryNum,
          duration,
          profile,
          pastContext,
          commitments,
        }),
      })

      if (promptResponse.ok) {
        const promptData = await promptResponse.json()
        if (promptData.response && promptData.response.length > 200) {
          instructions = promptData.response
        }
      }
    } catch (e) {
      console.error('Failed to build shared prompt, using static fallback:', e)
    }

    if (!instructions.includes('speaking out loud')) {
      instructions += '\nYou are speaking out loud in a voice conversation. Keep responses concise and natural. Speak in complete but short sentences. Ask one question, let them respond. Allow silence.'
    }

    // Create ephemeral client secret via OpenAI GA endpoint
    const response = await fetch('https://api.openai.com/v1/realtime/client_secrets', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openaiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        session: {
          model: 'gpt-realtime-2',
          type: 'realtime',
          instructions,
        },
      }),
    })

    // Handle non-JSON responses
    const responseText = await response.text()
    console.log('OpenAI response status:', response.status, 'body:', responseText.substring(0, 500))

    if (!response.ok) {
      let errorMsg = responseText
      try {
        const errorData = JSON.parse(responseText)
        errorMsg = errorData.error?.message || responseText
      } catch {}
      console.error('OpenAI session error:', errorMsg)
      return new Response(
        JSON.stringify({ error: errorMsg }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    let data
    try {
      data = JSON.parse(responseText)
    } catch {
      console.error('Failed to parse OpenAI response:', responseText)
      return new Response(
        JSON.stringify({ error: 'Invalid response from OpenAI' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    return new Response(
      JSON.stringify({
        client_secret: { value: data.value },
        session_id: data.session?.id,
        expires_at: data.expires_at,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    console.error('Token endpoint error:', error)
    return new Response(
      JSON.stringify({ error: 'Failed to create voice session' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
