import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Fix 9 interventions with abbreviated step descriptions
// Expand terse steps into actionable coaching instructions

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )

    // Get all interventions and find ones with short steps
    const { data: all, error: fetchErr } = await supabase
      .from('knowledge_interventions')
      .select('id, name, steps')
      .order('name')

    if (fetchErr) throw fetchErr

    const shortStepInterventions = (all || []).filter(i => {
      if (!i.steps || !Array.isArray(i.steps)) return false
      return i.steps.some((s: string) => typeof s === 'string' && s.length < 25)
    })

    // Expanded steps for each intervention
    const fixes: Record<string, string[]> = {
      'Barrier triage': [
        'Name the specific barrier: what exactly is stopping progress right now? Write it as a concrete, observable obstacle rather than a feeling.',
        'Classify the barrier type: is this a knowledge gap (don\'t know how), a skill gap (can\'t do it yet), a motivation gap (don\'t want to enough), an environment barrier (context makes it hard), or a belief barrier (don\'t think I can)?',
        'Rate the barrier intensity 1-10: how much is this actually blocking you versus how much feels like it\'s blocking you?',
        'Identify one action that would reduce the barrier by at least 2 points on that scale. It doesn\'t need to remove it — just reduce it.',
        'Set a specific time within the next 48 hours to take that one action. Put it in your calendar.'
      ],
      'Commercial after-action review': [
        'Select one recent commercial interaction (pitch, negotiation, close attempt, or client conversation) that didn\'t go as planned.',
        'Reconstruct the timeline: what happened, in what order, from first contact through outcome? Stick to observable facts, not interpretations.',
        'Identify the decision points: where did you make a choice that could have gone differently? What information did you have at each point?',
        'For each decision point, ask: what did I assume about the other party that turned out to be wrong or incomplete?',
        'Extract one concrete lesson: what will you do differently in the next similar situation? Be specific enough that someone watching would see the difference.',
        'Write a one-sentence "if/then" rule you can apply next time: "If [situation], then I will [specific action] instead of [old pattern]."'
      ],
      'Decision record and revisit': [
        'Write down the decision you\'re facing in one sentence. Include what you\'re choosing between and the deadline.',
        'List the top 3 factors that matter most for this decision. Rank them by importance.',
        'For each factor, write what you currently know and what you\'re uncertain about. Separate facts from assumptions explicitly.',
        'Make the decision and record your reasoning: "I chose X because of Y, despite Z." Include what you expect to happen.',
        'Set a calendar reminder to revisit this decision in 30 days. When you revisit, compare what actually happened to what you expected.',
        'Update your decision-making record: what did you learn about how you make decisions? What would you weigh differently next time?'
      ],
      'Economics and leverage check': [
        'Calculate the actual financial impact of the opportunity or decision in front of you. Use real numbers, not estimates or feelings.',
        'Identify your leverage points: what do you have (skills, relationships, assets, information, timing) that the other party values?',
        'Assess the other party\'s alternatives: what happens for them if this deal doesn\'t happen? The fewer alternatives they have, the more leverage you hold.',
        'Compare your walk-away position to your current offer: what\'s the minimum acceptable outcome, and how far is the current situation from it?',
        'Identify one action that would increase your leverage before the next interaction. This could be gathering information, building an alternative, or demonstrating value.',
        'Make a go/no-go decision based on the economics, not the emotions. If the numbers don\'t work, no amount of relationship will fix it.'
      ],
      'Identity without a scoreboard': [
        'List 5 things you value about yourself that have nothing to do with achievement, titles, revenue, or external validation.',
        'For each one, recall a specific moment when that quality was visible — not from your work, but from your life. Who was there? What happened?',
        'Ask someone who knows you well (not from work): "What do you appreciate about me that has nothing to do with what I do for a living?" Listen without deflecting.',
        'Spend 30 minutes doing something you enjoy that produces no measurable output. Notice what happens internally — resistance, guilt, relief, pleasure.',
        'Write a one-paragraph description of yourself that doesn\'t mention your job, your company, your achievements, or your plans. Read it aloud.',
        'Revisit weekly: when did you catch yourself reaching for the scoreboard this week? What was happening right before?'
      ],
      'Negotiation rehearsal': [
        'Define your objective for the negotiation in one sentence. What specific outcome do you need? What would you like? What\'s your walk-away?',
        'Map the other party\'s likely interests, concerns, and constraints. What do they need from this interaction? What are they afraid of?',
        'Rehearse your opening out loud — not in your head. Say the actual words you plan to use in the first 60 seconds.',
        'Prepare for the three most likely objections or pushbacks. For each one, write your response and practice saying it without defensiveness.',
        'Identify your emotional triggers in negotiations: what makes you cave, get aggressive, or go silent? Plan a specific recovery move for each.',
        'Do a full run-through with someone playing the other party. Debrief on what felt natural and what needs more practice.'
      ],
      'Partner readiness and operating agreement': [
        'Assess your readiness for partnership honestly: are you entering this because it\'s the best structure, or because you don\'t want to do it alone?',
        'Define what each partner brings that the other cannot provide. If there\'s significant overlap, question whether a partnership is the right structure.',
        'Draft the uncomfortable conversations now: how will you handle disagreements, unequal effort, financial shortfalls, and exit? Write specific scenarios.',
        'Create a decision-making framework: who has final authority on what? What requires unanimous agreement? What happens when you disagree?',
        'Set clear financial terms: how are profits split, how are losses handled, what are the capital contribution requirements, and what happens if one partner can\'t contribute?',
        'Build in a structured review: meet quarterly to assess whether the partnership is working as designed. Include specific metrics and an exit ramp if it\'s not.'
      ],
      'Runway and burn-rate reality check': [
        'Calculate your actual monthly burn rate using real bank statements from the last 3 months — not your budget, your actual spending.',
        'Determine your runway: how many months of operating expenses do you have in accessible cash right now? Not investments, not receivables — cash.',
        'Identify your top 3 expenses by category. For each, ask: is this essential for survival, important for growth, or nice to have? Be ruthless.',
        'Model three scenarios: current trajectory (no changes), moderate cut (reduce nice-to-have), and survival mode (essentials only). How much runway does each give you?',
        'Set a specific financial trigger: at what cash balance will you shift from growth mode to survival mode? Write it down and share it with an accountability partner.',
        'Review monthly: compare actual burn to projected burn. Adjust your scenario models with real data, not optimistic projections.'
      ],
      'Stress-performance audit': [
        'Track your stress level (1-10) and your performance quality at three points during each workday for one week. Note what you\'re doing at each check-in.',
        'Plot the data: at what stress level do you perform best? Most people have a sweet spot — too little stress produces complacency, too much produces breakdown.',
        'Identify your personal early warning signs that you\'ve crossed from productive stress into destructive stress. These are specific to you — not generic lists.',
        'For each warning sign, design a specific intervention: what will you do within 10 minutes of noticing the sign? Make it concrete and actionable.',
        'Audit your recovery practices: after high-stress periods, how do you actually recover? Is it effective, or do you just numb and resume?',
        'Build one recovery practice into your weekly schedule as a non-negotiable appointment. Treat it with the same seriousness as a client meeting.'
      ],
    }

    let fixed = 0
    const errors: string[] = []
    const skipped: string[] = []

    for (const intervention of shortStepInterventions) {
      const newSteps = fixes[intervention.name]
      if (!newSteps) {
        skipped.push(intervention.name)
        continue
      }
      const { error } = await supabase
        .from('knowledge_interventions')
        .update({ steps: newSteps })
        .eq('id', intervention.id)
      if (error) errors.push(`${intervention.name}: ${error.message}`)
      else fixed++
    }

    return new Response(JSON.stringify({
      found_short: shortStepInterventions.map(i => i.name),
      fixed,
      skipped: skipped.length > 0 ? skipped : undefined,
      errors: errors.length > 0 ? errors : undefined,
    }, null, 2), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
