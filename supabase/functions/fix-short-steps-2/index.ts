import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Fix remaining 11 interventions with abbreviated step descriptions (batch 2)

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )

    const fixes: Record<string, string[]> = {
      'Cue-action design': [
        'Identify one behavior you want to build — something specific and observable, not a vague intention like "be more present."',
        'Find the existing cue: what already happens in your day that could trigger this new behavior? The best cues are things you already do reliably (morning coffee, sitting in the car, opening your laptop).',
        'Design the action to be small enough that it takes under 2 minutes. If it feels like effort, shrink it further. The goal is consistency, not intensity.',
        'Write the full cue-action pair: "After I [existing cue], I will [new tiny action]." Post it where you will see it at the moment the cue fires.',
        'Track completion for 7 days with a simple yes/no. If you miss more than 2 days, the action is too big or the cue is unreliable — redesign one or both.',
        'Once the pair fires reliably for 2 weeks, expand the action slightly. Build the habit before building the intensity.'
      ],
      'Difficult conversation practice': [
        'Identify the specific conversation you need to have. Write down: who, about what, and what outcome you want.',
        'Separate your facts from your feelings: what objectively happened versus what story you are telling about it. The conversation should lead with facts.',
        'Write your opening sentence — the first thing you will actually say. It should be direct, respectful, and no longer than two sentences.',
        'Anticipate the other person\'s likely response. Write out 2-3 things they might say, and your planned reply to each. Practice these out loud, not in your head.',
        'Identify your emotional triggers in this conversation: what could they say that would make you shut down, get defensive, or escalate? Plan a pause-and-redirect for each.',
        'Rehearse the full conversation with a trusted person or out loud to yourself. Focus on staying grounded when the other person reacts, not on being perfect.'
      ],
      'Feedforward Exercise': [
        'Choose one specific area where you want to improve — make it concrete enough that someone could observe the difference (e.g., "running more effective team meetings" not "being a better leader").',
        'Approach someone whose judgment you respect and ask: "I\'m working on improving [specific area]. What is one suggestion for something I could do differently going forward?" Emphasize forward-looking, not past critique.',
        'Listen without defending, explaining, or contextualizing. Your only response should be "Thank you." Write down exactly what they said immediately after.',
        'Ask at least two more people the same question this week. Look for patterns across the suggestions — what shows up more than once is probably real.',
        'Pick the one suggestion that resonates most. Design a specific experiment to try it in the next week. Set a concrete time and situation where you will apply it.',
        'After the experiment, assess: did the suggestion help? Share the result with the person who gave you the feedforward. This closes the loop and builds the relationship.'
      ],
      'High-value week': [
        'At the start of the week, identify the 3 activities that would create the most value if completed by Friday. Value means impact on your goals, not urgency.',
        'For each high-value activity, block specific calendar time — at least 90 uninterrupted minutes. Treat these blocks as non-negotiable client meetings.',
        'Identify the low-value activities that typically consume your week: unnecessary meetings, email triage, tasks someone else could do. Estimate hours spent on each.',
        'For each low-value activity, decide: eliminate, delegate, batch, or shrink. Remove at least 3 hours of low-value time and protect that time for high-value work.',
        'At the end of each day, review: how much time went to your 3 high-value activities versus everything else? Be honest about the ratio.',
        'Friday review: did you complete the 3 high-value activities? If not, what displaced them? Design a specific structural change to prevent that next week.'
      ],
      'One-market decision': [
        'List every market, segment, niche, or audience you are currently trying to serve or considering. Include anything that gets your time, attention, or resources.',
        'For each one, estimate: revenue potential (high/medium/low), your competitive advantage (strong/moderate/weak), and your genuine interest in serving this market (high/medium/low).',
        'Identify the one market where all three factors are strongest. If no single market dominates, that itself is the problem — you are spreading too thin.',
        'Write a clear statement: "My primary market is [X]. I am choosing this because [specific reasons]." Share it with someone who will hold you accountable.',
        'For every other market on your list, decide: stop entirely, finish current commitments and exit, or keep as a secondary (maximum one secondary market).',
        'For the next 90 days, evaluate every new opportunity against your one-market decision. If it doesn\'t serve your primary market, the default answer is no.'
      ],
      'Oversight by exception': [
        'List the recurring decisions or tasks you currently review, approve, or manage directly. Be comprehensive — include the ones you do automatically.',
        'For each one, ask: has this produced a problem in the last 90 days that I caught by reviewing it? If not, it probably doesn\'t need your direct oversight.',
        'Categorize each into three tiers: (A) requires my judgment — keep, (B) could be handled by someone else with clear guidelines — delegate with guardrails, (C) runs fine without review — let go entirely.',
        'For each B-tier item, write specific decision criteria the delegate should use, including when to escalate back to you. The criteria should be concrete enough that someone could apply them without asking you.',
        'Set a 30-day trial: delegate B items and release C items. Track only exceptions — problems that arise, not confirmations that things are fine.',
        'After 30 days, review: which delegations worked, which need adjusted guardrails, and which (if any) need to come back? Resist the urge to reclaim items that are working.'
      ],
      'Partner mutual value map': [
        'Each partner independently lists what they bring to the partnership: skills, relationships, capital, time, domain expertise, reputation. Be specific and honest.',
        'Each partner independently lists what they need from the other partner. Not what they want in general — what they specifically need this person to contribute.',
        'Compare lists together. Where do the "I bring" and "they need" lists align? Those are the areas of genuine mutual value. Where they don\'t align, you have a gap.',
        'For each gap, have an honest conversation: can this be developed, hired for, or is it a fundamental mismatch? Not every gap is fixable, and knowing that early saves years.',
        'Create a written value exchange agreement: "I will reliably deliver [X]. I need you to reliably deliver [Y]." Both partners sign it — metaphorically or literally.',
        'Review the value map quarterly. Partnerships evolve. What was valuable at the start may not be what is needed now. Update the map before resentment builds.'
      ],
      'Pilot offer design': [
        'Define the core value proposition in one sentence: what problem does this solve, for whom, and why should they care? If you can\'t say it clearly, the offer isn\'t ready.',
        'Design the smallest possible version of the offer that still delivers meaningful value. Strip away everything that isn\'t essential to proving the concept works.',
        'Set a specific price. Not free — free attracts the wrong signal. Price it low enough to reduce buyer hesitation but high enough that buyers take it seriously.',
        'Identify 10 specific people or companies who fit the target profile. Not a "market segment" — actual names. These are your pilot candidates.',
        'Create a simple outreach message (under 100 words) that states the problem, your solution, the pilot terms (duration, price, what they get), and a clear ask.',
        'Run the pilot with the first 3-5 who say yes. Set specific metrics you will measure: did it solve the problem? Would they pay more? Would they refer others? Collect this data systematically, not anecdotally.'
      ],
      'Pipeline truth check': [
        'Export your current pipeline — every deal, prospect, or opportunity you are tracking. Include the stage, the expected value, and the last meaningful activity date.',
        'Apply the 30-day rule: any opportunity with no meaningful activity (a real conversation, not a follow-up email you sent that got no reply) in the last 30 days is stale. Mark it.',
        'For each stale opportunity, make a binary decision: send one final direct message this week ("Are you still interested in moving forward?") or remove it from the pipeline. No middle ground.',
        'Recalculate your pipeline value with stale deals removed. This is your real pipeline. The gap between this number and your previous number is the amount of wishful thinking in your forecast.',
        'Identify your conversion rate by stage: what percentage of opportunities at each stage actually close? If you don\'t know, track it starting now — you need this number to forecast accurately.',
        'Set a weekly pipeline hygiene habit: every Friday, review new additions, stage changes, and stale deals. Keep the pipeline honest in real time, not in quarterly reviews.'
      ],
      'The 48-Hour Experiment': [
        'Identify one belief or assumption that is driving a significant decision or behavior. State it clearly: "I believe that [X]." Examples: "I believe my clients won\'t pay more than $300/hour." "I believe I need to be available 24/7."',
        'Design a small, safe experiment that would test this belief in the real world within 48 hours. The experiment should be specific enough to produce evidence, not just feelings.',
        'Define your success criteria before you run the experiment: what specific outcome would confirm the belief? What would challenge it? Write these down so you can\'t move the goalposts.',
        'Run the experiment. Do the thing you\'ve been avoiding or assuming wouldn\'t work. Observe what actually happens — not what you expected or feared.',
        'Within 24 hours of completing the experiment, write down what happened. Separate observations (what you saw) from interpretations (what you think it means).',
        'Based on the evidence, update your belief. If the experiment challenged it, design one more test to confirm. If it confirmed it, ask: is this belief serving me, or just accurate?'
      ],
      'Weekly integration and restart': [
        'Set aside 30 minutes at the same time each week (Sunday evening or Friday afternoon works for most people) for this practice. Put it in your calendar as recurring.',
        'Review the past week through three lenses: what did I learn about myself? What did I accomplish? What did I avoid or leave unfinished?',
        'For each unfinished item, make a clear decision: carry it forward with a specific plan, delegate it, or drop it intentionally. "I\'ll get to it eventually" is not a decision.',
        'Identify one insight from the week that you want to carry into next week. This isn\'t a goal — it\'s an awareness. "I noticed I shut down when pressured" is an insight. "Exercise more" is not.',
        'Set your top 3 intentions for the coming week. Not a full to-do list — the three things that matter most. Everything else is secondary.',
        'Rate your overall week 1-10 and write one sentence about why. Over time, this creates a record of what a good week actually looks like for you, which is more useful than any productivity framework.'
      ],
    }

    let fixed = 0
    const errors: string[] = []

    for (const [name, steps] of Object.entries(fixes)) {
      const { error } = await supabase
        .from('knowledge_interventions')
        .update({ steps })
        .eq('name', name)
      if (error) errors.push(`${name}: ${error.message}`)
      else fixed++
    }

    return new Response(JSON.stringify({ fixed, total: Object.keys(fixes).length, errors: errors.length > 0 ? errors : undefined }, null, 2), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
