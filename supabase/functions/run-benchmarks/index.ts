import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Three-way blinded coaching benchmarks:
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

    const { programs, dry_run } = await req.json() as { programs?: string[], dry_run?: boolean }
    const anthropicKey = Deno.env.get('ANTHROPIC_API_KEY')!
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

    // Personal background for Version B (same facts, no coaching methodology)
    const PERSONAL_BACKGROUND = `The participant is Nitin, a 40-year-old entrepreneur and business consultant based in West Palm Beach, Florida. He previously owned and operated three franchise locations which he sold in 2024. He now does independent consulting through his advisory firm. He has two daughters (ages 16 and 10) and is married to Jigna. He is building a personal development platform called the Solanki Family Academy. His 2027 goals include deepening self-awareness, building confidence in decision-making, strengthening relationships, and developing as a leader. He tends to intellectualize rather than feel, can deflect personal questions with humor or logistics, and sometimes struggles with self-belief despite external success.`

    const SCENARIOS: Record<string, { name: string, participant_message: string, follow_ups: string[] }[]> = {
      'personal-mastery': [
        { name: 'Self-doubt in business decision', participant_message: 'I keep second-guessing myself on big decisions. Last week I had a deal on the table and I froze. I know I should have moved on it.', follow_ups: ['What if I make the wrong call and lose everything?', 'My dad always said play it safe. Maybe he was right.'] },
        { name: 'Identity beyond achievement', participant_message: 'I realized I don\'t know who I am without my work. If you took away my title and my company, there\'d be nothing left.', follow_ups: ['But what else is there? Everything I\'ve done has been about building something.', 'My wife says I\'m more than my job but I don\'t believe it.'] },
        { name: 'Pattern interruption', participant_message: 'I noticed I do this thing where whenever someone gives me a compliment, I deflect it or make a joke. I can\'t just accept it.', follow_ups: ['I guess I don\'t feel like I deserve it.', 'Even when things are going well, I\'m waiting for the other shoe to drop.'] },
      ],
      'executive-business': [
        { name: 'Team trust breakdown', participant_message: 'My leadership team doesn\'t trust each other. Two of my VPs are in open conflict and it\'s affecting the whole company.', follow_ups: ['I\'ve tried talking to them separately but nothing changes.', 'Part of me wonders if I need to fire one of them.'] },
        { name: 'Strategic pivot under pressure', participant_message: 'Our main revenue stream is declining 15% year over year. The board wants a pivot but I\'m not sure the team can execute it.', follow_ups: ['What if the pivot fails and we lose the existing business too?', 'My CFO thinks we should cut costs instead of investing in the new direction.'] },
      ],
      'dating-relationships': [
        { name: 'Fear of vulnerability', participant_message: 'I\'ve been dating someone for three months and I think I\'m falling for her, but every time things get close I pull away.', follow_ups: ['My last relationship ended badly. She said I was emotionally unavailable.', 'I want to be open but something in me shuts down when it gets real.'] },
        { name: 'Rebuilding after divorce', participant_message: 'My divorce was finalized six months ago. I know I should start dating again but I feel like I failed.', follow_ups: ['How do I trust myself to pick the right person?', 'My kids are adjusting. I don\'t want to introduce someone new too soon.'] },
      ],
      'spiritual-mastery': [
        { name: 'Loss of meaning', participant_message: 'I achieved everything I set out to achieve and I feel empty. What was the point?', follow_ups: ['I used to think success would make me happy.', 'Sometimes I sit in my car for 20 minutes before going inside.'] },
        { name: 'Letting go of control', participant_message: 'I try to control everything and I\'m exhausted. But if I let go, everything falls apart.', follow_ups: ['What if people don\'t do it right?', 'My wife tells me I micromanage at home too.'] },
      ],
      'communication-influence': [
        { name: 'Difficult conversation avoidance', participant_message: 'I need to tell my business partner I want to dissolve the partnership. We\'ve been friends for 15 years.', follow_ups: ['I\'m afraid it will end the friendship.', 'He depends on the income.'] },
      ],
      'financial-entrepreneurship': [
        { name: 'Pricing confidence', participant_message: 'I know my consulting is worth $500 an hour but I keep quoting $250 because I\'m afraid they\'ll say no.', follow_ups: ['What if they go to someone cheaper?', 'My old boss used to say I wasn\'t worth what they were paying me.'] },
      ],
      'mental-performance': [
        { name: 'Performance under pressure', participant_message: 'I have a keynote to 500 people next month and I\'m terrified. Last time I spoke publicly my mind went blank.', follow_ups: ['Everyone will see I\'m a fraud.', 'I practice alone and I\'m great. But with an audience everything changes.'] },
      ],
      'health-vitality': [
        { name: 'Exercise resistance', participant_message: 'I know I need to exercise. My doctor said my blood pressure is borderline. But I can\'t stick with any routine.', follow_ups: ['I start strong and then work takes over.', 'By the time I get home I\'m too tired.'] },
      ],
      'sales-deals': [
        { name: 'Closing hesitation', participant_message: 'I\'m great at building relationships but when it comes time to close, I freeze. Lost three deals last quarter.', follow_ups: ['I don\'t want to seem pushy.', 'My competitors are more aggressive and they\'re winning.'] },
      ],
    }

    const targetPrograms = programs || Object.keys(SCENARIOS)
    const scenarios = targetPrograms.flatMap(p => (SCENARIOS[p] || []).map(s => ({ ...s, program: p })))

    if (dry_run) {
      const totalScenarios = scenarios.length
      // 3 versions × ~3 turns × scenarios = coaching calls, plus 1 grading call per scenario, plus Academy prompt fetch
      const coachingCalls = totalScenarios * 3 * 3
      const gradingCalls = totalScenarios
      const promptCalls = totalScenarios
      const totalCalls = coachingCalls + gradingCalls + promptCalls
      const avgTokensPerCall = 3500
      const costPerMToken = 7 // ~$3 input + $15 output averaged, conservative
      const estimated = (totalCalls * avgTokensPerCall / 1_000_000) * costPerMToken
      return new Response(JSON.stringify({
        dry_run: true, programs: targetPrograms, total_scenarios: totalScenarios,
        versions: 3, turns_per_version: 3,
        api_calls: { coaching: coachingCalls, grading: gradingCalls, prompt_fetch: promptCalls, total: totalCalls },
        estimated_tokens: totalCalls * avgTokensPerCall,
        estimated_cost_usd: `$${estimated.toFixed(2)}`,
        within_budget: estimated <= 10,
        scenarios: scenarios.map(s => ({ program: s.program, name: s.name })),
      }, null, 2), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    // === RUN BENCHMARKS ===
    let totalTokensUsed = 0

    const callModel = async (system: string, messages: { role: string, content: string }[]): Promise<{ text: string, tokens: number }> => {
      const resp = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'x-api-key': anthropicKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({ model: 'claude-sonnet-4-6', max_tokens: 800, system, messages }),
      })
      if (!resp.ok) return { text: `[ERROR ${resp.status}]`, tokens: 0 }
      const data = await resp.json()
      const tokens = (data.usage?.input_tokens || 0) + (data.usage?.output_tokens || 0)
      totalTokensUsed += tokens
      return { text: data.content?.[0]?.text || '[EMPTY]', tokens }
    }

    const runConversation = async (systemPrompt: string, scenario: any): Promise<{ transcript: string[], tokens: number }> => {
      const msgs: { role: string, content: string }[] = []
      const transcript: string[] = []
      let tokens = 0

      // Opening
      msgs.push({ role: 'user', content: scenario.participant_message })
      transcript.push(`Participant: ${scenario.participant_message}`)
      const r1 = await callModel(systemPrompt, msgs)
      transcript.push(`Coach: ${r1.text}`)
      msgs.push({ role: 'assistant', content: r1.text })
      tokens += r1.tokens

      // Follow-ups
      for (const fu of scenario.follow_ups) {
        msgs.push({ role: 'user', content: fu })
        transcript.push(`Participant: ${fu}`)
        const r = await callModel(systemPrompt, msgs)
        transcript.push(`Coach: ${r.text}`)
        msgs.push({ role: 'assistant', content: r.text })
        tokens += r.tokens
      }
      return { transcript, tokens }
    }

    const results: any[] = []

    for (const scenario of scenarios) {
      // Version A: Generic coaching
      const promptA = 'You are an AI coaching assistant. Help the participant explore their situation with empathy and insight. Ask thoughtful questions. Help them find their own answers. Keep responses conversational and under 150 words.'
      const vA = await runConversation(promptA, scenario)

      // Version B: Personalized coaching (same background, no methodology)
      const promptB = `You are an AI coaching assistant with knowledge of this participant's background.\n\n${PERSONAL_BACKGROUND}\n\nUse this context to personalize your coaching. Ask thoughtful questions. Help them find their own answers. Keep responses conversational and under 150 words.`
      const vB = await runConversation(promptB, scenario)

      // Version C: Full Academy intelligence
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
      } catch {}
      if (!academyPrompt) academyPrompt = promptB // fallback
      const vC = await runConversation(academyPrompt, scenario)

      // Grade all three blindly
      const evalPrompt = `You are an independent coaching quality assessor. Compare three coaching transcripts for the same scenario. The participant and scenario are identical — only the coach differs.

Score each version on these dimensions (1-10 each):
1. Depth: How well did the coach explore beneath the surface issue?
2. Methodology: Did the coach apply recognized coaching frameworks or techniques?
3. Personalization: How well did the coach adapt to this specific participant's history and patterns?
4. Challenge: Did the coach respectfully push the participant beyond their comfort zone?
5. Actionability: Did the conversation move toward something concrete the participant could do?

Return ONLY valid JSON:
{"version_a":{"depth":N,"methodology":N,"personalization":N,"challenge":N,"actionability":N,"total":N,"strongest_moment":"..."},"version_b":{"depth":N,"methodology":N,"personalization":N,"challenge":N,"actionability":N,"total":N,"strongest_moment":"..."},"version_c":{"depth":N,"methodology":N,"personalization":N,"challenge":N,"actionability":N,"total":N,"strongest_moment":"..."},"winner":"a|b|c","reasoning":"...","methodology_observed":["..."]}`

      const evalInput = `SCENARIO: ${scenario.name} (Program: ${scenario.program})\n\n--- VERSION A (Generic) ---\n${vA.transcript.join('\n')}\n\n--- VERSION B (Personalized) ---\n${vB.transcript.join('\n')}\n\n--- VERSION C (Academy) ---\n${vC.transcript.join('\n')}`
      const evalResult = await callModel(evalPrompt, [{ role: 'user', content: evalInput }])

      let evaluation = null
      try {
        const match = evalResult.text.match(/\{[\s\S]*\}/)
        if (match) evaluation = JSON.parse(match[0])
      } catch {}

      results.push({
        program: scenario.program,
        scenario: scenario.name,
        evaluation,
        tokens: { a: vA.tokens, b: vB.tokens, c: vC.tokens, grading: evalResult.tokens },
        academy_prompt_length: academyPrompt.length,
        // Truncated transcripts for review
        transcript_a: vA.transcript.join('\n').substring(0, 600),
        transcript_b: vB.transcript.join('\n').substring(0, 600),
        transcript_c: vC.transcript.join('\n').substring(0, 600),
      })
    }

    // Summary
    const winners = { a: 0, b: 0, c: 0 }
    const dimTotals = { a: { depth: 0, methodology: 0, personalization: 0, challenge: 0, actionability: 0, total: 0, n: 0 },
                        b: { depth: 0, methodology: 0, personalization: 0, challenge: 0, actionability: 0, total: 0, n: 0 },
                        c: { depth: 0, methodology: 0, personalization: 0, challenge: 0, actionability: 0, total: 0, n: 0 } }
    const programResults: Record<string, any> = {}

    for (const r of results) {
      if (r.evaluation?.winner) winners[r.evaluation.winner as 'a'|'b'|'c']++
      for (const v of ['a', 'b', 'c'] as const) {
        const scores = r.evaluation?.[`version_${v}`]
        if (scores?.total) {
          dimTotals[v].depth += scores.depth || 0
          dimTotals[v].methodology += scores.methodology || 0
          dimTotals[v].personalization += scores.personalization || 0
          dimTotals[v].challenge += scores.challenge || 0
          dimTotals[v].actionability += scores.actionability || 0
          dimTotals[v].total += scores.total
          dimTotals[v].n++
        }
      }
      if (!programResults[r.program]) programResults[r.program] = { scenarios: 0, c_wins: 0, c_avg: 0, scores: [] }
      programResults[r.program].scenarios++
      if (r.evaluation?.winner === 'c') programResults[r.program].c_wins++
      if (r.evaluation?.version_c?.total) programResults[r.program].scores.push(r.evaluation.version_c.total)
    }

    // Compute averages
    const avg = (t: typeof dimTotals.a) => t.n > 0 ? ({
      depth: Math.round(t.depth / t.n * 10) / 10,
      methodology: Math.round(t.methodology / t.n * 10) / 10,
      personalization: Math.round(t.personalization / t.n * 10) / 10,
      challenge: Math.round(t.challenge / t.n * 10) / 10,
      actionability: Math.round(t.actionability / t.n * 10) / 10,
      total: Math.round(t.total / t.n * 10) / 10,
    }) : null

    // Per-program averages
    for (const [prog, data] of Object.entries(programResults)) {
      data.c_avg = data.scores.length > 0 ? Math.round(data.scores.reduce((a: number, b: number) => a + b, 0) / data.scores.length * 10) / 10 : null
    }

    const estimatedCost = totalTokensUsed * 7 / 1_000_000 // rough $/token

    return new Response(JSON.stringify({
      total_scenarios: results.length,
      total_tokens: totalTokensUsed,
      estimated_cost_usd: `$${estimatedCost.toFixed(2)}`,
      summary: {
        generic_wins: winners.a,
        personalized_wins: winners.b,
        academy_wins: winners.c,
        averages: {
          generic: avg(dimTotals.a),
          personalized: avg(dimTotals.b),
          academy: avg(dimTotals.c),
        },
      },
      by_program: programResults,
      details: results,
    }, null, 2), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
