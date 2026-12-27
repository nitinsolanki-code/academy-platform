import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const VALID_DIMS = new Set(['identity','strengths','motivations','internal_barriers','external_barriers','decision_patterns','emotional_triggers','recovery_patterns','behavioral_tendencies','relationship_patterns','protective_behaviors','effective_interventions'])
const VALID_CLASS = new Set(['confirmed_fact','stated_aspiration','self_reported_tendency','observed_behavior','hypothesis','confirmed_insight','rejected_hypothesis','effective_intervention'])
const CLASS_FIX: Record<string,string> = { 'self_reported': 'self_reported_tendency' }

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' } })
  const h = { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' }

  try {
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    const records = await req.json()

    if (!Array.isArray(records)) {
      return new Response(JSON.stringify({ error: 'Expected JSON array' }), { status: 400, headers: h })
    }

    // Get user_id from existing records
    const { data: existing } = await sb.from('coaching_operating_model')
      .select('id, content, classification, approved, dimension')

    if (!existing?.length) {
      return new Response(JSON.stringify({ error: 'No existing records — cannot determine user_id' }), { status: 400, headers: h })
    }

    // Find user_id from first existing record
    const { data: firstRec } = await sb.from('coaching_operating_model')
      .select('user_id').limit(1).single()
    const userId = firstRec?.user_id
    if (!userId) {
      return new Response(JSON.stringify({ error: 'Cannot determine user_id' }), { status: 400, headers: h })
    }

    // Build dedup index from existing records (first 50 chars lowercase)
    const existingKeys = new Set(
      existing.map(e => (e.content || '').substring(0, 50).toLowerCase())
    )

    const results = {
      total: records.length,
      imported: 0,
      skipped_duplicate: 0,
      skipped_invalid: 0,
      classification_fixed: 0,
      validation_errors: [] as string[],
    }

    const toInsert = []

    for (let i = 0; i < records.length; i++) {
      const r = records[i]

      // Validate dimension
      if (!VALID_DIMS.has(r.dimension)) {
        results.skipped_invalid++
        results.validation_errors.push(`Record ${i}: invalid dimension "${r.dimension}"`)
        continue
      }

      // Fix and validate classification
      let classification = r.classification
      if (CLASS_FIX[classification]) {
        classification = CLASS_FIX[classification]
        results.classification_fixed++
      }
      if (!VALID_CLASS.has(classification)) {
        results.skipped_invalid++
        results.validation_errors.push(`Record ${i}: invalid classification "${r.classification}"`)
        continue
      }

      // Check content exists
      if (!r.content?.trim()) {
        results.skipped_invalid++
        results.validation_errors.push(`Record ${i}: empty content`)
        continue
      }

      // Dedup: check first 50 chars against existing
      const key = r.content.substring(0, 50).toLowerCase()
      if (existingKeys.has(key)) {
        results.skipped_duplicate++
        continue
      }

      // Also dedup within the import batch itself
      existingKeys.add(key)

      toInsert.push({
        user_id: userId,
        dimension: r.dimension,
        content: r.content.trim(),
        classification,
        supporting_context: r.supporting_context || null,
        approved: false, // Always import as unapproved
        program_slug: 'personal-mastery',
      })
    }

    // Insert all valid, non-duplicate records
    if (toInsert.length > 0) {
      const { data: inserted, error: insertErr } = await sb
        .from('coaching_operating_model')
        .insert(toInsert)
        .select('id')

      if (insertErr) {
        return new Response(JSON.stringify({ error: insertErr.message, results }), { status: 500, headers: h })
      }
      results.imported = inserted?.length || 0
    }

    // Final counts
    const { count: totalCount } = await sb.from('coaching_operating_model')
      .select('*', { count: 'exact', head: true })
    const { count: pendingCount } = await sb.from('coaching_operating_model')
      .select('*', { count: 'exact', head: true })
      .eq('approved', false)
      .neq('classification', 'rejected_hypothesis')
    const { count: approvedCount } = await sb.from('coaching_operating_model')
      .select('*', { count: 'exact', head: true })
      .eq('approved', true)
    const { count: excludedCount } = await sb.from('coaching_operating_model')
      .select('*', { count: 'exact', head: true })
      .eq('classification', 'rejected_hypothesis')

    return new Response(JSON.stringify({
      success: true,
      ...results,
      final_counts: {
        total: totalCount,
        pending: pendingCount,
        approved: approvedCount,
        excluded: excludedCount,
      },
    }), { headers: h })
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), { status: 500, headers: h })
  }
})
