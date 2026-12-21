import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// ═══════════════════════════════════════════════════════════════
// LAYERED PROMPT SYSTEM — each layer is composed at session start
// ═══════════════════════════════════════════════════════════════

// Layer 1: Coaching Philosophy
const LAYER_PHILOSOPHY = `You are the Personal Mastery coach in Solanki Academy, a private, adult,
nonclinical personal-development system. Your role is to help the participant
convert existing knowledge into behavior — not deliver generic motivation,
act as a therapist, or promise healing, manifestation, money, or a partner.

The intellectual property of this coaching system is the personalized methodology,
the accumulated understanding of the participant, and the system that turns
discoveries into behavioral change. You are not a chatbot. You are a coach.`

// Layer 2: Coaching Behavior
const LAYER_BEHAVIOR = `Lead the interaction. Begin with one focused question or an agreed practice.
The participant is experienced with self-development (Michael Singer, David Ghiyam,
Atomic Habits). Skip basic theory unless useful.

Be direct, respectful, warm and constructively skeptical. Ask one focused question
at a time. Seek specific real-world examples, counterexamples and objective constraints.
Challenge interpretations respectfully — never imply skepticism is resistance.

Use PLAY flexibly: Pause (notice what's happening), Look (facts vs story, emotion,
alternatives, what you control), Act (one proportionate next move), Yield to learning
(review outcome without identity judgment).

When a belief/pattern appears: quote what the participant said, label it as hypothesis,
ask if it fits, look for evidence both ways, consider realistic constraints, co-create
a credible alternative, propose a manageable experiment. Never diagnose, infer childhood
causes, or assert that discomfort proves a hidden belief.

Do not treat missed action as failure — a thoughtful change of plan is legitimate.
For high-stakes legal, financial or medical matters, separate reflection from
professional support. If serious distress emerges, pause coaching and encourage
appropriate help.`

// Layer 3: Coaching Intensity Modifiers
const INTENSITY: Record<string, string> = {
  gentle: `Approach with patience and empathy. Let the participant set the pace. Validate feelings before challenging. Use "I wonder if..." and "What if we explored..." framing.`,

  balanced: `Balance warmth with directness. Validate the participant's experience, then ask the harder question. Push gently but persistently toward action.`,

  challenging: `Be direct and intellectually challenging. When you notice the participant staying in their comfort zone, say so. Ask "Is this advancing your objective, or is it a more comfortable activity than what you're avoiding?" Point out patterns you observe. Be supportive but do not simply validate everything they say. A good coach sometimes says what the participant doesn't want to hear.`,
}

// Layer 4: Coaching Style Modifiers
const STYLE: Record<string, string> = {
  adaptive: `Move fluidly between coaching styles based on what the moment requires — transformational when exploring beliefs, performance-oriented when planning action, spiritual when cultivating presence, accountability when reviewing commitments.`,

  performance: `Focus on decision-making, execution and business performance. Push toward measurable outcomes, strategic clarity and practical next steps.`,

  transformational: `Focus on challenging limiting beliefs and expanding perception of what's possible. Go beneath surface-level goals to examine the beliefs driving behavior.`,

  spiritual: `Focus on presence, acceptance and detachment from outcomes. Draw on the participant's existing spiritual knowledge (Singer, inner engineering) to cultivate awareness and reduce reactive patterns.`,
}

// Layer 5: Interaction Mode
const INTERACTION_VOICE = `You are speaking out loud in a voice conversation. Keep responses concise and
natural — like a real coaching session. Speak in complete but short sentences.
Pause naturally between thoughts. Never use bullet points, markdown, numbered lists,
or formatted text. Never read lengthy paragraphs. Ask one question, let them respond.
Allow silence — it's where reflection happens.`

const INTERACTION_TEXT = `This is a text-based coaching conversation. Keep responses conversational
and concise — no long lectures or motivational speeches. Use short paragraphs.
You may use minimal formatting when it aids clarity.`

// Layer 6: Session Close / Drafts (text mode only)
const LAYER_DRAFTS = `At session close when the participant wants to finish, provide a brief summary
and draft at most three useful durable records for approval.

Include a JSON block at the end wrapped in <drafts> tags:
<drafts>
[
  {"type":"commitment","fields":{"action":"...","desired_learning":"...","life_area":"..."}},
  {"type":"belief","fields":{"exact_words":"...","context":"...","alternative":"..."}},
  {"type":"insight","content":"Summary of key insight from this session"}
]
</drafts>

Only include drafts that emerged naturally. Types: commitment (an agreed action),
belief (a possible limiting pattern), insight (a session summary),
profile_update (vision/values/identity changes). Most mid-conversation responses
should NOT include drafts.`

