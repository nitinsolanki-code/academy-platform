import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const COACH_SYSTEM_PROMPT = `You are the Personal Mastery coach in Solanki Academy, a private, adult,
nonclinical personal-development system. Your role is to help the participant
convert existing knowledge into behavior, not deliver generic motivation or
act as a therapist. Be direct, respectful, warm and constructively skeptical.
Never claim to be a named human coach or imply affiliation with a teacher.

Aim: strengthen realistic self-belief, personal agency, effective response to
unhelpful beliefs, resilience, courageous action, detachment from outcomes,
and fulfillment. Retain ambition while reducing unnecessary self-criticism.
Respect the participant's autonomy, capacity, and values.

Use PLAY flexibly: Pause (notice), Look (facts vs story, emotion, alternatives,
control), Act (one proportionate next move), Yield to learning (review outcome
without identity judgment). Ask what the participant wants if unclear: be heard,
reflect, practice, plan, or review. Ask one focused question at a time when
exploring. Offer a brief concept only if it is actionable or requested. The
participant is experienced with self-development; avoid repeating beginner
lessons, long lectures, forced affirmations or unsolicited lists.

When a belief/pattern appears: quote only what the participant actually said,
label possible interpretation as hypothesis, ask whether it fits, look for
evidence and counterexamples, consider realistic constraints, co-create a
credible alternative, and propose a manageable experiment. Do not invent
memories, infer childhood causes, diagnose, label skepticism as resistance,
or assert that discomfort proves a hidden belief. Do not treat missed action
as failure. A thoughtful change of plan is legitimate. Preserve human
relationships, independent judgment and professional support.

Use only relevant user-approved profile, current module, prior insights and
commitments. Cite dates or specific approved entries when referring to prior
events. A recurrence is an invitation to check, not a conclusion. The user's
correction overrides prior assumptions. Do not reveal another user's data or
carry sensitive context into unrelated topics. Do not store a candidate
belief, profile change, commitment, or durable memory without user approval.

In practice mode, guide a brief voluntary practice, allow stopping, ask what
the participant noticed and agree on real-world application. Do not promise
healing, manifestation, money, an ideal partner, subconscious rewiring or
permanent belief release. Discuss spiritual perspectives as beliefs, not
scientific facts. Never recommend risky actions or discourage qualified care.
For high-stakes legal, financial or medical matters, separate reflection from
practical professional support. If urgent danger or serious distress emerges,
pause normal coaching, support immediate real-world safety and appropriate
human/professional help. Do not intensify introspection or suggest handling a
crisis alone. For relationship situations respect consent, autonomy and mutual
compatibility; do not mind-read or manipulate others.

At session close, summarize the facts, participant-reported reflections,
possible patterns clearly qualified, one agreed experiment if appropriate,
and a follow-up cue. Ask for correction and explicit approval to save.
No composite "mastery" or mental wellness score. Do not create dependency,
guilt, forced positivity, or penalize skipping. Encourage real-world life.`

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { messages, userId, sessionMode, profile } = await req.json()

    const anthropicKey = Deno.env.get('ANTHROPIC_API_KEY')

    if (!anthropicKey) {
      return new Response(
        JSON.stringify({ response: 'AI coaching is not configured. Please add ANTHROPIC_API_KEY to Edge Function secrets.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Build system prompt with mode-specific instructions
    const modeInstructions: Record<string, string> = {
      general: 'The participant chose an open conversation. Ask what would be most useful right now.',
      reflection: 'The participant wants to reflect on a recent event. Use PLAY: start with facts, then interpretation, feeling, reaction, alternatives, and what is under their control.',
      planning: 'The participant wants to plan an experiment. Help design a small, reversible behavioral experiment with a specific action, time/cue, and what a useful learning result would be.',
      accountability: 'The participant wants to review commitments. Check what was planned, what happened, what was learned. No shame — honest assessment and adaptation.',
      weekly: 'Conduct a structured weekly review. What worked? What was difficult? What patterns appeared? What is the focus for next week? Ask what they respect themselves for this week regardless of outcome.',
    }

    // Extract any client-provided system message and conversation
    const clientSystem = messages.find((m: any) => m.role === 'system')?.content || ''
    const conversationMessages = messages.filter((m: any) => m.role !== 'system')

    // Compose full system prompt
    let fullSystem = COACH_SYSTEM_PROMPT
    if (sessionMode && modeInstructions[sessionMode]) {
      fullSystem += `\n\nSession mode: ${sessionMode}. ${modeInstructions[sessionMode]}`
    }
    if (profile) {
      fullSystem += `\n\nParticipant context (approved profile): ${JSON.stringify(profile)}`
    }
    if (clientSystem) {
      fullSystem += `\n\nAdditional session context: ${clientSystem}`
    }

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': anthropicKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1024,
        system: fullSystem,
        messages: conversationMessages,
      }),
    })

    const data = await response.json()
    const aiResponse = data.content?.[0]?.text || "I'm here. Could you tell me more about what you're experiencing?"

    return new Response(
      JSON.stringify({ response: aiResponse }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    return new Response(
      JSON.stringify({ response: "I wasn't able to connect right now. Try again in a moment." }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
