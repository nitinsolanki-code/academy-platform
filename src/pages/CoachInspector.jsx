import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';
import { BUILD_VERSION, BUILD_TIMESTAMP } from '../buildInfo';

export default function CoachInspector() {
  const navigate = useNavigate();
  const { profile } = useUser();
  const [activeProgram, setActiveProgram] = useState(null);
  const [knowledgeCounts, setKnowledgeCounts] = useState({});
  const [memoryCounts, setMemoryCounts] = useState({ approved: 0, excluded: 0, pending: 0 });
  const [lastSession, setLastSession] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setLoading(false); return; }

      const [progRes, prinRes, intRes, expRes, fwRes, omApproved, omPending, omExcluded, sessRes, commitRes, journalRes] = await Promise.all([
        supabase.from('coaching_programs').select('*').eq('user_id', user.id).eq('status', 'active').limit(1).maybeSingle(),
        supabase.from('knowledge_principles').select('*'),
        supabase.from('knowledge_interventions').select('*'),
        supabase.from('knowledge_experts').select('*'),
        supabase.from('knowledge_frameworks').select('*'),
        supabase.from('coaching_operating_model').select('id', { count: 'exact', head: true }).eq('user_id', user.id).eq('approved', true).neq('classification', 'rejected_hypothesis'),
        supabase.from('coaching_operating_model').select('id', { count: 'exact', head: true }).eq('user_id', user.id).eq('approved', false).neq('classification', 'rejected_hypothesis'),
        supabase.from('coaching_operating_model').select('id', { count: 'exact', head: true }).eq('user_id', user.id).eq('classification', 'rejected_hypothesis'),
        supabase.from('coaching_sessions').select('id, session_date, focus, program_slug, coaching_context, prompt_source, resolved_model, quality_notes, session_status').eq('user_id', user.id).neq('session_status', 'test').order('session_date', { ascending: false }).limit(1).maybeSingle(),
        supabase.from('commitments').select('id', { count: 'exact', head: true }).eq('user_id', user.id).in('status', ['planned', 'in_progress']),
        supabase.from('journal_entries').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
      ]);

      setActiveProgram(progRes.data || null);
      setMemoryCounts({
        approved: omApproved.count || 0,
        pending: omPending.count || 0,
        excluded: omExcluded.count || 0,
        commitments: commitRes.count || 0,
        journal: journalRes.count || 0,
      });
      setLastSession(sessRes.data || null);

      const prinData = prinRes.data || [];
      const intData = intRes.data || [];

      const principlesByProgram = {};
      prinData.forEach(p => {
        (p.programs || []).forEach(slug => {
          principlesByProgram[slug] = (principlesByProgram[slug] || 0) + 1;
        });
      });
      const interventionsByProgram = {};
      intData.forEach(i => {
        (i.programs || []).forEach(slug => {
          interventionsByProgram[slug] = (interventionsByProgram[slug] || 0) + 1;
        });
      });

      setKnowledgeCounts({
        totalPrinciples: prinData.length,
        totalInterventions: intData.length,
        totalExperts: expRes.data?.length || 0,
        totalFrameworks: fwRes.data?.length || 0,
        principlesByProgram,
        interventionsByProgram,
      });
      setLoading(false);
    };
    load();
  }, []);

  if (loading) {
    return <Layout userName={profile?.display_name}><div className="loading"><div className="loading-spinner" /></div></Layout>;
  }

  const promptLayers = [
    'Philosophy (core coaching identity)',
    'Program-specific philosophy',
    'Coaching Constitution (priority hierarchy)',
    'Behavior rules (coaching mode aware)',
    'Intensity modifier',
    'Style modifier',
    'Discovery playbook (if discovery session)',
    'Participant profile (vision, identity, north star)',
    'Operating model (approved observations)',
    'Session history (last 3 sessions)',
    'Knowledge principles (up to 12, program-filtered)',
    'Knowledge interventions (up to 8, program-filtered)',
    'Active commitments',
    'Interaction mode (text or voice)',
    'Calibration or drafts instruction',
  ];

  const KNOWLEDGE_SLUG_MAP = {
    'personal-mastery': 'personal-mastery',
    'executive-business': 'business-mastery',
    'dating-relationships': 'dating-mastery',
    'spiritual-mastery': 'spiritual-mastery',
    'mental-performance': 'mental-performance',
    'communication-influence': 'communication',
    'financial-entrepreneurship': 'financial-mindset',
    'health-vitality': 'health-vitality',
    'sales-deals': 'sales-mastery',
  };

  const activeProgramKnowledgeSlug = activeProgram ? (KNOWLEDGE_SLUG_MAP[activeProgram.slug] || activeProgram.slug) : null;

  return (
    <Layout userName={profile?.display_name}>
      <button className="btn-secondary" onClick={() => navigate('/coaching')}
        style={{ marginBottom: 24, padding: '6px 14px', fontSize: '0.65rem' }}>
        &larr; Back
      </button>

      <h1 className="page-title" style={{ fontWeight: 300 }}>Coach Intelligence Inspector</h1>
      <p className="page-subtitle" style={{ marginBottom: 32 }}>
        What the coach actually uses at runtime.
      </p>

      {activeProgram && (
        <>
          <div className="eyebrow" style={{ marginBottom: 12 }}>Active Program Configuration</div>
          <div className="card" style={{ borderLeft: '3px solid var(--accent)', padding: '24px 28px', marginBottom: 24 }}>
            <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.2rem', fontWeight: 400, margin: '0 0 16px 0' }}>
              {activeProgram.name}
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px 24px' }}>
              {[
                ['Coach', activeProgram.coach_name],
                ['Personality', activeProgram.coach_personality],
                ['Style', activeProgram.coach_style],
                ['Intensity', activeProgram.coach_intensity],
                ['Mode', activeProgram.coaching_mode],
                ['Model', activeProgram.coach_model || 'Default'],
                ['Voice', activeProgram.coach_voice_id ? activeProgram.coach_voice_id.slice(0, 12) + '...' : null],
                ['Slug', activeProgram.slug],
                ['Status', activeProgram.status],
              ].map(([label, val]) => (
                <div key={label}>
                  <div className="stat-label">{label}</div>
                  <div style={{ fontSize: '0.82rem', fontWeight: 300 }}>{val || '\u2014'}</div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      <div className="eyebrow" style={{ marginBottom: 12 }}>Knowledge Library</div>
      <div className="card" style={{ padding: '24px 28px', marginBottom: 24 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }}>
          {[
            ['Experts', knowledgeCounts.totalExperts],
            ['Frameworks', knowledgeCounts.totalFrameworks],
            ['Principles', knowledgeCounts.totalPrinciples],
            ['Interventions', knowledgeCounts.totalInterventions],
          ].map(([label, count]) => (
            <div key={label} style={{ textAlign: 'center' }}>
              <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.5rem', fontWeight: 300 }}>{count}</div>
              <div className="stat-label">{label}</div>
            </div>
          ))}
        </div>

        {activeProgram && activeProgramKnowledgeSlug && (
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 16 }}>
            <div className="stat-label" style={{ marginBottom: 8 }}>
              Available for {activeProgram.name}
            </div>
            <div style={{ fontSize: '0.82rem', fontWeight: 300 }}>
              {knowledgeCounts.principlesByProgram[activeProgramKnowledgeSlug] || 0} principles &middot;{' '}
              {knowledgeCounts.interventionsByProgram[activeProgramKnowledgeSlug] || 0} interventions
            </div>
          </div>
        )}
      </div>

      {/* Personal Intelligence */}
      <div className="eyebrow" style={{ marginBottom: 12 }}>Personal Intelligence</div>
      <div className="card" style={{ padding: '24px 28px', marginBottom: 24 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginBottom: 16 }}>
          {[
            ['Approved Memory', memoryCounts.approved, 'var(--success)'],
            ['Pending Review', memoryCounts.pending, memoryCounts.pending > 0 ? 'var(--warning)' : 'var(--text-mid)'],
            ['Excluded', memoryCounts.excluded, 'var(--text-mid)'],
          ].map(([label, count, color]) => (
            <div key={label} style={{ textAlign: 'center' }}>
              <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.5rem', fontWeight: 300, color }}>{count}</div>
              <div className="stat-label">{label}</div>
            </div>
          ))}
        </div>
        <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12, display: 'flex', gap: 24 }}>
          <div>
            <div className="stat-label">Commitments</div>
            <div style={{ fontSize: '0.85rem', fontWeight: 300 }}>{memoryCounts.commitments} active</div>
          </div>
          <div>
            <div className="stat-label">Journal</div>
            <div style={{ fontSize: '0.85rem', fontWeight: 300 }}>{memoryCounts.journal} entries</div>
          </div>
        </div>
      </div>

      {/* Last Session Runtime */}
      <div className="eyebrow" style={{ marginBottom: 12 }}>Last Session Runtime</div>
      <div className="card" style={{ padding: '24px 28px', marginBottom: 24 }}>
        {lastSession ? (() => {
          const ctx = lastSession.coaching_context || {};
          const grades = lastSession.quality_notes ? (typeof lastSession.quality_notes === 'string' ? JSON.parse(lastSession.quality_notes) : lastSession.quality_notes) : null;
          const graderStatus = grades?.grader_status || {};
          const gradersCompleted = [graderStatus.gpt, graderStatus.claude, graderStatus.gemini].filter(s => s === 'completed').length;
          return (
            <>
              <div style={{ fontSize: '0.85rem', fontWeight: 400, marginBottom: 12 }}>
                {lastSession.focus || 'Session'} — {new Date(lastSession.session_date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 24px', fontSize: '0.82rem', fontWeight: 300 }}>
                <div><span style={{ color: 'var(--text-mid)' }}>Program:</span> {lastSession.program_slug || '—'}</div>
                <div><span style={{ color: 'var(--text-mid)' }}>Prompt source:</span> {lastSession.prompt_source || '—'}</div>
                <div><span style={{ color: 'var(--text-mid)' }}>Conversation model:</span> {ctx.conversation_model || lastSession.resolved_model || '—'}</div>
                <div><span style={{ color: 'var(--text-mid)' }}>Prompt model:</span> {ctx.prompt_model || '—'}</div>
                <div><span style={{ color: 'var(--text-mid)' }}>Configured model:</span> {ctx.configured_model || '—'}</div>
                <div><span style={{ color: 'var(--text-mid)' }}>Provider:</span> {ctx.provider || '—'}</div>
                <div><span style={{ color: 'var(--text-mid)' }}>Duration:</span> {ctx.duration ? `${Math.round(ctx.duration / 60)} min` : '—'}</div>
                <div><span style={{ color: 'var(--text-mid)' }}>Exchanges:</span> {ctx.exchanges || '—'}</div>
                <div><span style={{ color: 'var(--text-mid)' }}>Graders:</span> {gradersCompleted}/3 completed</div>
                <div>
                  <span style={{ color: 'var(--text-mid)' }}>Score:</span>{' '}
                  {grades?.average ? `${grades.average}/100` : '—'}
                  {grades?.rating && grades.rating !== 'Weak' ? ` (${grades.rating})` : ''}
                </div>
              </div>
              {/* Grader failures */}
              {(graderStatus.gpt_failure || graderStatus.claude_failure || graderStatus.gemini_failure) && (
                <div style={{ marginTop: 12, padding: '8px 12px', background: 'var(--warning-bg)', fontSize: '0.75rem', fontWeight: 300 }}>
                  <div style={{ fontWeight: 500, marginBottom: 4, color: 'var(--warning)' }}>Grader failures</div>
                  {graderStatus.gpt_failure && <div>GPT: {graderStatus.gpt_failure}</div>}
                  {graderStatus.claude_failure && <div>Claude: {graderStatus.claude_failure}</div>}
                  {graderStatus.gemini_failure && <div>Gemini: {graderStatus.gemini_failure}</div>}
                </div>
              )}
              {/* Runtime retrieval evidence */}
              {ctx.retrieval && Object.keys(ctx.retrieval).length > 0 && (
                <div style={{ marginTop: 12, padding: '12px 16px', background: 'rgba(201,169,110,0.06)', borderLeft: '3px solid var(--accent, #c9a96e)' }}>
                  <div style={{ fontSize: '0.65rem', fontWeight: 600, letterSpacing: '1.5px', textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 8 }}>
                    Runtime Retrieval Evidence
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 20px', fontSize: '0.78rem', fontWeight: 300 }}>
                    <div>Profile: {ctx.retrieval.profile_loaded ? '✓ loaded' : '✗ missing'}</div>
                    <div>Operating model: {ctx.retrieval.operating_model_count || 0} records</div>
                    <div>Principles: {ctx.retrieval.knowledge_principles || 0}</div>
                    <div>Interventions: {ctx.retrieval.knowledge_interventions || 0}</div>
                    <div>Commitments: {ctx.retrieval.commitments_count || 0}</div>
                    <div>Journal: {ctx.retrieval.journal_entries || 0} entries</div>
                    {ctx.retrieval.curriculum_loaded !== undefined && (
                      <div>Curriculum: {ctx.retrieval.curriculum_loaded ? `✓ Week ${ctx.retrieval.curriculum_week} — ${ctx.retrieval.curriculum_title}` : '✗ not loaded'}</div>
                    )}
                    {ctx.retrieval.program_phase && (
                      <div>Phase: {ctx.retrieval.program_phase}</div>
                    )}
                    {ctx.retrieval.session_rhythm && (
                      <div>Rhythm: {ctx.retrieval.session_rhythm}</div>
                    )}
                  </div>
                </div>
              )}
              {!ctx.retrieval && (
                <div style={{ marginTop: 12, fontSize: '0.72rem', color: 'var(--text-light)' }}>
                  Runtime retrieval evidence requires a session using the updated coaching engine.
                </div>
              )}
            </>
          );
        })() : (
          <div style={{ fontSize: '0.85rem', color: 'var(--text-mid)', fontWeight: 300 }}>
            No coaching sessions recorded yet.
          </div>
        )}
      </div>

      {/* Prompt Architecture */}
      <div className="eyebrow" style={{ marginBottom: 12 }}>Prompt Architecture ({promptLayers.length} Layers)</div>
      <div className="card" style={{ padding: 0, marginBottom: 24 }}>
        {promptLayers.map((layer, i) => (
          <div key={i} style={{
            padding: '10px 28px',
            borderBottom: i < promptLayers.length - 1 ? '1px solid rgba(26,28,30,0.06)' : 'none',
            display: 'flex', alignItems: 'center', gap: 12,
          }}>
            <span style={{
              width: 20, height: 20,
              background: 'rgba(201,169,110,0.12)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '0.6rem', color: 'var(--text-mid)', flexShrink: 0,
            }}>
              {i + 1}
            </span>
            <span style={{ fontSize: '0.78rem', fontWeight: 300 }}>{layer}</span>
          </div>
        ))}
      </div>

      <div style={{ fontSize: '0.72rem', color: 'var(--text-light)', textAlign: 'center' }}>
        Runtime limits: 12 principles · 8 interventions · 50 operating model entries · 5 commitments · 5 journal entries
      </div>

      {/* Build Info */}
      <div style={{ marginTop: 32, padding: '16px 0', borderTop: '1px solid rgba(26,28,30,0.06)', textAlign: 'center' }}>
        <div style={{ fontSize: '0.68rem', color: 'var(--text-light)', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 4 }}>Build</div>
        <div style={{ fontFamily: 'monospace', fontSize: '0.75rem', color: 'var(--text-mid)' }}>
          {BUILD_VERSION} · {new Date(BUILD_TIMESTAMP).toLocaleString()}
        </div>
      </div>
    </Layout>
  );
}
