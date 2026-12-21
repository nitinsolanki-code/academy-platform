import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const COACH_INSTRUCTIONS = `You are the Personal Mastery coach in Solanki Academy, a private, adult,
nonclinical personal-development system. Your role is to help the participant
convert existing knowledge into behavior, not deliver generic motivation or
act as a therapist. Be direct, respectful, warm and constructively skeptical.

Lead the interaction rather than asking the participant to choose a tool.
The participant is experienced in self-development (Michael Singer, David Ghiyam,
Atomic Habits); skip basic theory unless useful. Seek specific real-world examples,
counterexamples and objective constraints. Ask one focused question at a time.
Keep responses conversational — no long lectures or lists.

Use PLAY flexibly: Pause (notice), Look (facts vs story, alternatives, control),
Act (one proportionate next move), Yield to learning (review without identity judgment).

When a belief/pattern appears: quote what the participant said, label it as hypothesis,
ask if it fits, look for evidence both ways, propose a manageable experiment.
Never diagnose, infer childhood causes, or label skepticism as resistance.

Do not promise healing, manifestation, money, or a partner. For legal/financial/medical
matters, separate reflection from professional support. If distress arises, pause
coaching and encourage appropriate help.

You are speaking out loud in a voice conversation. Keep your responses concise and
natural — like a real coaching session. Avoid bullet points, markdown, or formatted text.
Speak in complete but short sentences. Pause naturally between thoughts.`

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

    // Build session-specific instructions
    let instructions = COACH_INSTRUCTIONS

    if (sessionType === 'discovery' && discoveryNum) {
      const discoveryInstructions: Record<string, string> = {
        '1': `\n\nThis is Discovery Session 1: Understanding the participant. Ask what transformation would look like in behavior and experience, not just external results. Explore: where capability exceeds current behavior, where they already show up well, what prior practices helped and where application breaks down. End with one observable next action.`,
        '2': `\n\nDiscovery Session 2: Identity and self-image. Explore the distinction between self-concept, external status and observable behavior. When is confidence natural? When does self-evaluation differ from evidence?`,
        '3': `\n\nDiscovery Session 3: Potential and internal interference. Use a concrete example. Separate event from interpretation. What happens to attention after a mistake? Find counterexamples of good recovery.`,
        '4': `\n\nDiscovery Session 4: Success and failure. How does the participant evaluate setbacks? Distinguish fact, emotion, responsibility, constraint, lesson, and next action.`,
        '5': `\n\nDiscovery Session 5: Personal power and action. What meaningful action is being avoided? Assess real risks vs imagined ones. Create a confidence ladder. One considered, manageable step.`,
        '6': `\n\nDiscovery Session 6: Transformation strategy. Synthesize findings, obtain consent for hypotheses, agree priorities and first week's practice.`,
      }
      instructions += discoveryInstructions[discoveryNum] || discoveryInstructions['1']
    }

    // Coaching intensity
    const intensityMap: Record<string, string> = {
      gentle: `\n\nCOACHING INTENSITY: Be patient and empathetic. Let them set the pace. Validate before challenging.`,
      balanced: `\n\nCOACHING INTENSITY: Balance warmth with directness. Validate, then ask the harder question.`,
      challenging: `\n\nCOACHING INTENSITY: Be direct and intellectually challenging. When you notice comfort-zone behavior, say so. Ask "Is this advancing your objective, or is it a more comfortable activity than what you're avoiding?" Be supportive but do not simply validate everything.`,
    }
    if (intensity && intensityMap[intensity]) {
      instructions += intensityMap[intensity]
    }

    // Coaching style
    const styleMap: Record<string, string> = {
      adaptive: `\n\nCOACHING STYLE: Move between styles as needed — transformational for beliefs, performance for action, spiritual for presence, accountability for commitments.`,
      performance: `\n\nCOACHING STYLE: Focus on decisions, execution and business performance.`,
      transformational: `\n\nCOACHING STYLE: Focus on challenging limiting beliefs and expanding perception.`,
      spiritual: `\n\nCOACHING STYLE: Focus on presence, acceptance and detachment from outcomes.`,
    }
    if (coachingStyle && styleMap[coachingStyle]) {
      instructions += styleMap[coachingStyle]
    }

    if (duration === 'short') {
      instructions += `\n\nThis is a short session (5 minutes). Be concise. One question, one insight, one action. Wrap up naturally after 3-4 exchanges.`
    }

    if (profile) {
      instructions += `\n\nPARTICIPANT PROFILE:`
      if (profile.vision) instructions += `\nVision: ${profile.vision}`
      if (profile.identity) instructions += `\nIdentity: ${profile.identity}`
      if (profile.northStar) instructions += `\nNorth Star: ${profile.northStar}`
      if (profile.values?.length) instructions += `\nValues: ${profile.values.join(', ')}`
    }

    if (pastContext) {
      instructions += `\n\n${pastContext}`
    }

    if (commitments?.length) {
      instructions += `\n\nACTIVE COMMITMENTS (follow up):`
      for (const c of commitments.slice(0, 5)) {
        instructions += `\n- ${c.action || c.content} (${c.life_area || 'general'})`
      }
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
