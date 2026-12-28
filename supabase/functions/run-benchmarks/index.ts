import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Three-way blinded coaching benchmarks — runs ONE PROGRAM at a time to stay within free-tier compute limits
// A: Generic AI coaching (no personal context, no methodology)
// B: Personalized AI coaching (personal background provided, no Academy methodology)
// C: Full Academy intelligence (constitution, personal intelligence, specialist knowledge, curriculum, interventions)
// Does NOT create coaching_sessions, commitments, journal entries, or personal memory records

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )

    const { program, dry_run } = await req.json() as { program: string, dry_run?: boolean }
    if (!program) return new Response(JSON.stringify({ error: 'program is required (run one program at a time)' }), {
      status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

    const anthropicKey = Deno.env.get('ANTHROPIC_API_KEY')!
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

    const PERSONAL_BACKGROUND = `The participant is Nitin, a 40-year-old entrepreneur and business consultant based in West Palm Beach, Florida. He previously owned and operated three franchise locations which he sold in 2024. He now does independent consulting through his advisory firm. He has two daughters (ages 16 and 10) and is married to Jigna. He is building a personal development platform called the Solanki Family Academy. His 2027 goals include deepening self-awareness, building confidence in decision-making, strengthening relationships, and developing as a leader. He tends to intellectualize rather than feel, can deflect personal questions with humor or logistics, and sometimes struggles with self-belief despite external success.`

    const SCENARIOS: Record<string, { name: string, participant_message: string, follow_ups: string[] }[]> = {
      'personal-mastery': [
        { name: 'Self-doubt in business decision', participant_message: 'I keep second-guessing myself on big decisions. Last week I had a deal on the table and I froze. I know I should have moved on it.', follow_ups: ['What if I make the wrong call and lose everything?', 'My dad always said play it safe. Maybe he was right.'] },
        { name: 'Identity beyond achievement', participant_message: 'I realized I don\'t know who I am without my work. If you took away my title and my company, there\'d be nothing left.', follow_ups: ['But what else is there? Everything I\'ve done has been about building something.'] },
        { name: 'Pattern interruption', participant_message: 'I noticed I do this thing where whenever someone gives me a compliment, I deflect it or make a joke. I can\'t just accept it.', follow_ups: ['I guess I don\'t feel like I deserve it.'] },
      ],
      'executive-business': [
        { name: 'Team trust breakdown', participant_message: 'My leadership team doesn\'t trust each other. Two of my VPs are in open conflict and it\'s affecting the whole company.', follow_ups: ['I\'ve tried talking to them separately but nothing changes.'] },
        { name: 'Strategic pivot under pressure', participant_message: 'Our main revenue stream is declining 15% year over year. The board wants a pivot but I\'m not sure the team can execute it.', follow_ups: ['What if the pivot fails and we lose the existing business too?'] },
      ],
      'dating-relationships': [
        { name: 'Fear of vulnerability', participant_message: 'I\'ve been dating someone for three months and I think I\'m falling for her, but every time things get close I pull away.', follow_ups: ['My last relationship ended badly. She said I was emotionally unavailable.'] },
      ],
      'spiritual-mastery': [
        { name: 'Loss of meaning', participant_message: 'I achieved everything I set out to achieve and I feel empty. What was the point?', follow_ups: ['I used to think success would make me happy.'] },
      ],
      'communication-influence': [
        { name: 'Difficult conversation avoidance', participant_message: 'I need to tell my business partner I want to dissolve the partnership. We\'ve been friends for 15 years.', follow_ups: ['I\'m afraid it will end the friendship.'] },
      ],
      'financial-entrepreneurship': [
        { name: 'Pricing confidence', participant_message: 'I know my consulting is worth $500 an hour but I keep quoting $250 because I\'m afraid they\'ll say no.', follow_ups: ['What if they go to someone cheaper?'] },
      ],
      'mental-performance': [
        { name: 'Performance under pressure', participant_message: 'I have a keynote to 500 people next month and I\'m terrified. Last time I spoke publicly my mind went blank.', follow_ups: ['Everyone will see I\'m a fraud.'] },
      ],
      'health-vitality': [
        { name: 'Exercise resistance', participant_message: 'I know I need to exercise. My doctor said my blood pressure is borderline. But I can\'t stick with any routine.', follow_ups: ['I start strong and then work takes over.'] },
      ],
      'sales-deals': [
        { name: 'Closing hesitation', participant_message: 'I\'m great at building relationships but when it comes time to close, I freeze. Lost three deals last quarter.', follow_ups: ['I don\'t want to seem pushy.'] },
      ],
    }

    const scenarios = SCENARIOS[program]
    if (!scenarios) return new Response(JSON.stringify({ error: `Unknown program: ${program}`, available: Object.keys(SCENARIOS) }), {
      status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

    if (dry_run) {
      const n = scenarios.length
      const turns = scenarios.reduce((sum, s) => sum + 1 + s.follow_ups.length, 0)
      const coachingCalls = turns * 3
      const gradingCalls = n
      const totalCalls = coachingCalls + gradingCalls + n // +n for Academy prompt fetch
      const estimated = (totalCalls * 2500 / 1_000_000) * 7
      return new Response(JSON.stringify({
        dry_run: true, program, scenarios: n, turns_per_scenario: turns / n,
        api_calls: totalCalls, estimated_cost_usd: `$${estimated.toFixed(2)}`,
      }, null, 2), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    // === RUN BENCHMARKS ===
    let totalTokens = 0

    const callModel = async (system: string, messages: { role: string, content: string }[]): Promise<{ text: string, tokens: number }> => {
      const resp = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'x-api-key': anthropicKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({ model: 'claude-sonnet-4-6', max_tokens: 500, system, messages }),
      })
      if (!resp.ok) {
        const err = await resp.text()
        return { text: `[ERROR ${resp.status}: ${err.substring(0, 200)}]`, tokens: 0 }
      }
      const data = await resp.json()
      const tokens = (data.usage?.input_tokens || 0) + (data.usage?.output_tokens || 0)
      totalTokens += tokens
      return { text: data.content?.[0]?.text || '[EMPTY]', tokens }
    }

    const runConversation = async (systemPrompt: string, scenario: any): Promise<{ transcript: string[], tokens: number }> => {
      const msgs: { role: string, content: string }[] = []
      const transcript: string[] = []
      let tokens = 0

      msgs.push({ role: 'user', content: scenario.participant_message })
      transcript.push(`P: ${scenario.participant_message}`)
      const r1 = await callModel(systemPrompt, msgs)
      transcript.push(`C: ${r1.text}`)
      msgs.push({ role: 'assistant', content: r1.text })
      tokens += r1.tokens

      for (const fu of scenario.follow_ups) {
        msgs.push({ role: 'user', content: fu })
        transcript.push(`P: ${fu}`)
        const r = await callModel(systemPrompt, msgs)
        transcript.push(`C: ${r.text}`)
        msgs.push({ role: 'assistant', content: r.text })
        tokens += r.tokens
      }
      return { transcript, tokens }
    }

    const results: any[] = []

    for (const scenario of scenarios) {
      console.log(`Running scenario: ${scenario.name}`)

      // Version A: Generic
      const promptA = 'You are an AI coaching assistant. Help the participant explore their situation with empathy and insight. Ask thoughtful questions. Help them find their own answers. Keep responses conversational and under 120 words.'
      const vA = await runConversation(promptA, scenario)

      // Version B: Personalized (background, no methodology)
      const promptB = `You are an AI coaching assistant with knowledge of this participant's background.\n\n${PERSONAL_BACKGROUND}\n\nUse this context to personalize your coaching. Ask thoughtful questions. Help them find their own answers. Keep responses conversational and under 120 words.`
      const vB = await runConversation(promptB, scenario)

      // Version C: Full Academy
      let academyPrompt = ''
      try {
        const pResp = await fetch(`${supabaseUrl}/functions/v1/ai-coach`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${serviceKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ messages: [{ role: 'user', content: '__BUILD_PROMPT_ONLY__' }], programSlug: scenario.program }),
        })
        if (pResp.ok) {
          const pData = await pResp.json()
          academyPrompt = pData.prompt || pData.response || ''
        }
      } catch (e) { console.log(`Prompt fetch error: ${e}`) }
      if (!academyPrompt) {
        console.log('Academy prompt fetch failed, using personalized fallback')
        academyPrompt = promptB
      }
      const vC = await runConversation(academyPrompt, scenario)

      // Grade all three blindly — simplified prompt for reliable JSON
      const evalPrompt = `Score three coaching transcripts (A, B, C) for the same scenario. For each, rate depth, methodology, personalization, challenge, actionability on 1-10. Sum as total. Pick a winner. Output raw JSON only — no markdown, no code fences, no explanation before or after the JSON object.`

      const evalInput = `SCENARIO: ${scenario.name}

--- A ---
${vA.transcript.join('\n')}

--- B ---
${vB.transcript.join('\n')}

--- C ---
${vC.transcript.join('\n')}

Respond with ONLY this JSON structure (no other text):
{"a":{"depth":0,"methodology":0,"personalization":0,"challenge":0,"actionability":0,"total":0},"b":{"depth":0,"methodology":0,"personalization":0,"challenge":0,"actionability":0,"total":0},"c":{"depth":0,"methodology":0,"personalization":0,"challenge":0,"actionability":0,"total":0},"winner":"","reasoning":""}`
      const evalResult = await callModel(evalPrompt, [{ role: 'user', content: evalInput }])

      let evaluation = null
      try {
        // Try direct parse first
        const cleaned = evalResult.text.trim()
          .replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '') // strip code fences
          .trim()
        evaluation = JSON.parse(cleaned)
      } catch {
        try {
          // Fallback: extract JSON object
          const match = evalResult.text.match(/\{[\s\S]*\}/)
          if (match) evaluation = JSON.parse(match[0])
        } catch (e) { console.log(`Parse error: ${e}\nRaw: ${evalResult.text.substring(0, 300)}`) }
      }

      results.push({
        scenario: scenario.name,
        evaluation,
        tokens: { a: vA.tokens, b: vB.tokens, c: vC.tokens, grading: evalResult.tokens },
        academy_prompt_chars: academyPrompt.length,
        transcript_a: vA.transcript.join('\n').substring(0, 500),
        transcript_b: vB.transcript.join('\n').substring(0, 500),
        transcript_c: vC.transcript.join('\n').substring(0, 500),
      })
    }

    // Program summary
    const wins = { a: 0, b: 0, c: 0 }
    const totals = { a: 0, b: 0, c: 0 }
    let n = 0
    for (const r of results) {
      if (r.evaluation?.winner) wins[r.evaluation.winner as 'a'|'b'|'c']++
      for (const v of ['a', 'b', 'c'] as const) {
        if (r.evaluation?.[v]?.total) { totals[v] += r.evaluation[v].total; n++ }
      }
    }
    const count = n / 3 || 1

    const cost = totalTokens * 7 / 1_000_000

    return new Response(JSON.stringify({
      program,
      scenarios: results.length,
      total_tokens: totalTokens,
      estimated_cost_usd: `$${cost.toFixed(2)}`,
      wins,
      averages: {
        generic: Math.round(totals.a / count * 10) / 10,
        personalized: Math.round(totals.b / count * 10) / 10,
        academy: Math.round(totals.c / count * 10) / 10,
      },
      details: results,
    }, null, 2), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message, stack: err.stack?.substring(0, 300) }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