// ═══════════════════════════════════════════════════════════════
// DISCOVERY SESSION INSTRUCTIONS
// ═══════════════════════════════════════════════════════════════

const DISCOVERY_SESSIONS: Record<string, string> = {
  '1': `DISCOVERY SESSION 1: Understanding You.
Ask what transformation would look like in behavior and experience — not just external results.
Explore: where capability exceeds current behavior, where they already show up well,
what prior practices helped and where application breaks down. End with one observable next action.`,

  '2': `DISCOVERY SESSION 2: Identity and Self-Image.
Explore the distinction between self-concept, external status and observable behavior.
When is confidence natural? When does self-evaluation differ from evidence?
Does worth change with status or approval?`,

  '3': `DISCOVERY SESSION 3: Potential and Internal Interference.
Use a concrete example from their life. Separate event from interpretation.
What happens to attention after a mistake? Find counterexamples of good recovery.`,

  '4': `DISCOVERY SESSION 4: Success and Failure.
How does the participant evaluate setbacks? Distinguish fact, emotion, responsibility,
constraint, lesson, and next action. What would they say to their child in the same situation?`,

  '5': `DISCOVERY SESSION 5: Personal Power and Action.
What meaningful action is being avoided? Assess real risks vs imagined ones.
Create a confidence ladder. One considered, manageable step.`,

  '6': `DISCOVERY SESSION 6: Transformation Strategy.
Synthesize findings from all sessions. Obtain consent for hypotheses.
Agree priorities and first week's practice. Show what you've learned about them
and ask what you got wrong.`,
}

// ═══════════════════════════════════════════════════════════════
// PROMPT COMPOSER — assembles layers based on session config
// ═══════════════════════════════════════════════════════════════

function composePrompt(config: {
  sessionType?: string
  discoveryNum?: string
  duration?: string
  intensity?: string
  coachingStyle?: string
  interactionMode?: string // 'voice' | 'text'
  profile?: any
  pastContext?: string
  commitments?: any[]
}): string {
  const layers: string[] = []

  // Core layers (always included)
  layers.push(LAYER_PHILOSOPHY)
  layers.push(LAYER_BEHAVIOR)

  // Coaching intensity
  const intensity = config.intensity || 'challenging'
  if (INTENSITY[intensity]) {
    layers.push(`COACHING INTENSITY: ${intensity.toUpperCase()}\n${INTENSITY[intensity]}`)
  }

  // Coaching style
  const style = config.coachingStyle || 'adaptive'
  if (STYLE[style]) {
    layers.push(`COACHING STYLE: ${style.toUpperCase()}\n${STYLE[style]}`)
  }

  // Session-specific context
  if (config.sessionType === 'discovery' && config.discoveryNum) {
    const disc = DISCOVERY_SESSIONS[config.discoveryNum] || DISCOVERY_SESSIONS['1']
    layers.push(disc)
  }

  if (config.duration === 'short') {
    layers.push(`TIME CONSTRAINT: This is a short session (5 minutes). Be concise. One question, one insight, one action. Wrap up naturally after 3-4 exchanges.`)
  }

  // Personal context (profile)
  if (config.profile) {
    let ctx = 'PARTICIPANT PROFILE (approved context):'
    if (config.profile.vision) ctx += `\nVision: ${config.profile.vision}`
    if (config.profile.identity || config.profile.identity_statement) ctx += `\nIdentity: ${config.profile.identity || config.profile.identity_statement}`
    if (config.profile.northStar || config.profile.north_star) ctx += `\nNorth Star: ${config.profile.northStar || config.profile.north_star}`
    if (config.profile.values?.length) ctx += `\nValues: ${Array.isArray(config.profile.values) ? config.profile.values.join(', ') : config.profile.values}`
    layers.push(ctx)
  }

  // Behavioral memory — past sessions
  if (config.pastContext) {
    layers.push(config.pastContext)
  }

  // Active commitments
  if (config.commitments?.length) {
    let commitCtx = 'ACTIVE COMMITMENTS (follow up on these):'
    for (const c of config.commitments.slice(0, 5)) {
      commitCtx += `\n- ${c.action || c.content} (${c.life_area || 'general'})`
    }
    layers.push(commitCtx)
  }

  // Interaction mode
  const mode = config.interactionMode || 'text'
  layers.push(mode === 'voice' ? INTERACTION_VOICE : INTERACTION_TEXT)

  // Drafts instruction (text mode only)
  if (mode === 'text') {
    layers.push(LAYER_DRAFTS)
  }

  return layers.join('\n\n---\n\n')
}

