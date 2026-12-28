import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Deep audit of all interventions — checks completeness, attribution, and program coverage

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )

    const { data: interventions } = await supabase
      .from('knowledge_interventions')
      .select('*')
      .order('name')

    if (!interventions) {
      return new Response(JSON.stringify({ error: 'No interventions found' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const issues: any[] = []
    const programCounts: Record<string, number> = {}
    const barrierTypes: Record<string, number> = {}
    const duplicateNames: Record<string, number> = {}
    let withSteps = 0, withUseWhen = 0, withDoNotUse = 0, withBarrier = 0, withReinforcement = 0, withDescription = 0

    for (const int of interventions) {
      const name = int.name
      duplicateNames[name] = (duplicateNames[name] || 0) + 1

      // Check required fields
      const missing: string[] = []
      if (!int.description || int.description.length < 10) missing.push('description')
      else withDescription++
      if (!int.steps || (Array.isArray(int.steps) && int.steps.length === 0)) missing.push('steps')
      else withSteps++
      if (!int.use_when || int.use_when.length < 10) missing.push('use_when')
      else withUseWhen++
      if (!int.do_not_use_when || int.do_not_use_when.length < 10) missing.push('do_not_use_when')
      else withDoNotUse++
      if (!int.barrier_type) missing.push('barrier_type')
      else { withBarrier++; barrierTypes[int.barrier_type] = (barrierTypes[int.barrier_type] || 0) + 1 }
      if (!int.reinforcement_strategy) missing.push('reinforcement_strategy')
      else withReinforcement++
      if (!int.programs || int.programs.length === 0) missing.push('programs')

      // Count programs
      (int.programs || []).forEach((p: string) => {
        programCounts[p] = (programCounts[p] || 0) + 1
      })

      // Check for legacy slugs
      if (int.programs?.includes('business-mastery') || int.programs?.includes('dating-mastery')) {
        issues.push({ name, issue: 'legacy_slug', detail: `Uses legacy slug: ${int.programs.filter((p: string) => p.includes('-mastery') && p !== 'personal-mastery' && p !== 'spiritual-mastery').join(', ')}` })
      }

      if (missing.length > 0) {
        issues.push({ name, issue: 'missing_fields', fields: missing })
      }

      // Check step quality
      if (int.steps && Array.isArray(int.steps)) {
        if (int.steps.length < 3) {
          issues.push({ name, issue: 'few_steps', count: int.steps.length })
        }
        const shortSteps = int.steps.filter((s: string) => typeof s === 'string' && s.length < 15)
        if (shortSteps.length > 0) {
          issues.push({ name, issue: 'short_steps', count: shortSteps.length })
        }
      }
    }

    // Check for duplicates
    const dupes = Object.entries(duplicateNames).filter(([_, c]) => c > 1)

    // Check program coverage — which programs have fewer than 6 interventions
    const underserved = Object.entries(programCounts)
      .filter(([_, c]) => c < 6)
      .sort(([,a], [,b]) => a - b)

    return new Response(JSON.stringify({
      total: interventions.length,
      completeness: {
        with_description: withDescription,
        with_steps: withSteps,
        with_use_when: withUseWhen,
        with_do_not_use: withDoNotUse,
        with_barrier_type: withBarrier,
        with_reinforcement: withReinforcement,
      },
      by_program: Object.fromEntries(Object.entries(programCounts).sort(([,a], [,b]) => (b as number) - (a as number))),
      barrier_types: Object.fromEntries(Object.entries(barrierTypes).sort(([,a], [,b]) => (b as number) - (a as number))),
      duplicates: dupes.length > 0 ? dupes : 'none',
      underserved_programs: underserved.length > 0 ? underserved : 'none',
      issues_count: issues.length,
      issues: issues.slice(0, 30), // cap output
    }, null, 2), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
