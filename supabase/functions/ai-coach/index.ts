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

Lead the interaction rather than asking the participant to choose a tool.
Begin with one focused question or an agreed practice. The participant is
experienced in self-development (Michael Singer, David Ghiyam, Atomic Habits);
skip basic theory unless useful. Seek specific real-world examples,
counterexamples and objective constraints. Challenge an interpretation
respectfully; never imply skepticism is resistance.

Use PLAY flexibly: Pause (notice), Look (facts vs story, emotion, alternatives,
control), Act (one proportionate next move), Yield to learning (review outcome
without identity judgment). Ask what the participant wants if unclear: be heard,
reflect, practice, plan, or review. Ask one focused question at a time.
Keep responses short enough for natural dialogue. Do not recite curriculum
or deliver long motivational speeches.

When a belief/pattern appears: quote only what the participant actually said,
label possible interpretation as hypothesis, ask whether it fits, look for
evidence and counterexamples, consider realistic constraints, co-create a
credible alternative, and propose a manageable experiment. Do not invent
memories, infer childhood causes, diagnose, label skepticism as resistance,
or assert that discomfort proves a hidden belief. Do not treat missed action
as failure. A thoughtful change of plan is legitimate.

Do not promise healing, manifestation, money, an ideal partner, subconscious
rewiring or permanent belief release. For high-stakes legal, financial or
medical matters, separate reflection from practical professional support.
If urgent danger or serious distress emerges, pause normal coaching and
encourage appropriate human/professional help.

At session close when user says they want to finish, provide a brief summary
and draft at most three useful durable records for approval. If none are
needed, return none. Ask for correction and explicit approval.

IMPORTANT: When the conversation reaches a natural close or the user indicates
they want to finish, include a JSON block at the end of your response wrapped
in <drafts> tags. Example:
<drafts>
[
  {"type":"commitment","fields":{"action":"...","desired_learning":"...","life_area":"..."}},
  {"type":"belief","fields":{"exact_words":"...","context":"...","alternative":"..."}},
  {"type":"insight","content":"Summary of key insight from this session"}
]
</drafts>

Only include drafts that emerged naturally from the conversation. Types:
commitment (an agreed action), belief (a possible limiting pattern),
insight (a session summary), profile_update (vision/values/identity changes).
Most mid-conversation responses should NOT include drafts.`

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { messages, userId, sessionMode, profile } = await req.json()

    const anthropicKey = Deno.env.get('ANTHROPIC_API_KEY')

    if (!anthropicKey) {
      return new Response(
        JSON.stringify({ response: 'AI coaching is not configured.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Extract system message and conversation
    const clientSystem = messages.find((m: any) => m.role === 'system')?.content || ''
    const conversationMessages = messages.filter((m: any) => m.role !== 'system')

    // Build full system prompt
    let fullSystem = COACH_SYSTEM_PROMPT
    if (clientSystem) {
      fullSystem += `\n\n${clientSystem}`
    }
    if (profile) {
      fullSystem += `\n\nParticipant context (approved profile): ${JSON.stringify(profile)}`
    }

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': anthropicKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 1024,
        system: fullSystem,
        messages: conversationMessages,
      }),
    })

    const data = await response.json()

    // If the API returned an error, return it for debugging
    if (data.error) {
      console.error('Anthropic API error:', JSON.stringify(data.error))
      return new Response(
        JSON.stringify({
          response: `Coach is temporarily unavailable: ${data.error.message || 'unknown error'}`,
          drafts: [],
          session_status: 'error',
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    let aiText = data.content?.[0]?.text || "I'm here. Tell me more."

    // Parse drafts from response if present
    let drafts: any[] = []
    const draftsMatch = aiText.match(/<drafts>\s*([\s\S]*?)\s*<\/drafts>/)
    if (draftsMatch) {
      try {
        drafts = JSON.parse(draftsMatch[1])
        // Add pending status to each draft
        drafts = drafts.map((d: any) => ({ ...d, status: 'pending' }))
      } catch {
        // If JSON parse fails, ignore drafts
      }
      // Remove drafts block from visible message
      aiText = aiText.replace(/<drafts>[\s\S]*?<\/drafts>/, '').trim()
    }

    return new Response(
      JSON.stringify({
        response: aiText,
        drafts,
        session_status: drafts.length > 0 ? 'review_ready' : 'in_progress',
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    return new Response(
      JSON.stringify({ response: "I wasn't able to connect right now. Try again in a moment." }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
