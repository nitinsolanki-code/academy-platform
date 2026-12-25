import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

export default function CoachInspector() {
  const navigate = useNavigate();
  const { profile } = useUser();
  const [activeProgram, setActiveProgram] = useState(null);
  const [knowledgeCounts, setKnowledgeCounts] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setLoading(false); return; }
    const uid = user.id;
    await Promise.allSettled([
      supabase.from('coaching_programs').select('*').eq('user_id', uid).eq('status', 'active').limit(1).maybeSingle(),
      supabase.from('knowledge_principles').select('program_slug').eq('user_id', uid),
      supabase.from('knowledge_interventions').select('program_slug').eq('user_id', uid),
      supabase.from('knowledge_experts').select('id', { count: 'exact', head: true }).eq('user_id', uid),
      supabase.from('knowledge_frameworks').select('id', { count: 'exact', head: true }).eq('user_id', uid),
    ]).then(([progRes, prinRes, intRes, expRes, fwRes]) => {
      setActiveProgram(progRes.status === 'fulfilled' ? progRes.value.data : null);

      // Count principles by program
      const prinData = prinRes.status === 'fulfilled' ? (prinRes.value.data || []) : [];
      const intData = intRes.status === 'fulfilled' ? (intRes.value.data || []) : [];
      const counts = {
        totalPrinciples: prinData.length,
        totalInterventions: intData.length,
        totalExperts: expRes.status === 'fulfilled' ? (expRes.value.count || 0) : 0,
        totalFrameworks: fwRes.status === 'fulfilled' ? (fwRes.value.count || 0) : 0,
        principlesByProgram: {},
        interventionsByProgram: {},
      };
      prinData.forEach(p => {
        const s = p.program_slug || 'general';
        counts.principlesByProgram[s] = (counts.principlesByProgram[s] || 0) + 1;
      });
      intData.forEach(p => {
        const s = p.program_slug || 'general';
        counts.interventionsByProgram[s] = (counts.interventionsByProgram[s] || 0) + 1;
      });
      setKnowledgeCounts(counts);
      setLoading(false);
    });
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

      {/* Active Program Config */}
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
                ['Voice', activeProgram.coach_voice_id?.slice(0, 12) + '...'],
                ['Slug', activeProgram.slug],
                ['Status', activeProgram.status],
              ].map(([label, val]) => (
                <div key={label}>
                  <div className="stat-label">{label}</div>
                  <div style={{ fontSize: '0.82rem', fontWeight: 300 }}>{val || '—'}</div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Knowledge Counts */}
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

        {activeProgram && (
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 16 }}>
            <div className="stat-label" style={{ marginBottom: 8 }}>
              Available for {activeProgram.name}
            </div>
            <div style={{ fontSize: '0.82rem', fontWeight: 300 }}>
              {knowledgeCounts.principlesByProgram[activeProgram.slug] || 0} principles &middot;{' '}
              {knowledgeCounts.interventionsByProgram[activeProgram.slug] || 0} interventions
            </div>
          </div>
        )}
      </div>

      {/* Prompt Layers */}
      <div className="eyebrow" style={{ marginBottom: 12 }}>Prompt Architecture (15 Layers)</div>
      <div className="card" style={{ padding: 0 }}>
        {promptLayers.map((layer, i) => (
          <div key={i} style={{
            padding: '12px 28px',
            borderBottom: i < promptLayers.length - 1 ? '1px solid rgba(26,28,30,0.06)' : 'none',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
          }}>
            <span style={{
              width: 22, height: 22, borderRadius: '50%',
              background: 'rgba(201,169,110,0.12)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '0.65rem', color: 'var(--text-mid)', flexShrink: 0,
            }}>
              {i + 1}
            </span>
            <span style={{ fontSize: '0.82rem', fontWeight: 300 }}>{layer}</span>
          </div>
        ))}
      </div>

      <div style={{ marginTop: 24, fontSize: '0.72rem', color: 'var(--text-light)', textAlign: 'center' }}>
        Runtime limits: 12 principles, 8 interventions, 20 operating model entries, 5 commitments
      </div>
    </Layout>
  );
}
