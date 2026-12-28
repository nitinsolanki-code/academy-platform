import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Fix 12 interventions missing reinforcement_strategy

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )

    const fixes: Record<string, string> = {
      'Ambivalence Exploration': 'Weekly journal entry exploring both sides of one important ambivalence. Monthly check-in on whether the ambivalence has shifted or resolved.',
      'Explanatory Style Reframe': 'Daily catch-and-reframe for one pessimistic explanation. Weekly review of reframe journal to track pattern changes.',
      'Feedforward Exercise': 'Request feedforward from one colleague per week. Monthly review of suggestions received and actions taken.',
      'Graduated Mastery Experience': 'Complete one graduated challenge per week at increasing difficulty. Monthly self-efficacy self-rating 1-10.',
      'GROW Coaching Conversation': 'Use GROW structure for one important conversation per week. Journal the outcome and what each stage revealed.',
      'Immunity to Change Map': 'Revisit the map weekly. Test one big assumption per month with a small, safe experiment. Record what happened.',
      'Implementation Intention Design': 'Create one if-then implementation intention per week for a goal. Track completion rate. Revise triggers that don\'t fire.',
      'Inner Game Awareness Exercise': 'Daily 5-minute Self 2 practice during one activity. Weekly journal on the difference between Self 1 and Self 2 performance.',
      'Self-Compassion Break': 'Practice the three-step break once daily when noticing self-criticism. Weekly self-compassion score 1-10.',
      'Tiny Habits Design': 'One new tiny habit per week anchored to an existing routine. Binary tracking (did/didn\'t). Celebrate immediately after each completion.',
      'Values-Based Action': 'One values-aligned action per day, however small. Weekly review: which values got the most and least expression?',
      'WOOP Mental Contrasting': 'WOOP one goal each Monday morning. Friday review: did the if-then plan fire? What actually happened?',
    }

    let fixed = 0
    const errors: string[] = []

    for (const [name, strategy] of Object.entries(fixes)) {
      const { error } = await supabase
        .from('knowledge_interventions')
        .update({ reinforcement_strategy: strategy })
        .eq('name', name)
      if (error) errors.push(`${name}: ${error.message}`)
      else fixed++
    }

    return new Response(JSON.stringify({ fixed, errors: errors.length > 0 ? errors : undefined }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