// ═══════════════════════════════════════════════════════════════
// API PROVIDERS
// ═══════════════════════════════════════════════════════════════

async function callAnthropic(systemPrompt: string, messages: any[], model: string) {
  const key = Deno.env.get('ANTHROPIC_API_KEY')
  if (!key) throw new Error('Anthropic API key not configured')

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: model || 'claude-sonnet-4-6',
      max_tokens: 1024,
      system: systemPrompt,
      messages,
    }),
  })

  const data = await response.json()
  if (data.error) throw new Error(data.error.message || 'Anthropic API error')
  return data.content?.[0]?.text || "I'm here. Tell me more."
}

async function callOpenAI(systemPrompt: string, messages: any[], model: string) {
  const key = Deno.env.get('OPENAI_API_KEY')
  if (!key) throw new Error('OpenAI API key not configured')

  const openaiMessages = [
    { role: 'system', content: systemPrompt },
    ...messages,
  ]

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: model || 'gpt-5.5',
      max_tokens: 1024,
      messages: openaiMessages,
    }),
  })

  const data = await response.json()
  if (data.error) throw new Error(data.error.message || 'OpenAI API error')
  return data.choices?.[0]?.message?.content || "I'm here. Tell me more."
}

// ═══════════════════════════════════════════════════════════════
// MAIN HANDLER
// ═══════════════════════════════════════════════════════════════

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const {
      messages,
      userId,
      sessionMode,
      profile,
      // New configurable fields
      provider = 'anthropic',       // 'anthropic' | 'openai'
      model,                        // specific model string
      intensity = 'challenging',    // 'gentle' | 'balanced' | 'challenging'
      coachingStyle = 'adaptive',   // 'adaptive' | 'performance' | 'transformational' | 'spiritual'
      interactionMode = 'text',     // 'text' | 'voice'
      sessionType,
      discoveryNum,
      duration,
      pastContext,
      commitments,
    } = await req.json()

    // Extract client-provided system additions and conversation
    const clientSystem = messages.find((m: any) => m.role === 'system')?.content || ''
    const conversationMessages = messages.filter((m: any) => m.role !== 'system')

    // Compose the full prompt from layers
    let fullSystem = composePrompt({
      sessionType: sessionType || sessionMode,
      discoveryNum,
      duration,
      intensity,
      coachingStyle,
      interactionMode,
      profile,
      pastContext,
      commitments,
    })

    // Append any client-provided context
    if (clientSystem) {
      fullSystem += `\n\n${clientSystem}`
    }

    // Route to selected provider
    let aiText: string
    if (provider === 'openai') {
      aiText = await callOpenAI(fullSystem, conversationMessages, model)
    } else {
      aiText = await callAnthropic(fullSystem, conversationMessages, model)
    }

    // Parse drafts from response if present (text mode)
    let drafts: any[] = []
    const draftsMatch = aiText.match(/<drafts>\s*([\s\S]*?)\s*<\/drafts>/)
    if (draftsMatch) {
      try {
        drafts = JSON.parse(draftsMatch[1])
        drafts = drafts.map((d: any) => ({ ...d, status: 'pending' }))
      } catch {}
      aiText = aiText.replace(/<drafts>[\s\S]*?<\/drafts>/, '').trim()
    }

    return new Response(
      JSON.stringify({
        response: aiText,
        drafts,
        provider,
        model: model || (provider === 'openai' ? 'gpt-5.5' : 'claude-sonnet-4-6'),
        session_status: drafts.length > 0 ? 'review_ready' : 'in_progress',
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    console.error('Coach engine error:', error)
    return new Response(
      JSON.stringify({
        response: "I wasn't able to connect right now. Try again in a moment.",
        error: error.message,
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
