import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Authenticated regression tests — requires valid auth token
// Tests: schema integrity, RLS isolation, coaching engine, knowledge, objectives

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    // Require authentication
    const authHeader = req.headers.get('authorization')
    if (!authHeader) return respond({ error: 'Authentication required' }, 401)

    const token = authHeader.replace('Bearer ', '')
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || ''

    // Verify token
    const authResp = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { 'Authorization': `Bearer ${token}`, 'apikey': anonKey }
    })
    if (!authResp.ok) return respond({ error: 'Invalid token' }, 401)
    const authUser = await authResp.json()

    // Service role client for admin queries
    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    })
    // User client for RLS tests
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { autoRefreshToken: false, persistSession: false }
    })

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
      test(`schema:${t}_exists`, !error, error ? error.message : `${count} rows`)
    }

    // Check new columns on coaching_sessions
    const { data: sampleSess } = await admin.from('coaching_sessions').select('processing_status,processed_at,processing_version').limit(1)
    test('schema:sessions_processing_columns', sampleSess !== null, 'processing_status, processed_at, processing_version')

    // Check journal privacy column
    const { data: sampleJournal, error: journalErr } = await admin.from('journal_entries').select('share_with_coach').limit(0)
    test('schema:journal_share_with_coach', !journalErr, journalErr?.message)

    // ===== KNOWLEDGE LIBRARY =====
    const { count: expertCount } = await admin.from('knowledge_experts').select('*', { count: 'exact', head: true })
    test('knowledge:experts', (expertCount || 0) >= 44, `${expertCount} experts`)

    const { count: principleCount } = await admin.from('knowledge_principles').select('*', { count: 'exact', head: true })
    test('knowledge:principles', (principleCount || 0) >= 100, `${principleCount} principles`)

    const { count: interventionCount } = await admin.from('knowledge_interventions').select('*', { count: 'exact', head: true })
    test('knowledge:interventions', (interventionCount || 0) >= 100, `${interventionCount} interventions`)

    // All interventions have required fields
    const { data: incomplete } = await admin.from('knowledge_interventions')
      .select('name')
      .or('steps.is.null,use_when.is.null,do_not_use_when.is.null,barrier_type.is.null,reinforcement_strategy.is.null')
    test('knowledge:interventions_complete', (incomplete?.length || 0) === 0, `${incomplete?.length || 0} incomplete`)

    // ===== COACHING PROGRAMS =====
    const { count: progCount } = await admin.from('coaching_programs').select('*', { count: 'exact', head: true })
    test('programs:count', (progCount || 0) >= 9, `${progCount} programs`)

    // ===== CURRICULUM =====
    const { count: currCount } = await admin.from('coaching_modules').select('*', { count: 'exact', head: true })
    test('curriculum:modules_exist', (currCount || 0) >= 24, `${currCount} modules`)

    // Check shared curriculum (user_id IS NULL)
    const { count: sharedCount } = await admin.from('coaching_modules').select('*', { count: 'exact', head: true }).is('user_id', null)
    test('curriculum:shared_modules', (sharedCount || 0) >= 12, `${sharedCount} shared modules`)

    // ===== TRANSFORMATION OBJECTIVES =====
    const { data: objectives } = await admin.from('transformation_objectives')
      .select('id, objective, status, user_id')
      .eq('user_id', authUser.id)
    test('objectives:exist', (objectives?.length || 0) > 0, `${objectives?.length || 0} objectives for authenticated user`)

    // All objectives are proposed (not auto-activated)
    const autoActivated = objectives?.filter(o => o.status === 'active') || []
    test('objectives:none_auto_activated', autoActivated.length === 0, `${autoActivated.length} auto-activated (should be 0)`)

    // ===== RLS / USER ISOLATION =====
    // Test that user client can only see own objectives
    const { data: userObjectives } = await userClient.from('transformation_objectives').select('id')
    const { data: allObjectives } = await admin.from('transformation_objectives').select('id, user_id')
    const otherUserObjectives = allObjectives?.filter(o => o.user_id !== authUser.id) || []
    const userSeeingOthers = userObjectives?.filter(o => otherUserObjectives.some(oo => oo.id === o.id)) || []
    test('isolation:objectives_user_scoped', userSeeingOthers.length === 0, 'User cannot see other users\' objectives')

    // Test commitments isolation
    const { data: userCommitments } = await userClient.from('coaching_commitments').select('id')
    const { data: allCommitments } = await admin.from('coaching_commitments').select('id, user_id')
    const otherUserCommitments = allCommitments?.filter(c => c.user_id !== authUser.id) || []
    const userSeeingOtherCommits = userCommitments?.filter(c => otherUserCommitments.some(oc => oc.id === c.id)) || []
    test('isolation:commitments_user_scoped', userSeeingOtherCommits.length === 0, 'User cannot see other users\' commitments')

    // Test operating model isolation
    const { data: userOM } = await userClient.from('coaching_operating_model').select('id')
    test('isolation:operating_model_accessible', userOM !== null, `${userOM?.length || 0} entries visible to user`)

    // Test that shared knowledge IS accessible
    const { data: userKnowledge } = await userClient.from('knowledge_principles').select('id').limit(5)
    test('isolation:shared_knowledge_readable', (userKnowledge?.length || 0) > 0, `${userKnowledge?.length || 0} principles visible (shared)`)

    // Test journal privacy
    const { data: journalTest } = await userClient.from('journal_entries').select('id, share_with_coach').limit(1)
    test('isolation:journal_has_privacy_column', journalTest !== null, 'share_with_coach column exists')

    // ===== COACHING ENGINE =====
    // Test that ai-coach endpoint responds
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
      test('engine:ai_coach_responds', coachResp.ok, `${coachResp.status}`)
      test('engine:integration_playbook_loaded', prompt.includes('DISCOVERY INTEGRATION SESSION'), `${prompt.length} chars`)
      test('engine:objectives_in_context', prompt.includes('TRANSFORMATION OBJECTIVES'), 'Objectives section present in prompt')
      test('engine:profile_in_context', prompt.includes('PARTICIPANT PROFILE') || prompt.includes('Vision:'), 'Profile loaded')
    } catch (e) {
      test('engine:ai_coach_responds', false, e.message)
    }

    // ===== PROCESS-SESSION =====
    // Test that process-session endpoint responds (don't actually process)
    try {
      const procResp = await fetch(`${supabaseUrl}/functions/v1/process-session`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${serviceKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_id: '00000000-0000-0000-0000-000000000000' }),
      })
      const procData = await procResp.json()
      test('processing:endpoint_responds', procResp.status === 404 || procResp.ok, `${procResp.status}: ${procData.error || 'ok'}`)
    } catch (e) {
      test('processing:endpoint_responds', false, e.message)
    }

    // ===== SUMMARY =====
    const passed = results.filter(r => r.pass).length
    const failed = results.filter(r => !r.pass).length

    return respond({
      summary: { total: results.length, passed, failed },
      results,
      user: authUser.email,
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
