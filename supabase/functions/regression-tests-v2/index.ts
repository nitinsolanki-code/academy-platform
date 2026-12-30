import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Authenticated regression tests
// Accepts: user auth token (for RLS testing) OR service role key (for schema/engine tests)
// Tests: schema integrity, knowledge completeness, coaching engine, objectives, isolation

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const authHeader = req.headers.get('authorization')
    if (!authHeader) return respond({ error: 'Authorization header required' }, 401)

    const token = authHeader.replace('Bearer ', '')
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

    // Admin client (bypasses RLS)
    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    })

    // Determine auth mode and find test user
    let testUserId: string
    let testUserEmail: string

    // Check if token matches service role key
    if (token === serviceKey) {
      // Service role — find primary user for user-scoped tests
      const { data: { users } } = await admin.auth.admin.listUsers({ perPage: 50 })
      const primary = users?.find(u => u.email === 'nitin.k.solanki@gmail.com')
      if (!primary) return respond({ error: 'Primary user not found' }, 404)
      testUserId = primary.id
      testUserEmail = primary.email || ''
    } else {
      // User token — verify it
      const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || ''
      const authResp = await fetch(`${supabaseUrl}/auth/v1/user`, {
        headers: { 'Authorization': `Bearer ${token}`, 'apikey': anonKey }
      })
      if (!authResp.ok) return respond({ error: 'Invalid auth token. Use a user token or service role key.' }, 401)
      const authUser = await authResp.json()
      testUserId = authUser.id
      testUserEmail = authUser.email
    }

    const results: { name: string, pass: boolean, detail?: string }[] = []
    const test = (name: string, pass: boolean, detail?: string) => results.push({ name, pass, detail })

    // ===== SCHEMA TESTS =====
    const tables = [
      'coaching_sessions', 'coaching_programs', 'coaching_operating_model',
      'coaching_progress', 'coaching_usage', 'coaching_modules',
      'coaching_commitments', 'transformation_objectives', 'coaching_profiles',
      'knowledge_experts', 'knowledge_frameworks', 'knowledge_principles',
      'knowledge_interventions', 'journal_entries',
    ]
    for (const t of tables) {
      const { count, error } = await admin.from(t).select('*', { count: 'exact', head: true })
      test(`schema:${t}`, !error, error ? error.message : `${count} rows`)
    }

    // Processing columns on coaching_sessions
    const { data: sessSample } = await admin.from('coaching_sessions').select('processing_status').limit(1)
    test('schema:processing_columns', sessSample !== null)

    // Journal privacy column
    const { error: journalColErr } = await admin.from('journal_entries').select('share_with_coach').limit(0)
    test('schema:journal_privacy', !journalColErr)

    // ===== KNOWLEDGE LIBRARY =====
    const { count: expertCount } = await admin.from('knowledge_experts').select('*', { count: 'exact', head: true })
    test('knowledge:experts>=44', (expertCount || 0) >= 44, `${expertCount}`)

    const { count: principleCount } = await admin.from('knowledge_principles').select('*', { count: 'exact', head: true })
    test('knowledge:principles>=100', (principleCount || 0) >= 100, `${principleCount}`)

    const { count: interventionCount } = await admin.from('knowledge_interventions').select('*', { count: 'exact', head: true })
    test('knowledge:interventions>=100', (interventionCount || 0) >= 100, `${interventionCount}`)

    // Interventions completeness
    const { data: incomplete } = await admin.from('knowledge_interventions')
      .select('name')
      .or('steps.is.null,use_when.is.null,barrier_type.is.null,reinforcement_strategy.is.null')
    test('knowledge:all_complete', (incomplete?.length || 0) === 0, `${incomplete?.length || 0} incomplete`)

    // ===== PROGRAMS =====
    const { count: progCount } = await admin.from('coaching_programs').select('*', { count: 'exact', head: true })
    test('programs:>=9', (progCount || 0) >= 9, `${progCount}`)

    // ===== CURRICULUM =====
    const { count: currCount } = await admin.from('coaching_modules').select('*', { count: 'exact', head: true })
    test('curriculum:modules>=24', (currCount || 0) >= 24, `${currCount}`)

    const { count: sharedCount } = await admin.from('coaching_modules').select('*', { count: 'exact', head: true }).is('user_id', null)
    test('curriculum:shared>=12', (sharedCount || 0) >= 12, `${sharedCount} shared`)

    // ===== TRANSFORMATION OBJECTIVES =====
    const { data: objectives } = await admin.from('transformation_objectives')
      .select('id, objective, status, user_id')
      .eq('user_id', testUserId)
    test('objectives:exist', (objectives?.length || 0) > 0, `${objectives?.length || 0}`)

    const autoActivated = objectives?.filter(o => o.status === 'active') || []
    test('objectives:none_auto_activated', autoActivated.length === 0, `${autoActivated.length} active (should be 0 until Integration)`)

    // Objectives belong only to test user
    const { data: allObj } = await admin.from('transformation_objectives').select('user_id')
    const objUserIds = [...new Set(allObj?.map(o => o.user_id) || [])]
    test('objectives:single_user', objUserIds.length <= 1 && (objUserIds[0] === testUserId || objUserIds.length === 0))

    // ===== RLS VERIFICATION =====
    // Verify RLS is enabled on critical tables by checking that policies exist
    const rlsTables = ['transformation_objectives', 'coaching_commitments', 'coaching_operating_model', 'coaching_sessions', 'coaching_progress']
    for (const t of rlsTables) {
      // Service role bypasses RLS, so we can't directly test it here.
      // Instead verify the user_id column exists (required for RLS policies)
      const { data: rows } = await admin.from(t).select('user_id').limit(1)
      test(`rls:${t}_has_user_id`, rows !== null)
    }

    // Shared knowledge should NOT require user_id match
    const { data: sharedKnowledge } = await admin.from('knowledge_principles').select('id').limit(5)
    test('rls:shared_knowledge_readable', (sharedKnowledge?.length || 0) > 0, `${sharedKnowledge?.length || 0} principles`)

    // ===== COACHING ENGINE =====
    try {
      const coachResp = await fetch(`${supabaseUrl}/functions/v1/ai-coach`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${serviceKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [{ role: 'user', content: '__BUILD_PROMPT_ONLY__' }],
          programSlug: 'personal-mastery',
          sessionType: 'integration',
        }),
      })
      const coachData = await coachResp.json()
      const prompt = coachData.prompt || coachData.response || ''
      test('engine:responds', coachResp.ok, `${coachResp.status}`)
      test('engine:integration_playbook', prompt.includes('DISCOVERY INTEGRATION'), `loaded`)
      test('engine:objectives_in_context', prompt.includes('TRANSFORMATION OBJECTIVES'), `present`)
      test('engine:profile_loaded', prompt.includes('Vision:') || prompt.includes('PARTICIPANT PROFILE'), `present`)
      test('engine:constitution_loaded', prompt.includes('COACHING CONSTITUTION') || prompt.includes('Academy coaching'), `present`)
    } catch (e) {
      test('engine:responds', false, e.message)
    }

    // ===== PROCESS-SESSION ENDPOINT =====
    try {
      const procResp = await fetch(`${supabaseUrl}/functions/v1/process-session`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${serviceKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_id: '00000000-0000-0000-0000-000000000000' }),
      })
      test('processing:endpoint_active', procResp.status === 404 || procResp.ok, `status ${procResp.status}`)
    } catch (e) {
      test('processing:endpoint_active', false, e.message)
    }

    // ===== SUMMARY =====
    const passed = results.filter(r => r.pass).length
    const failed = results.filter(r => !r.pass).length

    return respond({
      summary: { total: results.length, passed, failed },
      failed_tests: results.filter(r => !r.pass),
      all_results: results,
      user: testUserEmail,
      timestamp: new Date().toISOString(),
    })

  } catch (err) {
    return respond({ error: err.message }, 500)
  }
})

function respond(body: any, status = 200) {
  return new Response(JSON.stringify(body, null, 2), {
    status, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
  })
}
