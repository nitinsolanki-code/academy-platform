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

      const [progRes, prinRes, intRes, expRes, fwRes] = await Promise.all([
        supabase.from('coaching_programs').select('*').eq('user_id', user.id).eq('status', 'active').limit(1).maybeSingle(),
        supabase.from('knowledge_principles').select('*').eq('user_id', user.id),
        supabase.from('knowledge_interventions').select('*').eq('user_id', user.id),
        supabase.from('knowledge_experts').select('*').eq('user_id', user.id),
        supabase.from('knowledge_frameworks').select('*').eq('user_id', user.id),
      ]);

      setActiveProgram(progRes.data || null);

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

      <div className="eyebrow" style={{ marginBottom: 12 }}>Prompt Architecture (15 Layers)</div>
      <div className="card" style={{ padding: 0 }}>
        {promptLayers.map((layer, i) => (
          <div key={i} style={{
            padding: '12px 28px',
            borderBottom: i < promptLayers.length - 1 ? '1px solid rgba(26,28,30,0.06)' : 'none',
            display: 'flex', alignItems: 'center', gap: 12,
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
