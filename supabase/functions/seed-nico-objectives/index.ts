import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Pre-populate Nico 2027 transformation objectives as PROPOSED records
// These are user-specific, NOT hardcoded into the platform
// They will be validated, refined, and prioritized during Discovery Integration

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )

    // Find Nitin's user ID
    const { data: { users } } = await supabase.auth.admin.listUsers({ perPage: 50 })
    const nitin = users?.find(u => u.email === 'nitin.k.solanki@gmail.com')
    if (!nitin) return new Response(JSON.stringify({ error: 'User not found' }), {
      status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

    const userId = nitin.id

    // Check for existing objectives
    const { count } = await supabase
      .from('transformation_objectives')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)

    if (count && count > 0) {
      return new Response(JSON.stringify({
        status: 'already_seeded',
        existing_count: count,
        message: 'Objectives already exist. Delete existing to re-seed.',
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    // Nico 2027 proposed transformation objectives
    // Grouped into ~8 meaningful objectives (not 15 separate items)
    // The coach will help prioritize and refine during Discovery Integration
    const objectives = [
      {
        user_id: userId,
        objective: 'Develop internal validation — stop relying on external approval for self-worth',
        development_domain: 'identity',
        current_state: 'Self-worth is partly tied to external validation — approval from others, business success, being liked. Tendency to over-explain decisions and seek consensus.',
        desired_state: 'Confident in decisions without needing approval. Comfortable disappointing people when necessary. Self-worth comes from values alignment, not external recognition.',
        motivation: 'Tired of feeling that self-worth depends on how others perceive me. Want to prioritize my own judgment and peace.',
        success_criteria: ['Make a significant decision without seeking unnecessary approval', 'Decline a request without over-explaining', 'Maintain self-regard after someone expresses disapproval'],
        behavioral_indicators: ['Decisions made without polling others for validation', 'Comfort with disagreement in conversation', 'Reduced time spent managing others\' perceptions'],
        priority: 2,
        target_timeframe: '6m',
        related_programs: ['personal-mastery', 'executive-business', 'communication-influence'],
        source: 'user_defined',
        status: 'proposed',
      },
      {
        user_id: userId,
        objective: 'Build assertiveness — clear boundaries without guilt or over-explanation',
        development_domain: 'assertiveness',
        current_state: 'Tendency to accommodate others at personal expense. Difficulty saying no. Over-explains decisions to avoid conflict.',
        desired_state: 'Comfortable saying no directly. Sets and maintains boundaries as a natural expression of self-respect. Does not feel guilty about prioritizing own needs.',
        motivation: 'Feel taken advantage of when I accommodate too much. Want to protect time, energy, and emotional well-being.',
        success_criteria: ['Say no to an unreasonable request without guilt', 'Set a boundary and maintain it when challenged', 'Stop unnecessarily justifying decisions'],
        behavioral_indicators: ['Direct refusals without lengthy explanations', 'Maintained boundaries despite social pressure', 'Reduced people-pleasing behavior'],
        priority: 1,
        target_timeframe: '6m',
        related_programs: ['personal-mastery', 'communication-influence', 'dating-relationships'],
        source: 'user_defined',
        status: 'proposed',
      },
      {
        user_id: userId,
        objective: 'Develop emotional independence in relationships — reciprocal investment without premature attachment',
        development_domain: 'relationships',
        current_state: 'Tendency to overinvest emotionally before seeing reciprocal effort. Can fall for potential rather than demonstrated compatibility.',
        desired_state: 'Maintains independence early in relationships. Evaluates people by consistent actions, not promises. Invests proportionally to demonstrated reciprocity.',
        motivation: 'Want to enjoy relationships without losing myself in them. Want to be selective rather than accommodating.',
        success_criteria: ['Maintain personal plans rather than canceling for someone new', 'Evaluate a relationship by actions over a 90-day period before deepening investment', 'Walk away from non-reciprocal dynamics without self-blame'],
        behavioral_indicators: ['Maintained existing commitments when a new relationship intensified', 'Paused before escalating emotional investment', 'Identified and acted on non-reciprocal patterns'],
        priority: 3,
        target_timeframe: '1y',
        related_programs: ['dating-relationships', 'personal-mastery'],
        source: 'user_defined',
        status: 'proposed',
      },
      {
        user_id: userId,
        objective: 'Strengthen commercial discipline — confident pricing, calculated risk-taking, wealth creation',
        development_domain: 'business',
        current_state: 'Knows consulting value is higher than currently charging. Hesitates on pricing. Sometimes undervalues services to avoid rejection.',
        desired_state: 'Prices services at true market value without apology. Makes business decisions based on economics, not emotions. Pursues wealth creation systematically.',
        motivation: 'Financial independence is a core 2027 priority. Want business decisions driven by commercial discipline, not fear.',
        success_criteria: ['Quote full rate without discounting preemptively', 'Walk away from a deal that doesn\'t meet financial criteria', 'Complete a weekly financial review for 12 consecutive weeks'],
        behavioral_indicators: ['Pricing conversations without self-discounting', 'Commercial decisions evaluated by ROI rather than relationship comfort', 'Consistent financial review discipline'],
        priority: 2,
        target_timeframe: '6m',
        related_programs: ['financial-entrepreneurship', 'executive-business', 'sales-deals'],
        source: 'user_defined',
        status: 'proposed',
      },
      {
        user_id: userId,
        objective: 'Develop emotional regulation — respond deliberately rather than react impulsively',
        development_domain: 'emotional-regulation',
        current_state: 'Sometimes reacts emotionally to rejection or setbacks. Can take things personally. Occasional impulsive responses in conflict.',
        desired_state: 'Pauses before responding in emotionally charged situations. Separates personal identity from outcomes. Maintains composure under pressure.',
        motivation: 'Want to stop allowing setbacks to define my identity. Want to respond from strength rather than react from hurt.',
        success_criteria: ['Pause for 10 seconds before responding in an emotionally charged moment', 'Process a rejection without it affecting the rest of the day', 'Maintain composure in a difficult conversation'],
        behavioral_indicators: ['Visible pause before responding to provocative situations', 'Faster emotional recovery from setbacks', 'Maintained composure in documented conflict situations'],
        priority: 4,
        target_timeframe: '1y',
        related_programs: ['personal-mastery', 'mental-performance', 'communication-influence'],
        source: 'user_defined',
        status: 'proposed',
      },
      {
        user_id: userId,
        objective: 'Cultivate outcome detachment — maximum effort with minimum attachment to results',
        development_domain: 'philosophy',
        current_state: 'Achievement-oriented identity means outcomes carry disproportionate emotional weight. Success feels personally validating; failure feels personally diminishing.',
        desired_state: 'Give maximum effort to meaningful pursuits while accepting that outcomes are partially outside control. Treat life as a game worth playing well, not a constant test of worth.',
        motivation: 'Philosophy of "play to win, accept losses, enjoy the game" — want this to be lived experience, not just words.',
        success_criteria: ['Pursue a goal with full commitment and genuine equanimity about the outcome', 'Enjoy the process of a challenge independently of its result', 'Accept a significant loss without identity-level impact'],
        behavioral_indicators: ['Effort level maintained regardless of early indicators', 'Post-setback recovery time shortened', 'Enjoyment visible in process, not only outcome'],
        priority: 5,
        target_timeframe: '1y',
        related_programs: ['personal-mastery', 'spiritual-mastery'],
        source: 'user_defined',
        status: 'proposed',
      },
      {
        user_id: userId,
        objective: 'Become more decisive — make decisions faster and commit without second-guessing',
        development_domain: 'decision-making',
        current_state: 'Sometimes freezes on big decisions. Can overthink and second-guess after committing. Seeks excessive consensus before acting.',
        desired_state: 'Makes decisions with available information and commits. Comfortable with imperfect decisions. Willing to walk away from situations that don\'t serve development goals.',
        motivation: 'Decision paralysis costs opportunities and energy. Want to trust my own judgment.',
        success_criteria: ['Make a significant decision within 48 hours of having sufficient information', 'Commit to a decision without revisiting it unnecessarily', 'Walk away from a situation that doesn\'t align with values'],
        behavioral_indicators: ['Decision speed improved on documented decisions', 'Reduced post-decision rumination', 'Demonstrated willingness to walk away'],
        priority: 3,
        target_timeframe: '6m',
        related_programs: ['personal-mastery', 'executive-business', 'financial-entrepreneurship'],
        source: 'user_defined',
        status: 'proposed',
      },
      {
        user_id: userId,
        objective: 'Build resilience — accept setbacks without allowing them to define identity',
        development_domain: 'resilience',
        current_state: 'Setbacks can feel personally diminishing. Tendency to take rejection personally. Recovery time is longer than it needs to be.',
        desired_state: 'Treats setbacks as information rather than identity statements. Recovers quickly and focuses on the next move. Maintains self-regard regardless of outcomes.',
        motivation: 'Want to pursue ambitious goals without the emotional cost of every setback feeling like a personal failure.',
        success_criteria: ['Process a business rejection within 24 hours without identity impact', 'Extract learning from a failure and apply it within a week', 'Maintain pursuit of a goal after multiple setbacks'],
        behavioral_indicators: ['Shorter recovery time after documented setbacks', 'Learning extracted and applied from failures', 'Persistence through multiple obstacles'],
        priority: 4,
        target_timeframe: '1y',
        related_programs: ['personal-mastery', 'mental-performance'],
        source: 'user_defined',
        status: 'proposed',
      },
    ]

    const { data, error } = await supabase
      .from('transformation_objectives')
      .insert(objectives)
      .select('id, objective, priority, status')

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    return new Response(JSON.stringify({
      status: 'seeded',
      count: data?.length || 0,
      objectives: data?.map(o => ({ id: o.id, objective: o.objective.substring(0, 60) + '...', priority: o.priority })),
      note: 'All objectives are PROPOSED — they will be validated during Discovery Integration',
    }, null, 2), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
