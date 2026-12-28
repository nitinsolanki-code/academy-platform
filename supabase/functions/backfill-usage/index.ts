import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Backfill coaching_usage records that have no session_id
// Matches usage records to sessions by timestamp proximity (within 5 minutes of session start)
// Idempotent: only updates records where session_id IS NULL

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )

    // Load all sessions with their time ranges
    const { data: sessions } = await supabase
      .from('coaching_sessions')
      .select('id, user_id, session_date, coaching_context')
      .order('session_date', { ascending: true })

    // Load orphan usage records (no session_id)
    const { data: orphans } = await supabase
      .from('coaching_usage')
      .select('id, user_id, created_at')
      .is('session_id', null)
      .order('created_at', { ascending: true })

    if (!orphans?.length) {
      return new Response(JSON.stringify({ message: 'No orphan usage records', orphans: 0 }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    let matched = 0
    let unmatched = 0
    const updates: { id: string, session_id: string }[] = []

    for (const usage of orphans) {
      const usageTime = new Date(usage.created_at).getTime()

      // Find the closest session for this user within 10 minutes
      const userSessions = (sessions || []).filter(s => s.user_id === usage.user_id)
      let bestSession: any = null
      let bestDist = Infinity

      for (const session of userSessions) {
        const sessionStart = new Date(session.session_date).getTime()
        const duration = session.coaching_context?.duration || 300 // default 5 min
        const sessionEnd = sessionStart + (duration * 1000) + (5 * 60 * 1000) // session + 5 min buffer for grading

        // Usage should be during or shortly after the session
        if (usageTime >= sessionStart - 60000 && usageTime <= sessionEnd) {
          const dist = Math.abs(usageTime - sessionStart)
          if (dist < bestDist) {
            bestDist = dist
            bestSession = session
          }
        }
      }

      if (bestSession) {
        updates.push({ id: usage.id, session_id: bestSession.id })
        matched++
      } else {
        unmatched++
      }
    }

    // Apply updates in batches
    let applied = 0
    for (const update of updates) {
      const { error } = await supabase
        .from('coaching_usage')
        .update({ session_id: update.session_id })
        .eq('id', update.id)
      if (!error) applied++
    }

    return new Response(JSON.stringify({
      orphans: orphans.length,
      matched,
      unmatched,
      applied,
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
