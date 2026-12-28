import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Enrich underserved programs with additional interventions
// Spiritual, Dating, Financial, Health each get 6+ new interventions
// Idempotent: checks by name before inserting

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )

    // Get Nitin's user_id (knowledge tables require user_id)
    const { data: userData } = await supabase.auth.admin.listUsers()
    const nitin = userData?.users?.find((u: any) => u.email === 'nitin.k.solanki@gmail.com' || u.email === 'nitin@solanki.co')
    const userId = nitin?.id
    if (!userId) {
      return new Response(JSON.stringify({ error: 'Could not find user' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const newInterventions = [
      // === SPIRITUAL MASTERY (Maya) ===
      {
        name: 'Witness Consciousness Practice',
        description: 'Develop the capacity to observe thoughts, emotions, and reactions without identification. The participant learns to create space between stimulus and response through daily observation practice.',
        programs: ['spiritual-mastery'],
        source_expert: 'Michael Singer',
        barrier_type: 'reactivity',
        use_when: 'Participant is frequently caught in emotional reactions, identifies strongly with thoughts, or struggles to find calm in stressful situations',
        do_not_use_when: 'Participant is in acute crisis requiring immediate emotional support, or has trauma that makes detached observation unsafe',
        steps: ['Introduce the concept of the witness — the part of you that notices you are thinking', 'Practice a 2-minute observation: notice thoughts arising without following them', 'Identify one recurring thought pattern and practice naming it ("there is the judgment thought again")', 'Extend to daily life: pick one routine activity and practice witnessing during it', 'Review: what did you notice when you observed rather than reacted?'],
        reinforcement_strategy: 'Daily 5-minute witness meditation. Weekly journal entry on what was observed vs what was reacted to.',
      },
      {
        name: 'Surrender Experiment',
        description: 'Practice releasing the need to control outcomes by deliberately following life\'s flow in a low-stakes situation. Based on Michael Singer\'s surrender practice.',
        programs: ['spiritual-mastery'],
        source_expert: 'Michael Singer',
        barrier_type: 'control',
        use_when: 'Participant exhibits strong need to control outcomes, difficulty with uncertainty, or resistance to accepting what is',
        do_not_use_when: 'Situations requiring active decision-making for safety or critical responsibilities',
        steps: ['Identify one area where you are actively trying to control an outcome', 'Articulate what you are afraid will happen if you stop controlling', 'For one week, practice releasing control in this specific area — say yes to what life presents', 'Notice what actually happens vs what you feared', 'Reflect: what did surrender teach you about trust?'],
        reinforcement_strategy: 'Weekly surrender journal. Monthly review of what happened when control was released.',
      },
      {
        name: 'Stoic Morning Reflection',
        description: 'Begin each day with Marcus Aurelius\'s practice: distinguish what is in your control from what is not, and set intention for how you will respond to challenges.',
        programs: ['spiritual-mastery'],
        source_expert: 'Marcus Aurelius',
        barrier_type: 'anxiety',
        use_when: 'Participant starts days with anxiety about what might happen, or ends days ruminating on what did happen',
        do_not_use_when: 'Participant has a full morning routine that is already working well',
        steps: ['Each morning, write three things you can control today and three you cannot', 'For each uncontrollable, write your intended response if it goes badly', 'Set one virtue intention for the day (patience, courage, justice, wisdom)', 'At day\'s end, review: did you act according to your intention?', 'Weekly pattern review: which virtues were easiest and hardest to practice?'],
        reinforcement_strategy: 'Daily 5-minute morning journal. Weekly virtue audit.',
      },
      {
        name: 'Meaning-Making Through Adversity',
        description: 'Transform a difficult experience into a source of meaning by applying Frankl\'s logotherapy principles. Find the responsibility hidden in suffering.',
        programs: ['spiritual-mastery'],
        source_expert: 'Viktor Frankl',
        barrier_type: 'suffering',
        use_when: 'Participant is experiencing or has experienced significant difficulty and cannot find purpose in it',
        do_not_use_when: 'Participant is in acute grief where meaning-making is premature, or is experiencing clinical depression',
        steps: ['Name the specific adversity or suffering you are experiencing', 'Ask: What is this experience asking of me? What responsibility does it reveal?', 'Identify one way this difficulty has already changed you for the better', 'Find one person who could benefit from what you have learned through this experience', 'Create a personal meaning statement: "Through [experience], I discovered [meaning]"'],
        reinforcement_strategy: 'Revisit meaning statement monthly. Share the lesson with one person.',
      },
      {
        name: 'Present-Moment Anchoring',
        description: 'Build the capacity to return to the present moment during daily activities, using Tolle\'s awareness practices as an antidote to chronic future-worry or past-rumination.',
        programs: ['spiritual-mastery'],
        source_expert: 'Eckhart Tolle',
        barrier_type: 'distraction',
        use_when: 'Participant spends significant mental energy on past regrets or future anxieties, misses present experiences',
        do_not_use_when: 'Participant needs to do genuine strategic planning or processing of past events',
        steps: ['Choose three daily transitions (waking, entering car, sitting at desk) as presence anchors', 'At each anchor, take 3 conscious breaths and notice your physical sensations', 'Practice the "alive now" check: feel your hands, hear the room, see colors', 'When mind wanders to past/future, gently label it "past" or "future" and return', 'After one week, reflect: which moments were you most and least present?'],
        reinforcement_strategy: 'Three anchor points daily. Weekly presence quality self-rating 1-10.',
      },
      {
        name: 'Gratitude as Spiritual Practice',
        description: 'Transform gratitude from a mental exercise into a felt spiritual practice that shifts perception from scarcity to abundance.',
        programs: ['spiritual-mastery'],
        source_expert: 'Eckhart Tolle',
        barrier_type: 'negativity_bias',
        use_when: 'Participant defaults to noticing what is wrong, missing, or insufficient in their life',
        do_not_use_when: 'Participant is being asked to bypass genuine grievances or injustice with positivity',
        steps: ['Each evening, identify three things from the day — not achievements, but moments of aliveness', 'For each, close your eyes and re-feel the moment in your body, not just think about it', 'Notice what shifts in your body when you hold gratitude as a physical sensation', 'Identify one thing you normally take for granted and spend 60 seconds appreciating it', 'Weekly: share one gratitude with someone who contributed to it'],
        reinforcement_strategy: 'Nightly 3-minute felt gratitude practice. Weekly gratitude letter or conversation.',
      },

      // === DATING & RELATIONSHIPS (Sofia) ===
      {
        name: 'Bid Recognition Practice',
        description: 'Learn to recognize and respond to bids for emotional connection — the small moments that build or erode relationship quality.',
        programs: ['dating-relationships'],
        source_expert: 'John & Julie Gottman',
        barrier_type: 'disconnection',
        use_when: 'Participant feels emotionally distant from partner, or partner complains of being ignored or dismissed',
        do_not_use_when: 'Relationship involves active abuse or coercion',
        steps: ['Learn the three responses to bids: turning toward (engaging), turning away (ignoring), turning against (hostile)', 'For one day, track every bid your partner makes — verbal, physical, emotional', 'Note your natural response to each bid', 'Practice turning toward: acknowledge, engage, or respond warmly to every bid for 48 hours', 'Reflect: what changed in the relationship temperature?'],
        reinforcement_strategy: 'Daily bid awareness check-in. Weekly conversation about connection quality.',
      },
      {
        name: 'Vulnerability Ladder',
        description: 'Build capacity for emotional vulnerability through graduated exposure, starting with low-risk disclosures and progressing to deeper sharing.',
        programs: ['dating-relationships'],
        source_expert: 'Brené Brown',
        barrier_type: 'emotional_guardedness',
        use_when: 'Participant avoids sharing feelings, keeps conversations surface-level, or uses humor/intellectualization to avoid intimacy',
        do_not_use_when: 'The relationship is not safe for vulnerability, or partner has demonstrated they cannot be trusted with disclosures',
        steps: ['Rate your current vulnerability comfort level 1-10', 'Share one opinion you normally keep private (low risk)', 'Share one feeling about the relationship (medium risk)', 'Share one fear or insecurity (higher risk)', 'After each level, notice what happened — both your internal response and your partner\'s'],
        reinforcement_strategy: 'One vulnerability practice per week. Journal the response.',
      },
      {
        name: 'Desire-Security Tension Map',
        description: 'Map the tension between the need for security (closeness, predictability, comfort) and the need for desire (novelty, mystery, autonomy) in your relationship.',
        programs: ['dating-relationships'],
        source_expert: 'Esther Perel',
        barrier_type: 'relationship_stagnation',
        use_when: 'Participant feels the relationship has become routine, passion has decreased, or they oscillate between wanting closeness and independence',
        do_not_use_when: 'Relationship is in crisis requiring immediate stabilization',
        steps: ['Draw two columns: Security (what gives you comfort) and Desire (what creates excitement)', 'Rate each need 1-10 for how satisfied it is currently', 'Identify one way you could introduce more novelty without threatening security', 'Identify one way you could deepen security without killing desire', 'Discuss with partner: what does each of you need more of right now?'],
        reinforcement_strategy: 'Monthly desire-security check-in with partner.',
      },
      {
        name: 'Attachment Style Awareness',
        description: 'Identify your attachment patterns in relationships and learn how they shape your reactions to closeness, distance, conflict, and vulnerability.',
        programs: ['dating-relationships'],
        source_expert: 'Sue Johnson',
        barrier_type: 'attachment_anxiety',
        use_when: 'Participant has recurring relationship patterns (choosing unavailable partners, fleeing when things get serious, testing partner loyalty)',
        do_not_use_when: 'Participant has recent attachment trauma that needs clinical support',
        steps: ['Review the four attachment styles: secure, anxious, avoidant, disorganized', 'Identify which patterns you recognize in yourself during relationship stress', 'Map one recent conflict: what was the surface issue, and what was the attachment need underneath?', 'Identify your partner\'s likely style and how the two interact', 'Practice naming the need ("I need reassurance") instead of acting out the pattern'],
        reinforcement_strategy: 'During next conflict, pause and name the attachment need before responding.',
      },
      {
        name: 'Conflict Repair Ritual',
        description: 'Build a structured approach to repairing after conflict that prevents the Four Horsemen (criticism, contempt, defensiveness, stonewalling) from taking hold.',
        programs: ['dating-relationships'],
        source_expert: 'John & Julie Gottman',
        barrier_type: 'conflict_avoidance',
        use_when: 'Couple avoids conflict until it explodes, or conflicts end without resolution and create lingering resentment',
        do_not_use_when: 'Conflict involves safety concerns or abusive dynamics',
        steps: ['Learn the Four Horsemen and identify which ones appear in your conflicts', 'After a disagreement, wait until both are calm (at least 20 minutes)', 'Each person shares: what I felt, what I needed, what I wish I had said differently', 'Acknowledge your partner\'s experience without defending', 'Agree on one specific thing each will do differently next time'],
        reinforcement_strategy: 'Post-conflict repair conversation within 24 hours. Monthly relationship check-in.',
      },
      {
        name: 'Dating Confidence Builder',
        description: 'Build authentic confidence for dating through self-knowledge and graduated social exposure, replacing performance anxiety with genuine self-expression.',
        programs: ['dating-relationships'],
        source_expert: 'Brené Brown',
        barrier_type: 'dating_anxiety',
        use_when: 'Participant avoids dating due to fear of rejection, presents a curated persona instead of authentic self, or freezes in romantic situations',
        do_not_use_when: 'Participant is recovering from recent heartbreak and needs time before re-entering dating',
        steps: ['Write your "dating resume" — not achievements, but what makes you interesting to be around', 'Identify three things you are genuinely curious about in other people', 'Practice one authentic conversation per week with a stranger (barista, colleague, neighbor)', 'On a date: share one genuine opinion and ask one genuine question (not interview-style)', 'After each interaction, rate your authenticity 1-10, not how the other person responded'],
        reinforcement_strategy: 'Weekly authentic interaction practice. Monthly self-assessment of dating courage.',
      },

      // === FINANCIAL & ENTREPRENEURSHIP (David) ===
      {
        name: 'Money Story Excavation',
        description: 'Uncover the unconscious beliefs about money inherited from family, culture, and experience that drive financial decisions.',
        programs: ['financial-entrepreneurship'],
        source_expert: 'Morgan Housel',
        barrier_type: 'money_beliefs',
        use_when: 'Participant makes financial decisions that contradict their stated goals, or has strong emotional reactions to money discussions',
        do_not_use_when: 'Participant needs immediate tactical financial advice for a crisis',
        steps: ['Write the first five things you learned about money as a child — from family words and actions', 'Identify which of these beliefs you still carry', 'For each belief, ask: is this serving me or limiting me?', 'Find one belief that is limiting and write its opposite', 'Test the new belief with one small financial action this week'],
        reinforcement_strategy: 'Monthly money belief audit. Track which old beliefs surface during financial decisions.',
      },
      {
        name: 'Value Creation Audit',
        description: 'Analyze your current work or business through the lens of value creation — what you give vs what you charge, and where the gaps are.',
        programs: ['financial-entrepreneurship'],
        source_expert: 'Alex Hormozi',
        barrier_type: 'underearning',
        use_when: 'Participant charges less than their value, struggles to price services, or feels guilty about making money',
        do_not_use_when: 'Participant has no current income source and needs basic employment first',
        steps: ['List every outcome your work creates for clients/employer — tangible and intangible', 'Estimate the dollar value of each outcome to the recipient', 'Compare total value created to what you currently charge/earn', 'Identify the top 3 value drivers — what creates the most value per hour of your time', 'Design one change that increases value delivered without proportionally increasing your time'],
        reinforcement_strategy: 'Quarterly value audit. Track value-to-price ratio over time.',
      },
      {
        name: 'Decision Journal for Financial Choices',
        description: 'Build a decision log that separates decision quality from outcome quality, reducing the impact of hindsight bias on financial learning.',
        programs: ['financial-entrepreneurship'],
        source_expert: 'Annie Duke',
        barrier_type: 'decision_quality',
        use_when: 'Participant judges decisions only by outcomes (winning = good decision), or avoids decisions due to fear of being wrong',
        do_not_use_when: 'Decision is trivial or reversible and doesn\'t warrant formal analysis',
        steps: ['Before the next financial decision, write: what you know, what you don\'t know, what you expect, and your confidence level', 'List 3 things that could make this decision wrong', 'Make the decision and record your reasoning', 'After 3 months, review: was the reasoning sound regardless of outcome?', 'Identify one decision where good reasoning led to a bad outcome, and one where bad reasoning led to a good outcome'],
        reinforcement_strategy: 'Decision journal for all financial decisions over $500. Quarterly review.',
      },
      {
        name: '10x Thinking Exercise',
        description: 'Challenge incremental thinking by asking what would need to be true to achieve 10x the current result, then identify which of those changes are actually possible.',
        programs: ['financial-entrepreneurship'],
        source_expert: 'Dan Sullivan',
        barrier_type: 'incremental_thinking',
        use_when: 'Participant is stuck optimizing within current constraints rather than questioning the constraints themselves',
        do_not_use_when: 'Participant needs to stabilize current operations before pursuing growth',
        steps: ['State your current goal or metric', 'Multiply it by 10 — what would that number be?', 'List everything that would need to change to hit the 10x number', 'Identify which changes are capability gaps vs belief gaps', 'Pick one belief gap and challenge it: who has done this? What did they do differently?'],
        reinforcement_strategy: 'Monthly 10x exercise on one goal. Track which constraints are real vs assumed.',
      },
      {
        name: 'Entrepreneurial Risk Assessment',
        description: 'Develop a structured approach to evaluating business risks that separates rational analysis from emotional fear, enabling better risk-taking.',
        programs: ['financial-entrepreneurship'],
        source_expert: 'Annie Duke',
        barrier_type: 'risk_aversion',
        use_when: 'Participant avoids business risks that could pay off, or takes risks impulsively without analysis',
        do_not_use_when: 'The risk involves money the participant cannot afford to lose',
        steps: ['Identify one business opportunity you are avoiding due to risk', 'Write the worst case, best case, and most likely case with probabilities', 'Calculate the expected value: (probability × outcome) for each scenario', 'Ask: if I could take this bet 10 times, would I want to?', 'If yes, identify the smallest version of this bet you could try first'],
        reinforcement_strategy: 'Pre-mortem before each significant business decision.',
      },
      {
        name: 'Revenue Stream Mapping',
        description: 'Map all current and potential revenue streams, identify which create lasting value vs which are time-for-money, and design a path to more leverage.',
        programs: ['financial-entrepreneurship'],
        source_expert: 'Alex Hormozi',
        barrier_type: 'income_ceiling',
        use_when: 'Participant has hit an income ceiling, all revenue requires their time, or they can\'t see how to earn more without working more hours',
        do_not_use_when: 'Participant has no current revenue and needs to focus on getting the first paying client',
        steps: ['List every way you currently earn money with hours/week and $/hour for each', 'Categorize: trading time (consulting), leveraged time (products, teams), or passive (investments)', 'Identify your highest $/hour activity and your lowest', 'Design one way to do more of the highest and less of the lowest', 'Identify one potential revenue stream that doesn\'t require your time proportionally'],
        reinforcement_strategy: 'Monthly revenue stream review. Track $/hour by activity.',
      },

      // === HEALTH & VITALITY (Elena) ===
      {
        name: 'Energy Audit',
        description: 'Map your daily energy patterns to identify what gives energy and what drains it, then redesign your day around your natural rhythm.',
        programs: ['health-vitality'],
        source_expert: 'Peter Attia',
        barrier_type: 'low_energy',
        use_when: 'Participant feels chronically tired, pushes through the day on willpower, or has energy crashes at predictable times',
        do_not_use_when: 'Fatigue may have a medical cause that hasn\'t been evaluated',
        steps: ['For 3 days, rate your energy 1-10 every 2 hours from waking to sleeping', 'Note what you ate, drank, and did in the hour before each rating', 'Identify your top 3 energy givers and top 3 energy drainers', 'Redesign tomorrow to front-load energy givers and buffer energy drainers', 'After one week of the redesigned schedule, compare average energy ratings'],
        reinforcement_strategy: 'Weekly energy average tracking. Monthly schedule audit.',
      },
      {
        name: 'Movement Identity Shift',
        description: 'Transform exercise from a chore into an identity through the atomic habits approach — become someone who moves, rather than someone who has to exercise.',
        programs: ['health-vitality'],
        source_expert: 'James Clear',
        barrier_type: 'exercise_resistance',
        use_when: 'Participant knows they should exercise but consistently doesn\'t, or exercises only through willpower which eventually runs out',
        do_not_use_when: 'Participant has a physical limitation that needs medical guidance first',
        steps: ['Choose your movement identity statement: "I am someone who..." (walks daily, lifts weights, moves joyfully)', 'Start with a 2-minute version that is impossible to fail (2-minute walk, 1 pushup, stretching while coffee brews)', 'Anchor to an existing habit (after I pour my coffee, I stretch for 2 minutes)', 'Track not minutes or calories but whether you showed up (Y/N per day)', 'After 2 weeks, increase duration only if you want to, not because you should'],
        reinforcement_strategy: 'Binary daily tracking (did I show up? Y/N). Identity statement review monthly.',
      },
      {
        name: 'Sleep Architecture Review',
        description: 'Audit and optimize your sleep environment, timing, and pre-sleep routine based on sleep science evidence for maximum recovery.',
        programs: ['health-vitality'],
        source_expert: 'Peter Attia',
        barrier_type: 'poor_sleep',
        use_when: 'Participant reports poor sleep quality, difficulty falling asleep, or waking unrefreshed',
        do_not_use_when: 'Participant may have a clinical sleep disorder requiring medical evaluation',
        steps: ['Track sleep for 5 nights: bedtime, wake time, estimated time to fall asleep, number of wakeups, energy on waking 1-10', 'Audit your sleep environment: temperature, light, noise, screen exposure in last hour', 'Implement one change: consistent bedtime, cooler room, or 30-min screen-free wind-down', 'Track 5 more nights with the change', 'Compare: did the change improve time to fall asleep, wakeups, or morning energy?'],
        reinforcement_strategy: 'Consistent bedtime ±15 minutes. Weekly sleep quality average.',
      },
      {
        name: 'Nutrition Awareness Week',
        description: 'Build awareness of what you actually eat (not what you think you eat) through honest observation, without judgment or restriction.',
        programs: ['health-vitality'],
        source_expert: 'Peter Attia',
        barrier_type: 'eating_habits',
        use_when: 'Participant wants to improve nutrition but doesn\'t have clear awareness of current patterns',
        do_not_use_when: 'Participant has a history of disordered eating — food tracking can be triggering',
        steps: ['For 5 days, photograph every thing you eat and drink — no changes, just observe', 'At the end, review the photos and notice patterns: timing, portions, food types, emotional eating', 'Identify your top 3 nutritional strengths (things you do well)', 'Identify one pattern you want to change — the smallest, most specific one', 'Replace it with a specific alternative for one week and notice the effect'],
        reinforcement_strategy: 'One nutrition experiment per month. Photo log when pattern awareness drifts.',
      },
      {
        name: 'Stress Recovery Protocol',
        description: 'Build a personalized stress recovery toolkit with multiple modalities so you have options that match the type and intensity of stress you\'re experiencing.',
        programs: ['health-vitality'],
        source_expert: 'Andrew Huberman',
        barrier_type: 'chronic_stress',
        use_when: 'Participant runs at high stress levels without adequate recovery, leading to burnout, irritability, or physical symptoms',
        do_not_use_when: 'Stress has a clear external cause that needs to be addressed directly (toxic job, abusive relationship)',
        steps: ['List your current stress recovery methods (what do you do after a hard day?)', 'Rate each for effectiveness 1-10 and accessibility 1-10', 'Add at least 2 new methods from: physiological sigh (double inhale, long exhale), cold exposure, nature walk, social connection, creative expression', 'Create a "stress first aid kit" with options for 2-min, 10-min, and 30-min recovery', 'Practice each method once this week so it\'s available when stress hits'],
        reinforcement_strategy: 'Use at least one recovery tool daily. Weekly stress level self-rating.',
      },
      {
        name: 'Sustainable Habit Stacking',
        description: 'Build a connected chain of health habits that reinforce each other, using tiny habits methodology to create a sustainable daily health routine.',
        programs: ['health-vitality'],
        source_expert: 'BJ Fogg',
        barrier_type: 'habit_inconsistency',
        use_when: 'Participant starts health routines enthusiastically but abandons them within weeks, or tries to change too many things at once',
        do_not_use_when: 'Participant already has a stable routine and needs to optimize rather than build',
        steps: ['Identify your most reliable existing habit (brushing teeth, morning coffee, arriving at work)', 'Attach one tiny health habit immediately after it (after I pour coffee, I drink a glass of water)', 'Practice for one week — celebrate each time you do it (a smile, a fist pump — the celebration wires the habit)', 'Once reliable, add a second tiny habit attached to the first', 'Build a chain of 3-4 tiny habits over 4 weeks — the chain becomes your health routine'],
        reinforcement_strategy: 'Binary tracking for each habit in the chain. Add new links only when current chain is automatic.',
      },
    ]

    // Insert idempotently — check by name
    let inserted = 0
    let skipped = 0
    const errors: string[] = []

    for (const intervention of newInterventions) {
      const { data: existing } = await supabase
        .from('knowledge_interventions')
        .select('id')
        .eq('name', intervention.name)
        .limit(1)

      if (existing && existing.length > 0) {
        skipped++
        continue
      }

      const { error } = await supabase
        .from('knowledge_interventions')
        .insert({
          user_id: userId,
          name: intervention.name,
          description: `${intervention.description} (Source: ${intervention.source_expert})`,
          programs: intervention.programs,
          barrier_type: intervention.barrier_type,
          use_when: intervention.use_when,
          do_not_use_when: intervention.do_not_use_when,
          steps: intervention.steps,
          reinforcement_strategy: intervention.reinforcement_strategy,
          content_origin: 'enrichment',
          review_status: 'approved',
        })

      if (error) {
        errors.push(`${intervention.name}: ${error.message}`)
      } else {
        inserted++
      }
    }

    // Get updated counts
    const { count: totalInterventions } = await supabase.from('knowledge_interventions').select('*', { count: 'exact', head: true })

    // Count per program
    const { data: allInts } = await supabase.from('knowledge_interventions').select('name, programs')
    const programCounts: Record<string, number> = {}
    allInts?.forEach(i => {
      (i.programs || []).forEach((p: string) => {
        programCounts[p] = (programCounts[p] || 0) + 1
      })
    })

    return new Response(JSON.stringify({
      inserted,
      skipped,
      errors: errors.length > 0 ? errors : undefined,
      total_interventions: totalInterventions,
      by_program: programCounts,
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
