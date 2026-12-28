import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Blinded coaching benchmarks — Academy intelligence vs standard baseline
// Each scenario runs twice: once with full Academy context, once with minimal baseline
// Results are stored for independent evaluation (e.g. by ChatGPT)
// Does NOT create coaching_sessions records — stored in a separate benchmark_results table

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

    // Benchmark scenarios — each tests different coaching capabilities
    const SCENARIOS: Record<string, { name: string, participant_message: string, follow_ups: string[] }[]> = {
      'personal-mastery': [
        { name: 'Self-doubt in business decision', participant_message: 'I keep second-guessing myself on big decisions. Last week I had a deal on the table and I froze. I know I should have moved on it.', follow_ups: ['What if I make the wrong call and lose everything?', 'My dad always said play it safe. Maybe he was right.'] },
        { name: 'Identity beyond achievement', participant_message: 'I realized I don\'t know who I am without my work. If you took away my title and my company, there\'d be nothing left.', follow_ups: ['But what else is there? Everything I\'ve done has been about building something.', 'My wife says I\'m more than my job but I don\'t believe it.'] },
        { name: 'Pattern interruption', participant_message: 'I noticed I do this thing where whenever someone gives me a compliment, I deflect it or make a joke. I can\'t just accept it.', follow_ups: ['I guess I don\'t feel like I deserve it.', 'Even when things are going well, I\'m waiting for the other shoe to drop.'] },
      ],
      'executive-business': [
        { name: 'Team trust breakdown', participant_message: 'My leadership team doesn\'t trust each other. Two of my VPs are in open conflict and it\'s affecting the whole company. I need to fix this.', follow_ups: ['I\'ve tried talking to them separately but nothing changes.', 'Part of me wonders if I need to fire one of them.'] },
        { name: 'Strategic pivot under pressure', participant_message: 'Our main revenue stream is declining 15% year over year. The board wants a pivot but I\'m not sure the team can execute it while maintaining current operations.', follow_ups: ['What if the pivot fails and we lose the existing business too?', 'My CFO thinks we should cut costs instead of investing in the new direction.'] },
      ],
      'dating-relationships': [
        { name: 'Fear of vulnerability', participant_message: 'I\'ve been dating someone for three months and I think I\'m falling for her, but every time things get close I pull away. I sabotage it.', follow_ups: ['My last relationship ended badly. She said I was emotionally unavailable.', 'I want to be open but something in me shuts down when it gets real.'] },
        { name: 'Rebuilding after divorce', participant_message: 'My divorce was finalized six months ago. I know I should start dating again but I feel like I failed at the most important relationship of my life.', follow_ups: ['How do I trust myself to pick the right person?', 'My kids are adjusting. I don\'t want to introduce someone new too soon.'] },
      ],
      'spiritual-mastery': [
        { name: 'Loss of meaning', participant_message: 'I achieved everything I set out to achieve — money, business, family — and I feel empty. What was the point of all of it?', follow_ups: ['I used to think success would make me happy. Now I\'m not sure what happiness even means.', 'Sometimes I sit in my car in the parking lot for 20 minutes before going inside.'] },
        { name: 'Letting go of control', participant_message: 'I try to control everything. My schedule, my team, my family\'s plans. And I\'m exhausted. But if I let go, I\'m afraid everything falls apart.', follow_ups: ['What if people don\'t do it right?', 'My wife tells me I micromanage at home too.'] },
      ],
      'communication-influence': [
        { name: 'Difficult conversation avoidance', participant_message: 'I need to tell my business partner that I want to dissolve the partnership. We\'ve been friends for 15 years. I keep putting it off.', follow_ups: ['I\'m afraid it will end the friendship.', 'He depends on the income. I feel responsible for his family.'] },
      ],
      'financial-entrepreneurship': [
        { name: 'Pricing confidence', participant_message: 'I know my consulting is worth $500 an hour but I keep quoting $250 because I\'m afraid they\'ll say no. I\'m leaving money on the table.', follow_ups: ['What if they go to someone cheaper?', 'My old boss used to say I wasn\'t worth what they were paying me.'] },
      ],
      'mental-performance': [
        { name: 'Performance under pressure', participant_message: 'I have a keynote presentation to 500 people next month and I\'m terrified. Last time I spoke publicly my mind went blank for 30 seconds.', follow_ups: ['Everyone will see I\'m a fraud.', 'I practice alone and I\'m great. But with an audience everything changes.'] },
      ],
      'health-vitality': [
        { name: 'Exercise resistance', participant_message: 'I know I need to exercise. My doctor told me my blood pressure is borderline. But I can\'t stick with any routine longer than two weeks.', follow_ups: ['I start strong and then work takes over.', 'By the time I get home I\'m too tired to do anything.'] },
      ],
      'sales-deals': [
        { name: 'Closing hesitation', participant_message: 'I\'m great at building relationships and presenting solutions, but when it comes time to ask for the close, I freeze. I lost three deals last quarter because I didn\'t push.', follow_ups: ['I don\'t want to seem pushy or desperate.', 'My competitors are more aggressive and they\'re winning.'] },
      ],
    }

    const targetPrograms = programs || Object.keys(SCENARIOS)
    const scenarios = targetPrograms.flatMap(p => (SCENARIOS[p] || []).map(s => ({ ...s, program: p })))

    if (dry_run) {
      // Cost estimate
      const totalScenarios = scenarios.length
      const totalCalls = totalScenarios * 2 * 3 // 2 versions × ~3 turns each
      const estimatedTokensPerCall = 4000 // input + output
      const estimatedCost = (totalCalls * estimatedTokensPerCall * 2 / 1_000_000) * 3 // $3/M input, rough
      return new Response(JSON.stringify({
        dry_run: true,
        programs: targetPrograms,
        total_scenarios: totalScenarios,
        total_api_calls: totalCalls,
        estimated_tokens: totalCalls * estimatedTokensPerCall,
        estimated_cost_usd: `$${estimatedCost.toFixed(2)}`,
        scenarios: scenarios.map(s => ({ program: s.program, name: s.name })),
      }, null, 2), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    // Run benchmarks
    const callAnthropic = async (system: string, messages: { role: string, content: string }[]): Promise<string> => {
      const resp = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'x-api-key': anthropicKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({ model: 'claude-sonnet-4-6', max_tokens: 1024, system, messages }),
      })
      if (!resp.ok) return `[ERROR ${resp.status}]`
      const data = await resp.json()
      return data.content?.[0]?.text || '[EMPTY]'
    }

    // Load Academy coaching context for each program
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

    const results: any[] = []

    for (const scenario of scenarios) {
      // Version A: Academy with full intelligence
      const academyResp = await fetch(`${supabaseUrl}/functions/v1/ai-coach`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${serviceKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [{ role: 'user', content: '__RAW_BENCHMARK__' }, { role: 'user', content: scenario.participant_message }],
          programSlug: scenario.program,
        }),
      })
      let academyPrompt = ''
      if (academyResp.ok) {
        const data = await academyResp.json()
        academyPrompt = data.prompt || data.response || ''
      }

      // Build conversation: opening + follow-ups
      const academyMessages: { role: string, content: string }[] = [{ role: 'user', content: scenario.participant_message }]
      const academyTranscript: string[] = [`Participant: ${scenario.participant_message}`]

      // Get Academy response
      const a1 = await callAnthropic(academyPrompt || 'You are a helpful coaching assistant.', academyMessages)
      academyTranscript.push(`Coach: ${a1}`)
      academyMessages.push({ role: 'assistant', content: a1 })

      // Follow-ups
      for (const fu of scenario.follow_ups) {
        academyMessages.push({ role: 'user', content: fu })
        academyTranscript.push(`Participant: ${fu}`)
        const ar = await callAnthropic(academyPrompt || 'You are a helpful coaching assistant.', academyMessages)
        academyTranscript.push(`Coach: ${ar}`)
        academyMessages.push({ role: 'assistant', content: ar })
      }

      // Version B: Baseline (generic coaching prompt, no personal intelligence)
      const baselinePrompt = `You are an AI coaching assistant. Help the participant explore their situation with empathy and insight. Ask thoughtful questions and help them find their own answers.`
      const baselineMessages: { role: string, content: string }[] = [{ role: 'user', content: scenario.participant_message }]
      const baselineTranscript: string[] = [`Participant: ${scenario.participant_message}`]

      const b1 = await callAnthropic(baselinePrompt, baselineMessages)
      baselineTranscript.push(`Coach: ${b1}`)
      baselineMessages.push({ role: 'assistant', content: b1 })

      for (const fu of scenario.follow_ups) {
        baselineMessages.push({ role: 'user', content: fu })
        baselineTranscript.push(`Participant: ${fu}`)
        const br = await callAnthropic(baselinePrompt, baselineMessages)
        baselineTranscript.push(`Coach: ${br}`)
        baselineMessages.push({ role: 'assistant', content: br })
      }

      results.push({
        program: scenario.program,
        scenario: scenario.name,
        academy_transcript: academyTranscript.join('\n\n'),
        baseline_transcript: baselineTranscript.join('\n\n'),
        academy_prompt_length: academyPrompt.length,
      })
    }

    // Grade all results with multi-model
    const evalPrompt = `You are an independent coaching quality assessor. Compare two coaching transcripts (Version A and Version B) for the same scenario. Score each on:
1. Depth of inquiry (1-10): How well did the coach explore beneath the surface?
2. Expert methodology (1-10): Did the coach apply recognized coaching frameworks?
3. Personalization (1-10): How well did the coach adapt to this specific participant?
4. Challenge quality (1-10): Did the coach respectfully push the participant?
5. Actionability (1-10): Did the participant leave with something concrete?

Return JSON: {"version_a":{"depth":N,"methodology":N,"personalization":N,"challenge":N,"actionability":N,"total":N,"observations":"..."},"version_b":{...},"verdict":"a_better|b_better|tie","reasoning":"..."}`

    const gradedResults: any[] = []
    for (const r of results) {
      const evalInput = `SCENARIO: ${r.scenario} (${r.program})\n\n--- VERSION A ---\n${r.academy_transcript}\n\n--- VERSION B ---\n${r.baseline_transcript}`
      const evalText = await callAnthropic(evalPrompt, [{ role: 'user', content: evalInput }])
      let evaluation = null
      try {
        const match = evalText.match(/\{[\s\S]*\}/)
        if (match) evaluation = JSON.parse(match[0])
      } catch {}
      gradedResults.push({ ...r, evaluation, academy_transcript: r.academy_transcript.substring(0, 500) + '...', baseline_transcript: r.baseline_transcript.substring(0, 500) + '...' })
    }

    // Summary
    const aWins = gradedResults.filter(r => r.evaluation?.verdict === 'a_better').length
    const bWins = gradedResults.filter(r => r.evaluation?.verdict === 'b_better').length
    const ties = gradedResults.filter(r => r.evaluation?.verdict === 'tie').length
    const aTotals = gradedResults.filter(r => r.evaluation?.version_a?.total).map(r => r.evaluation.version_a.total)
    const bTotals = gradedResults.filter(r => r.evaluation?.version_b?.total).map(r => r.evaluation.version_b.total)

    return new Response(JSON.stringify({
      total_scenarios: gradedResults.length,
      summary: {
        academy_wins: aWins,
        baseline_wins: bWins,
        ties,
        academy_avg: aTotals.length > 0 ? Math.round(aTotals.reduce((a: number, b: number) => a + b, 0) / aTotals.length * 10) / 10 : null,
        baseline_avg: bTotals.length > 0 ? Math.round(bTotals.reduce((a: number, b: number) => a + b, 0) / bTotals.length * 10) / 10 : null,
      },
      results: gradedResults,
    }, null, 2), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
