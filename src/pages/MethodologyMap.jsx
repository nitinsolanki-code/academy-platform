import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

// Normalize legacy knowledge slugs to canonical coaching_programs slugs
const SLUG_ALIASES = {
  'business-mastery': 'executive-business',
  'dating-mastery': 'dating-relationships',
  'sales-deal-mastery': 'sales-deals',
  'spiritual-development': 'spiritual-mastery',
  'mental-performance-mastery': 'mental-performance',
  'health-vitality-mastery': 'health-vitality',
  'communication-mastery': 'communication-influence',
  'financial-mastery': 'financial-entrepreneurship',
};
const normalizeSlug = (slug) => SLUG_ALIASES[slug] || slug;

export default function MethodologyMap() {
  const navigate = useNavigate();
  const { profile } = useUser();
  const [experts, setExperts] = useState([]);
  const [principles, setPrinciples] = useState([]);
  const [interventions, setInterventions] = useState([]);
  const [frameworks, setFrameworks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedSections, setExpandedSections] = useState({});
  const [allExpanded, setAllExpanded] = useState(false);

  useEffect(() => {
    const load = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setLoading(false); return; }
      const [expRes, prinRes, intRes, fwRes] = await Promise.allSettled([
        supabase.from('knowledge_experts').select('*').eq('user_id', user.id).order('name'),
        supabase.from('knowledge_principles').select('*').eq('user_id', user.id),
        supabase.from('knowledge_interventions').select('*').eq('user_id', user.id),
        supabase.from('knowledge_frameworks').select('*').eq('user_id', user.id).order('name'),
      ]);
      setExperts(expRes.status === 'fulfilled' ? (expRes.value.data || []) : []);
      setPrinciples(prinRes.status === 'fulfilled' ? (prinRes.value.data || []) : []);
      setInterventions(intRes.status === 'fulfilled' ? (intRes.value.data || []) : []);
      setFrameworks(fwRes.status === 'fulfilled' ? (fwRes.value.data || []) : []);
      setLoading(false);
    };
    load();
  }, []);

  const toggleSection = (key) => {
    setExpandedSections(prev => ({ ...prev, [key]: !prev[key] }));
  };

  if (loading) {
    return <Layout userName={profile?.display_name}><div className="loading"><div className="loading-spinner" /></div></Layout>;
  }

  // Group experts by their programs (with slug normalization + deduplication)
  const programGroups = {};
  experts.forEach(exp => {
    const progs = exp.programs || ['general'];
    const normalizedSlugs = [...new Set((Array.isArray(progs) ? progs : [progs]).map(normalizeSlug))];
    normalizedSlugs.forEach(slug => {
      if (!programGroups[slug]) programGroups[slug] = [];
      if (!programGroups[slug].some(existing => existing.id === exp.id)) {
        programGroups[slug].push(exp);
      }
    });
  });

  const slugToName = {
    'personal-mastery': 'Personal Mastery',
    'executive-business': 'Executive & Business',
    'dating-relationships': 'Dating & Relationships',
    'spiritual-mastery': 'Spiritual Mastery',
    'communication-influence': 'Communication & Influence',
    'financial-entrepreneurship': 'Financial & Entrepreneurship',
    'mental-performance': 'Mental Performance',
    'health-vitality': 'Health & Vitality',
    'sales-deals': 'Sales & Deal Mastery',
    'general': 'Cross-Program',
  };

  // Group principles, interventions, frameworks per program
  // WS3: Normalize slugs AND deduplicate by id to prevent items with both legacy
  // and canonical slugs from appearing twice under the same canonical program
  const principlesByProgram = {};
  principles.forEach(p => {
    const progs = p.programs || ['general'];
    // Normalize all slugs and deduplicate
    const normalizedSlugs = [...new Set((Array.isArray(progs) ? progs : [progs]).map(normalizeSlug))];
    normalizedSlugs.forEach(slug => {
      if (!principlesByProgram[slug]) principlesByProgram[slug] = [];
      // Deduplicate by id — don't add if already present
      if (!principlesByProgram[slug].some(existing => existing.id === p.id)) {
        principlesByProgram[slug].push(p);
      }
    });
  });

  const interventionsByProgram = {};
  interventions.forEach(i => {
    const progs = i.programs || ['general'];
    const normalizedSlugs = [...new Set((Array.isArray(progs) ? progs : [progs]).map(normalizeSlug))];
    normalizedSlugs.forEach(slug => {
      if (!interventionsByProgram[slug]) interventionsByProgram[slug] = [];
      if (!interventionsByProgram[slug].some(existing => existing.id === i.id)) {
        interventionsByProgram[slug].push(i);
      }
    });
  });

  const frameworksByProgram = {};
  frameworks.forEach(f => {
    const progs = f.programs || ['general'];
    const normalizedSlugs = [...new Set((Array.isArray(progs) ? progs : [progs]).map(normalizeSlug))];
    normalizedSlugs.forEach(slug => {
      if (!frameworksByProgram[slug]) frameworksByProgram[slug] = [];
      if (!frameworksByProgram[slug].some(existing => existing.id === f.id)) {
        frameworksByProgram[slug].push(f);
      }
    });
  });

  // Merge all slugs that have any data
  const allSlugs = new Set([
    ...Object.keys(programGroups),
    ...Object.keys(principlesByProgram),
    ...Object.keys(interventionsByProgram),
    ...Object.keys(frameworksByProgram),
  ]);
  const sortedSlugs = [...allSlugs].sort((a, b) =>
    (a === 'personal-mastery' ? -1 : b === 'personal-mastery' ? 1 : a.localeCompare(b))
  );

  return (
    <Layout userName={profile?.display_name}>
      <button className="btn-secondary" onClick={() => navigate('/coaching')}
        style={{ marginBottom: 24, padding: '6px 14px', fontSize: '0.65rem' }}>
        &larr; Back
      </button>

      <h1 className="page-title" style={{ fontWeight: 300 }}>Methodology Maps</h1>
      <p className="page-subtitle" style={{ marginBottom: 16 }}>
        Expert knowledge, principles, interventions and frameworks powering each program.
      </p>

      {/* Knowledge foundation summary */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 24 }}>
        {[
          { label: 'Experts', count: experts.length },
          { label: 'Principles', count: principles.length },
          { label: 'Interventions', count: interventions.length },
          { label: 'Frameworks', count: frameworks.length },
        ].map(item => (
          <div key={item.label} style={{ textAlign: 'center', padding: '12px 8px', borderRadius: 8, border: '1px solid var(--border)' }}>
            <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.4rem', fontWeight: 300 }}>{item.count}</div>
            <div style={{ fontSize: '0.65rem', fontWeight: 600, letterSpacing: '1.5px', textTransform: 'uppercase', color: 'var(--text-mid)' }}>{item.label}</div>
          </div>
        ))}
      </div>
      <div style={{ marginBottom: 32 }}>
        <button onClick={() => {
          if (allExpanded) {
            setExpandedSections({});
            setAllExpanded(false);
          } else {
            const all = {};
            sortedSlugs.forEach(slug => {
              ['experts', 'principles', 'interventions', 'frameworks'].forEach(type => {
                all[`${slug}-${type}`] = true;
              });
            });
            setExpandedSections(all);
            setAllExpanded(true);
          }
        }} style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 6, padding: '4px 12px', fontSize: '0.72rem', cursor: 'pointer', color: 'var(--text-mid)' }}>
          {allExpanded ? 'Collapse all' : 'Expand all'}
        </button>
      </div>

      {sortedSlugs.map(slug => {
        const slugExperts = programGroups[slug] || [];
        const slugPrinciples = principlesByProgram[slug] || [];
        const slugInterventions = interventionsByProgram[slug] || [];
        const slugFrameworks = frameworksByProgram[slug] || [];

        return (
          <div key={slug} style={{ marginBottom: 40 }}>
            <div className="eyebrow" style={{ marginBottom: 4 }}>
              {slugToName[slug] || slug}
            </div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-light)', marginBottom: 16 }}>
              {slugExperts.length} experts &middot; {slugPrinciples.length} principles &middot; {slugInterventions.length} interventions
              {slugFrameworks.length > 0 && <> &middot; {slugFrameworks.length} frameworks</>}
            </div>

            {/* Experts */}
            {slugExperts.length > 0 && (
              <div className="card" style={{ padding: 0, marginBottom: 12 }}>
                <div
                  onClick={() => toggleSection(`${slug}-experts`)}
                  style={{
                    padding: '14px 28px', cursor: 'pointer', display: 'flex',
                    justifyContent: 'space-between', alignItems: 'center',
                    borderBottom: expandedSections[`${slug}-experts`] ? '1px solid rgba(26,28,30,0.06)' : 'none',
                  }}
                >
                  <span style={{ fontSize: '0.7rem', fontWeight: 600, letterSpacing: '1.5px', textTransform: 'uppercase', color: 'var(--text-mid)' }}>
                    Experts ({slugExperts.length})
                  </span>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-light)', transform: expandedSections[`${slug}-experts`] ? 'rotate(90deg)' : 'none', transition: 'transform 0.2s' }}>&#8250;</span>
                </div>
                {expandedSections[`${slug}-experts`] && slugExperts.map((exp, i) => (
                  <div key={exp.id || i} style={{
                    padding: '12px 28px',
                    borderBottom: i < slugExperts.length - 1 ? '1px solid rgba(26,28,30,0.06)' : 'none',
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                      <span style={{ fontFamily: 'var(--font-serif)', fontSize: '0.92rem', fontWeight: 400 }}>
                        {exp.name}
                      </span>
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-light)' }}>
                        {exp.field || exp.specialty || ''}
                      </span>
                    </div>
                    {exp.methodology_summary && (
                      <p style={{ fontSize: '0.76rem', color: 'var(--text-mid)', margin: '4px 0 0 0', lineHeight: 1.5 }}>
                        {exp.methodology_summary}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Principles */}
            {slugPrinciples.length > 0 && (
              <div className="card" style={{ padding: 0, marginBottom: 12 }}>
                <div
                  onClick={() => toggleSection(`${slug}-principles`)}
                  style={{
                    padding: '14px 28px', cursor: 'pointer', display: 'flex',
                    justifyContent: 'space-between', alignItems: 'center',
                    borderBottom: expandedSections[`${slug}-principles`] ? '1px solid rgba(26,28,30,0.06)' : 'none',
                  }}
                >
                  <span style={{ fontSize: '0.7rem', fontWeight: 600, letterSpacing: '1.5px', textTransform: 'uppercase', color: 'var(--text-mid)' }}>
                    Principles ({slugPrinciples.length})
                  </span>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-light)', transform: expandedSections[`${slug}-principles`] ? 'rotate(90deg)' : 'none', transition: 'transform 0.2s' }}>&#8250;</span>
                </div>
                {expandedSections[`${slug}-principles`] && slugPrinciples.map((prin, i) => (
                  <div key={prin.id || i} style={{
                    padding: '10px 28px',
                    borderBottom: i < slugPrinciples.length - 1 ? '1px solid rgba(26,28,30,0.06)' : 'none',
                  }}>
                    <div style={{ fontSize: '0.85rem', fontWeight: 400, color: 'var(--text)' }}>
                      {prin.title}
                    </div>
                    {prin.description && (
                      <p style={{ fontSize: '0.74rem', color: 'var(--text-mid)', margin: '3px 0 0 0', lineHeight: 1.5 }}>
                        {prin.description.length > 200 ? prin.description.slice(0, 200) + '...' : prin.description}
                      </p>
                    )}
                    {prin.expert_name && (
                      <span style={{ fontSize: '0.65rem', color: 'var(--text-light)', fontStyle: 'italic' }}>
                        {prin.expert_name}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Interventions */}
            {slugInterventions.length > 0 && (
              <div className="card" style={{ padding: 0, marginBottom: 12 }}>
                <div
                  onClick={() => toggleSection(`${slug}-interventions`)}
                  style={{
                    padding: '14px 28px', cursor: 'pointer', display: 'flex',
                    justifyContent: 'space-between', alignItems: 'center',
                    borderBottom: expandedSections[`${slug}-interventions`] ? '1px solid rgba(26,28,30,0.06)' : 'none',
                  }}
                >
                  <span style={{ fontSize: '0.7rem', fontWeight: 600, letterSpacing: '1.5px', textTransform: 'uppercase', color: 'var(--text-mid)' }}>
                    Interventions ({slugInterventions.length})
                  </span>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-light)', transform: expandedSections[`${slug}-interventions`] ? 'rotate(90deg)' : 'none', transition: 'transform 0.2s' }}>&#8250;</span>
                </div>
                {expandedSections[`${slug}-interventions`] && slugInterventions.map((intv, i) => (
                  <div key={intv.id || i} style={{
                    padding: '10px 28px',
                    borderBottom: i < slugInterventions.length - 1 ? '1px solid rgba(26,28,30,0.06)' : 'none',
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                      <span style={{ fontSize: '0.85rem', fontWeight: 400, color: 'var(--text)' }}>
                        {intv.name || intv.title}
                      </span>
                      {intv.barrier_type && (
                        <span style={{ fontSize: '0.62rem', padding: '2px 8px', borderRadius: 3, background: 'rgba(26,28,30,0.04)', color: 'var(--text-light)' }}>
                          {intv.barrier_type}
                        </span>
                      )}
                    </div>
                    {intv.description && (
                      <p style={{ fontSize: '0.74rem', color: 'var(--text-mid)', margin: '3px 0 0 0', lineHeight: 1.5 }}>
                        {intv.description.length > 200 ? intv.description.slice(0, 200) + '...' : intv.description}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Frameworks */}
            {slugFrameworks.length > 0 && (
              <div className="card" style={{ padding: 0, marginBottom: 12 }}>
                <div
                  onClick={() => toggleSection(`${slug}-frameworks`)}
                  style={{
                    padding: '14px 28px', cursor: 'pointer', display: 'flex',
                    justifyContent: 'space-between', alignItems: 'center',
                    borderBottom: expandedSections[`${slug}-frameworks`] ? '1px solid rgba(26,28,30,0.06)' : 'none',
                  }}
                >
                  <span style={{ fontSize: '0.7rem', fontWeight: 600, letterSpacing: '1.5px', textTransform: 'uppercase', color: 'var(--text-mid)' }}>
                    Frameworks ({slugFrameworks.length})
                  </span>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-light)', transform: expandedSections[`${slug}-frameworks`] ? 'rotate(90deg)' : 'none', transition: 'transform 0.2s' }}>&#8250;</span>
                </div>
                {expandedSections[`${slug}-frameworks`] && slugFrameworks.map((fw, i) => (
                  <div key={fw.id || i} style={{
                    padding: '10px 28px',
                    borderBottom: i < slugFrameworks.length - 1 ? '1px solid rgba(26,28,30,0.06)' : 'none',
                  }}>
                    <div style={{ fontSize: '0.85rem', fontWeight: 400, color: 'var(--text)' }}>
                      {fw.name}
                    </div>
                    {fw.description && (
                      <p style={{ fontSize: '0.74rem', color: 'var(--text-mid)', margin: '3px 0 0 0', lineHeight: 1.5 }}>
                        {fw.description.length > 200 ? fw.description.slice(0, 200) + '...' : fw.description}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}

      {experts.length === 0 && principles.length === 0 && (
        <div className="empty-state">
          <h3>No methodology data loaded</h3>
          <p>Run the knowledge seed to populate expert methodologies, principles and interventions.</p>
        </div>
      )}
    </Layout>
  );
}
